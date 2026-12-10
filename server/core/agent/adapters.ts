import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import {
  clearIsolatedProfileDir,
  ensureIsolatedProfileDir,
  getIsolatedProfileDir,
} from './runtime-manager.ts'
import type {
  AgentAccountInfo,
  AgentLoginResult,
  AgentModelOption,
  AgentProviderAdapter,
  AgentProviderId,
  AgentStreamEvent,
} from './types.ts'

const execFileAsync = promisify(execFile)
const URL_RE = /https:\/\/[^\s"'<>]+/i
const ANSI_RE = /\x1b\[[0-9;]*[a-zA-Z]/g

function parseTabularModelLines(stdout: string): AgentModelOption[] {
  const models: AgentModelOption[] = []
  const seen = new Set<string>()

  for (const rawLine of stdout.split('\n')) {
    // Strip spinner frames separated by \r (keep only final segment on the line)
    const afterCr = rawLine.includes('\r') ? rawLine.slice(rawLine.lastIndexOf('\r') + 1) : rawLine
    const line = afterCr.replace(ANSI_RE, '').trim()
    if (!line) continue
    if (/^(fetching|loading|error|warning|usage|available|model\s+name)/i.test(line)) continue

    // Matches both tab-separated (piped) and multi-space-aligned (TTY) columns
    const match = line.match(/^([a-zA-Z0-9._:/-]+)(?:\t+|\s{2,})(.+)$/)
    if (!match) continue
    const id = match[1].trim()
    const label = match[2].trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    models.push({ id, label })
  }

  return models
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

async function readJsonSafe(p: string): Promise<Record<string, unknown> | null> {
  try {
    const raw = await fs.readFile(p, 'utf-8')
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function extractJwtEmail(token: unknown): string | undefined {
  if (typeof token !== 'string') return undefined
  const parts = token.split('.')
  if (parts.length < 2) return undefined
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8'),
    ) as Record<string, unknown>
    return typeof payload.email === 'string' && payload.email.includes('@')
      ? payload.email
      : undefined
  } catch {
    return undefined
  }
}

async function readGoogleAccountInfoFrom(
  geminiDir: string,
  method: string,
): Promise<AgentAccountInfo | undefined> {
  const data = await readJsonSafe(path.join(geminiDir, 'google_accounts.json'))
  if (data && typeof data.active === 'string' && data.active.trim()) {
    return { label: data.active.trim(), method }
  }
  return undefined
}

async function readCodexModelsCache(codexDir: string): Promise<AgentModelOption[]> {
  const data = await readJsonSafe(path.join(codexDir, 'models_cache.json'))
  if (!data) return []
  const rawList = Array.isArray(data.models) ? data.models : []
  const items = rawList
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .filter((m) => m.visibility !== 'hide')
    .sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999))
    .map((m) => {
      const id = typeof m.slug === 'string' ? m.slug.trim() : ''
      const label =
        typeof m.display_name === 'string' && m.display_name.trim()
          ? m.display_name.trim()
          : id
      return id ? { id, label } : null
    })
    .filter((x): x is AgentModelOption => Boolean(x))
  return items
}

function spawnLoginCapture(
  binPath: string,
  args: string[],
  fallbackMsg: string,
  extraEnv?: Record<string, string>,
): Promise<AgentLoginResult> {
  return new Promise((resolve) => {
    const child = spawn(binPath, args, {
      env: { ...process.env, ...(extraEnv || {}) },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    })

    let settled = false
    let output = ''

    const finish = (result: AgentLoginResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.unref()
      resolve(result)
    }

    const inspectChunk = (chunk: Buffer) => {
      output += chunk.toString('utf-8')
      const match = output.match(URL_RE)
      if (match) {
        finish({
          ok: true,
          authUrl: match[0],
          message: 'Abra o link oficial no navegador para concluir o login.',
        })
      }
    }

    child.stdout?.on('data', inspectChunk)
    child.stderr?.on('data', inspectChunk)

    child.on('error', (err) => {
      finish({ ok: false, message: err.message })
    })

    child.on('exit', (code) => {
      if (code === 0) {
        finish({ ok: true, message: 'Autenticação concluída.' })
      } else {
        finish({
          ok: false,
          message: output.trim().slice(0, 240) || fallbackMsg,
        })
      }
    })

    const timer = setTimeout(() => {
      finish({
        ok: true,
        message: fallbackMsg,
      })
    }, 3500)
  })
}

function extractToolDetail(input: unknown): string | undefined {
  if (!input || typeof input !== 'object') return undefined
  const obj = input as Record<string, unknown>
  const candidate =
    obj.Role ||
    obj.role ||
    obj.title ||
    obj.description ||
    obj.TypeName ||
    obj.subagent_type ||
    obj.chapterId ||
    obj.bookId ||
    obj.query ||
    obj.id ||
    obj.name ||
    obj.Path ||
    obj.path
  if (typeof candidate !== 'string' || !candidate.trim()) return undefined
  const trimmed = candidate.trim()
  if (trimmed.includes('/')) {
    return trimmed.split('/').pop() || trimmed
  }
  return trimmed
}

function formatCompactJson(value: unknown, maxLen = 1000): string | undefined {
  if (value === undefined || value === null) return undefined
  try {
    const str = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    if (!str || str === '{}') return undefined
    return str.length > maxLen ? `${str.slice(0, maxLen)}…` : str
  } catch {
    return undefined
  }
}

function parseGenericStreamJson(line: string): AgentStreamEvent[] {
  const trimmed = line.trim()
  if (!trimmed) return []

  let obj: Record<string, unknown>
  try {
    obj = JSON.parse(trimmed) as Record<string, unknown>
  } catch {
    // Plain text fallback if CLI emits non-JSON text
    return [{ type: 'text', delta: `${line}\n` }]
  }

  const events: AgentStreamEvent[] = []
  const sessionId =
    (typeof obj.session_id === 'string' && obj.session_id) ||
    (typeof obj.conversation_id === 'string' && obj.conversation_id) ||
    (typeof obj.thread_id === 'string' && obj.thread_id) ||
    undefined

  if (sessionId) {
    events.push({ type: 'session', sessionId })
  }

  // --- Antigravity (`agy --output-format stream-json`) schema ---
  const agyEvent = typeof obj.event === 'string' ? obj.event : ''
  if (agyEvent) {
    if (agyEvent === 'init') {
      return events
    }

    if (agyEvent === 'step_update' && obj.step_update && typeof obj.step_update === 'object') {
      const su = obj.step_update as Record<string, unknown>
      if (typeof su.conversation_id === 'string' && su.conversation_id) {
        events.push({ type: 'session', sessionId: su.conversation_id })
      }
      if (typeof su.text_delta === 'string' && su.text_delta.length > 0) {
        events.push({ type: 'text', delta: su.text_delta })
      }
      const stepType = typeof su.step_type === 'string' ? su.step_type : ''
      const state = typeof su.state === 'string' ? su.state : ''
      const stepId =
        typeof su.step_index === 'number' || typeof su.step_index === 'string'
          ? `step-${su.step_index}`
          : undefined
      const durationMs =
        typeof su.duration_seconds === 'number'
          ? Math.round(su.duration_seconds * 1000)
          : undefined

      const toolInfo =
        su.tool_info && typeof su.tool_info === 'object'
          ? (su.tool_info as Record<string, unknown>)
          : null

      let rawToolName: string | undefined =
        (typeof su.tool_name === 'string' && su.tool_name) ||
        (toolInfo && typeof toolInfo.name === 'string' ? toolInfo.name : undefined) ||
        (su.tool_call &&
        typeof su.tool_call === 'object' &&
        typeof (su.tool_call as Record<string, unknown>).name === 'string'
          ? String((su.tool_call as Record<string, unknown>).name)
          : undefined) ||
        (su.mcp_tool &&
        typeof su.mcp_tool === 'object' &&
        typeof (su.mcp_tool as Record<string, unknown>).tool_name === 'string'
          ? String((su.mcp_tool as Record<string, unknown>).tool_name)
          : undefined)

      const suExtraPayload = (() => {
        for (const key of ['subagent', 'invoke_subagent', 'payload', 'metadata', 'details']) {
          const val = su[key]
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            return val as Record<string, unknown>
          }
        }
        return undefined
      })()

      let rawParams: unknown =
        toolInfo?.parameters ??
        (su.tool_call && typeof su.tool_call === 'object'
          ? (su.tool_call as Record<string, unknown>).arguments ||
            (su.tool_call as Record<string, unknown>).input
          : undefined) ??
        (su.mcp_tool && typeof su.mcp_tool === 'object'
          ? (su.mcp_tool as Record<string, unknown>).arguments
          : undefined) ??
        su.arguments ??
        su.input ??
        suExtraPayload

      const rawOutput: unknown =
        toolInfo?.output ??
        su.output ??
        su.result ??
        (su.tool_result && typeof su.tool_result === 'object' ? su.tool_result : undefined)

      // Unwrap call_mcp_tool so we show the actual MCP tool name (e.g. gw_get_chapter) + its arguments
      if (rawToolName === 'call_mcp_tool' && rawParams && typeof rawParams === 'object') {
        const mcpParams = rawParams as Record<string, unknown>
        if (typeof mcpParams.ToolName === 'string' && mcpParams.ToolName.trim()) {
          rawToolName = mcpParams.ToolName.trim()
        }
        if (mcpParams.Arguments !== undefined) {
          rawParams = mcpParams.Arguments
        }
      }

      if (rawToolName) {
        events.push({
          type: 'tool',
          stepId,
          name: rawToolName,
          detail: extractToolDetail(rawParams),
          status: state === 'DONE' ? 'done' : 'running',
          input: formatCompactJson(rawParams, 1000),
          output: formatCompactJson(rawOutput, 1200),
          durationMs,
        })
      } else if (
        (state === 'ACTIVE' || state === 'DONE') &&
        stepType &&
        stepType !== 'user_input' &&
        stepType !== 'agent_response' &&
        stepType !== 'thinking' &&
        !su.text_delta
      ) {
        events.push({
          type: 'tool',
          stepId,
          name: stepType,
          detail: extractToolDetail(rawParams),
          status: state === 'DONE' ? 'done' : 'running',
          input: formatCompactJson(rawParams, 1000),
          output: formatCompactJson(rawOutput, 1200),
          durationMs,
        })
      }
      return events
    }

    if (agyEvent === 'result' && obj.result && typeof obj.result === 'object') {
      const resObj = obj.result as Record<string, unknown>
      const resSession =
        (typeof resObj.conversation_id === 'string' && resObj.conversation_id) || sessionId
      if (resSession) {
        events.push({ type: 'session', sessionId: resSession })
      }
      const status = typeof resObj.status === 'string' ? resObj.status : 'SUCCESS'
      if (status !== 'SUCCESS') {
        const errMsg =
          (typeof resObj.error === 'string' && resObj.error) ||
          (typeof resObj.response === 'string' && resObj.response) ||
          `Agente finalizou com status ${status}.`
        events.push({ type: 'error', message: errMsg })
      }
      events.push({ type: 'done', sessionId: resSession })
      return events
    }

    if (agyEvent === 'error') {
      const errMsg =
        (typeof obj.message === 'string' && obj.message) ||
        (typeof obj.error === 'string' && obj.error) ||
        'Erro retornado pelo Antigravity.'
      events.push({ type: 'error', message: errMsg })
      return events
    }

    return events
  }

  const type = typeof obj.type === 'string' ? obj.type : ''

  // Anthropic / Antigravity / Claude stream_event delta
  if (type === 'stream_event' && obj.event && typeof obj.event === 'object') {
    const ev = obj.event as Record<string, unknown>
    if (ev.type === 'content_block_delta' && ev.delta && typeof ev.delta === 'object') {
      const delta = ev.delta as Record<string, unknown>
      if (delta.type === 'text_delta' && typeof delta.text === 'string') {
        events.push({ type: 'text', delta: delta.text })
      }
    }
    if (ev.type === 'content_block_start' && ev.content_block && typeof ev.content_block === 'object') {
      const block = ev.content_block as Record<string, unknown>
      if (block.type === 'tool_use' && typeof block.name === 'string') {
        events.push({ type: 'tool', name: block.name })
      }
    }
    return events
  }

  // Claude / Antigravity assistant message blocks
  if (type === 'assistant' && obj.message && typeof obj.message === 'object') {
    const msg = obj.message as Record<string, unknown>
    if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (!block || typeof block !== 'object') continue
        const b = block as Record<string, unknown>
        if (b.type === 'text' && typeof b.text === 'string' && b.text) {
          events.push({ type: 'text', delta: b.text })
        } else if (b.type === 'tool_use' && typeof b.name === 'string') {
          events.push({
            type: 'tool',
            name: b.name,
            detail: extractToolDetail(b.input),
          })
        }
      }
    }
    return events
  }

  // Gemini stream-json message / tool_use
  if (type === 'message' && obj.role === 'assistant' && typeof obj.content === 'string') {
    events.push({ type: 'text', delta: obj.content })
    return events
  }
  if (type === 'tool_use' && typeof obj.tool_name === 'string') {
    events.push({
      type: 'tool',
      name: obj.tool_name,
      detail: extractToolDetail(obj.parameters),
    })
    return events
  }

  // Codex exec --json events
  if (
    (type === 'item.completed' || type === 'item.started') &&
    obj.item &&
    typeof obj.item === 'object'
  ) {
    const item = obj.item as Record<string, unknown>
    if (type === 'item.completed' && item.type === 'agent_message' && typeof item.text === 'string') {
      events.push({ type: 'text', delta: item.text })
    } else if (type === 'item.started' && typeof item.tool === 'string') {
      events.push({ type: 'tool', name: item.tool })
    }
    return events
  }

  if (type === 'result') {
    if (obj.is_error && typeof obj.result === 'string') {
      events.push({ type: 'error', message: obj.result })
    }
    events.push({ type: 'done', sessionId })
    return events
  }

  if (type === 'error') {
    const errMsg =
      (typeof obj.message === 'string' && obj.message) ||
      (typeof obj.error === 'string' && obj.error) ||
      'Erro retornado pelo agente.'
    events.push({ type: 'error', message: errMsg })
    return events
  }

  return events
}

const agyAdapter: AgentProviderAdapter = {
  id: 'agy',
  name: 'Antigravity',
  taglinePt: 'Agente local Google Antigravity com acesso direto ao MCP do livro.',
  taglineEn: 'Google Antigravity local agent with direct access to your book MCP.',
  accountHintPt: 'Usa sua sessão conectada do Antigravity',
  accountHintEn: 'Uses your signed-in Antigravity session',
  binName: 'agy',
  isolatedProfile: false,
  async checkAuth(binPath) {
    try {
      await execFileAsync(binPath, ['--version'], { timeout: 3000 })
      return fileExists(path.join(os.homedir(), '.gemini'))
    } catch {
      return false
    }
  },
  async getAccountInfo() {
    return (await readGoogleAccountInfoFrom(path.join(os.homedir(), '.gemini'), 'Antigravity (sistema)')) ?? {
      label: 'Sessão local Antigravity',
      method: 'Antigravity',
    }
  },
  async listModels(binPath) {
    if (!binPath) return []
    try {
      const { stdout } = await execFileAsync(binPath, ['models'], {
        timeout: 25_000,
        maxBuffer: 2 * 1024 * 1024,
      })
      return parseTabularModelLines(stdout)
    } catch {
      return []
    }
  },
  async startLogin() {
    return {
      ok: true,
      message:
        'O Antigravity usa a conta já autenticada no Antigravity IDE / CLI local.',
    }
  },
  buildTurnSpec({ prompt, sessionId, model, booksRoot }) {
    const args = ['-p', prompt, '--output-format', 'stream-json', '--mode', 'accept-edits']
    if (model && model !== 'auto') {
      args.push('--model', model)
    }
    if (sessionId) {
      args.push('--resume', sessionId)
    }
    return { args, cwd: booksRoot }
  },
  parseStreamLine: parseGenericStreamJson,
}

const claudeAdapter: AgentProviderAdapter = {
  id: 'claude',
  name: 'Claude',
  taglinePt: 'Claude Code gerenciado pelo estúdio — usa sua conta Claude Pro ou Max.',
  taglineEn: 'Studio-managed Claude Code — uses your Claude Pro or Max account.',
  accountHintPt: 'Login via conta Claude (Pro / Max)',
  accountHintEn: 'Sign in with Claude account (Pro / Max)',
  npmPackage: '@anthropic-ai/claude-code',
  binName: 'claude',
  isolatedProfile: true,
  async checkAuth() {
    const profileDir = getIsolatedProfileDir('claude')
    return (
      (await fileExists(path.join(profileDir, '.credentials.json'))) ||
      (await fileExists(path.join(profileDir, '.claude.json')))
    )
  },
  async getAccountInfo() {
    const profileDir = getIsolatedProfileDir('claude')
    const data =
      (await readJsonSafe(path.join(profileDir, '.claude.json'))) ||
      (await readJsonSafe(path.join(profileDir, '.credentials.json')))
    const oauth =
      data?.oauthAccount && typeof data.oauthAccount === 'object'
        ? (data.oauthAccount as Record<string, unknown>)
        : null
    const email = typeof oauth?.emailAddress === 'string' ? oauth.emailAddress.trim() : ''
    const org = typeof oauth?.organizationName === 'string' ? oauth.organizationName.trim() : ''
    if (email) {
      return {
        label: org ? `${email} (${org})` : email,
        method: 'Claude (isolado GW)',
      }
    }
    return { label: 'Conta Claude conectada', method: 'Claude (isolado GW)' }
  },
  async listModels() {
    return [
      { id: 'sonnet', label: 'Sonnet (alias oficial)' },
      { id: 'opus', label: 'Opus (alias oficial)' },
      { id: 'haiku', label: 'Haiku (alias oficial)' },
    ]
  },
  async startLogin(binPath) {
    const profileDir = await ensureIsolatedProfileDir('claude')
    return spawnLoginCapture(
      binPath,
      ['auth', 'login'],
      'Verifique a aba do navegador aberta pela Anthropic para concluir o login do Claude (isolado no GW).',
      { CLAUDE_CONFIG_DIR: profileDir },
    )
  },
  async disconnect() {
    await clearIsolatedProfileDir('claude')
  },
  buildTurnSpec({ prompt, sessionId, model, mcpConfigPath, booksRoot }) {
    const profileDir = getIsolatedProfileDir('claude')
    const args = [
      '-p',
      prompt,
      '--output-format',
      'stream-json',
      '--verbose',
      '--mcp-config',
      mcpConfigPath,
      '--strict-mcp-config',
      '--disallowedTools',
      'Bash,Edit,Write,MultiEdit,NotebookEdit,WebFetch,WebSearch',
      '--permission-mode',
      'acceptEdits',
    ]
    if (model && model !== 'auto') {
      args.push('--model', model)
    }
    if (sessionId) {
      args.push('--resume', sessionId)
    }
    return { args, cwd: booksRoot, env: { CLAUDE_CONFIG_DIR: profileDir } }
  },
  parseStreamLine: parseGenericStreamJson,
}

const geminiAdapter: AgentProviderAdapter = {
  id: 'gemini',
  name: 'Gemini',
  taglinePt: 'Gemini CLI gerenciada pelo estúdio — login com sua conta Google.',
  taglineEn: 'Studio-managed Gemini CLI — sign in with your Google account.',
  accountHintPt: 'Login via conta Google (gratuito ou AI Pro)',
  accountHintEn: 'Sign in with Google account (free or AI Pro)',
  npmPackage: '@google/gemini-cli',
  binName: 'gemini',
  isolatedProfile: true,
  async checkAuth() {
    const profileDir = getIsolatedProfileDir('gemini')
    return (
      (await fileExists(path.join(profileDir, '.gemini', 'oauth_creds.json'))) ||
      (await fileExists(path.join(profileDir, '.gemini', 'google_accounts.json')))
    )
  },
  async getAccountInfo() {
    const profileDir = getIsolatedProfileDir('gemini')
    return (
      (await readGoogleAccountInfoFrom(path.join(profileDir, '.gemini'), 'Google (isolado GW)')) ?? {
        label: 'Conta Google conectada',
        method: 'Google (isolado GW)',
      }
    )
  },
  async listModels(binPath) {
    if (!binPath) return []
    const profileDir = await ensureIsolatedProfileDir('gemini')
    const env = { ...process.env, GEMINI_CLI_HOME: profileDir }
    try {
      const { stdout } = await execFileAsync(binPath, ['models', 'list', '--output-format', 'json'], {
        timeout: 15_000,
        env,
      })
      const parsed = JSON.parse(stdout) as unknown
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => {
            if (typeof item === 'string') return { id: item, label: item }
            if (item && typeof item === 'object') {
              const obj = item as Record<string, unknown>
              const id = String(obj.id || obj.name || '')
              const label = String(obj.displayName || obj.label || id)
              return id ? { id, label } : null
            }
            return null
          })
          .filter((x): x is AgentModelOption => Boolean(x))
      }
    } catch {
      try {
        const { stdout } = await execFileAsync(binPath, ['--list-models'], {
          timeout: 15_000,
          env,
        })
        return parseTabularModelLines(stdout)
      } catch {
        return []
      }
    }
    return []
  },
  async startLogin(binPath) {
    const profileDir = await ensureIsolatedProfileDir('gemini')
    return spawnLoginCapture(
      binPath,
      ['-p', 'hello'],
      'Verifique a aba do navegador aberta pelo Google para autorizar sua conta Gemini (isolada no GW).',
      { GEMINI_CLI_HOME: profileDir },
    )
  },
  async disconnect() {
    await clearIsolatedProfileDir('gemini')
  },
  buildTurnSpec({ prompt, sessionId, model, booksRoot }) {
    const profileDir = getIsolatedProfileDir('gemini')
    const args = ['-p', prompt, '--output-format', 'stream-json', '--approval-mode', 'auto_edit']
    if (model && model !== 'auto') {
      args.push('--model', model)
    }
    if (sessionId) {
      args.push('--resume', sessionId)
    }
    return { args, cwd: booksRoot, env: { GEMINI_CLI_HOME: profileDir } }
  },
  parseStreamLine: parseGenericStreamJson,
}

const codexAdapter: AgentProviderAdapter = {
  id: 'codex',
  name: 'ChatGPT (Codex)',
  taglinePt: 'Codex CLI gerenciada pelo estúdio — usa sua assinatura ChatGPT Plus ou Pro.',
  taglineEn: 'Studio-managed Codex CLI — uses your ChatGPT Plus or Pro subscription.',
  accountHintPt: 'Login via conta ChatGPT (Plus / Pro)',
  accountHintEn: 'Sign in with ChatGPT account (Plus / Pro)',
  npmPackage: '@openai/codex',
  binName: 'codex',
  isolatedProfile: true,
  async checkAuth() {
    const profileDir = getIsolatedProfileDir('codex')
    return fileExists(path.join(profileDir, 'auth.json'))
  },
  async getAccountInfo() {
    const profileDir = getIsolatedProfileDir('codex')
    const data = await readJsonSafe(path.join(profileDir, 'auth.json'))
    if (data) {
      const tokens =
        data.tokens && typeof data.tokens === 'object'
          ? (data.tokens as Record<string, unknown>)
          : null
      const email = extractJwtEmail(tokens?.id_token)
      if (email) {
        return { label: email, method: 'ChatGPT (isolado GW)' }
      }
      return { label: 'Conta ChatGPT conectada', method: 'ChatGPT (isolado GW)' }
    }
    return undefined
  },
  async listModels() {
    // 1. Read full real catalog from isolated GW CODEX_HOME models_cache.json
    const profileDir = getIsolatedProfileDir('codex')
    const isolatedModels = await readCodexModelsCache(profileDir)
    if (isolatedModels.length > 0) return isolatedModels

    // 2. Fallback to system ~/.codex/models_cache.json if isolated cache hasn't been fetched yet
    const systemModels = await readCodexModelsCache(path.join(os.homedir(), '.codex'))
    if (systemModels.length > 0) return systemModels

    return []
  },
  async startLogin(binPath) {
    const profileDir = await ensureIsolatedProfileDir('codex')
    return spawnLoginCapture(
      binPath,
      ['login'],
      'Verifique a aba do navegador aberta pela OpenAI para concluir o login do ChatGPT (isolado no GW).',
      { CODEX_HOME: profileDir },
    )
  },
  async disconnect() {
    await clearIsolatedProfileDir('codex')
  },
  buildTurnSpec({ prompt, sessionId, model, mcpUrl, booksRoot }) {
    const profileDir = getIsolatedProfileDir('codex')
    const args = sessionId
      ? ['exec', 'resume', sessionId, '--json', prompt]
      : ['exec', '--json', prompt]
    args.splice(1, 0, '--sandbox', 'read-only', '-c', `mcp_servers.ghost-writer.url="${mcpUrl}"`)
    if (model && model !== 'auto') {
      args.splice(1, 0, '--model', model)
    }
    return { args, cwd: booksRoot, env: { CODEX_HOME: profileDir } }
  },
  parseStreamLine: parseGenericStreamJson,
}

export const AGENT_ADAPTERS: Record<AgentProviderId, AgentProviderAdapter> = {
  agy: agyAdapter,
  claude: claudeAdapter,
  gemini: geminiAdapter,
  codex: codexAdapter,
}

export const AGENT_PROVIDER_ORDER: AgentProviderId[] = ['agy', 'claude', 'gemini', 'codex']
