import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type {
  AgentLoginResult,
  AgentModelOption,
  AgentProviderAdapter,
  AgentProviderId,
  AgentStreamEvent,
} from './types.ts'

const execFileAsync = promisify(execFile)
const URL_RE = /https:\/\/[^\s"'<>]+/i

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

function spawnLoginCapture(
  binPath: string,
  args: string[],
  fallbackMsg: string,
): Promise<AgentLoginResult> {
  return new Promise((resolve) => {
    const child = spawn(binPath, args, {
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
    obj.chapterId || obj.bookId || obj.title || obj.query || obj.id || obj.name
  return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : undefined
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
  async checkAuth(binPath) {
    try {
      await execFileAsync(binPath, ['--version'], { timeout: 3000 })
      return fileExists(path.join(os.homedir(), '.gemini'))
    } catch {
      return false
    }
  },
  async listModels(binPath) {
    const fallback: AgentModelOption[] = [
      { id: 'auto', label: 'Auto (padrão)' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
      { id: 'claude-opus-4-5', label: 'Claude Opus 4.5' },
    ]
    if (!binPath) return fallback
    try {
      const { stdout } = await execFileAsync(binPath, ['models'], { timeout: 4000 })
      const parsed: AgentModelOption[] = [{ id: 'auto', label: 'Auto (padrão)' }]
      const seen = new Set<string>(['auto'])
      for (const rawLine of stdout.split('\n')) {
        const line = rawLine.trim()
        if (!line || line.startsWith('ERROR') || line.startsWith('I') || line.startsWith('E')) continue
        const match = line.match(/^([a-zA-Z0-9._:/-]+)(?:\s+[-—|]\s*(.+)|\s{2,}(.+))?$/)
        if (!match) continue
        const id = match[1]
        if (!id || id.length < 3 || seen.has(id) || /^(model|name|id|available|usage)/i.test(id)) continue
        seen.add(id)
        parsed.push({ id, label: (match[2] || match[3] || id).trim() })
      }
      return parsed.length > 1 ? parsed : fallback
    } catch {
      return fallback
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
  async checkAuth() {
    return (
      (await fileExists(path.join(os.homedir(), '.claude.json'))) ||
      (await fileExists(path.join(os.homedir(), '.claude', '.credentials.json')))
    )
  },
  async listModels() {
    return [
      { id: 'auto', label: 'Auto (padrão)' },
      { id: 'sonnet', label: 'Claude Sonnet' },
      { id: 'opus', label: 'Claude Opus' },
      { id: 'haiku', label: 'Claude Haiku' },
    ]
  },
  async startLogin(binPath) {
    return spawnLoginCapture(
      binPath,
      ['auth', 'login'],
      'Verifique a aba do navegador aberta pela Anthropic para concluir o login do Claude.',
    )
  },
  buildTurnSpec({ prompt, sessionId, model, mcpConfigPath, booksRoot }) {
    const args = [
      '-p',
      prompt,
      '--output-format',
      'stream-json',
      '--verbose',
      '--mcp-config',
      mcpConfigPath,
      '--permission-mode',
      'acceptEdits',
    ]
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

const geminiAdapter: AgentProviderAdapter = {
  id: 'gemini',
  name: 'Gemini',
  taglinePt: 'Gemini CLI gerenciada pelo estúdio — login com sua conta Google.',
  taglineEn: 'Studio-managed Gemini CLI — sign in with your Google account.',
  accountHintPt: 'Login via conta Google (gratuito ou AI Pro)',
  accountHintEn: 'Sign in with Google account (free or AI Pro)',
  npmPackage: '@google/gemini-cli',
  binName: 'gemini',
  async checkAuth() {
    return (
      (await fileExists(path.join(os.homedir(), '.gemini', 'oauth_creds.json'))) ||
      (await fileExists(path.join(os.homedir(), '.gemini', 'google_accounts.json'))) ||
      Boolean(process.env.GEMINI_API_KEY)
    )
  },
  async listModels() {
    return [
      { id: 'auto', label: 'Auto (padrão)' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    ]
  },
  async startLogin(binPath) {
    return spawnLoginCapture(
      binPath,
      ['-p', 'hello'],
      'Verifique a aba do navegador aberta pelo Google para autorizar sua conta Gemini.',
    )
  },
  buildTurnSpec({ prompt, sessionId, model, booksRoot }) {
    const args = ['-p', prompt, '--output-format', 'stream-json']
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

const codexAdapter: AgentProviderAdapter = {
  id: 'codex',
  name: 'ChatGPT (Codex)',
  taglinePt: 'Codex CLI gerenciada pelo estúdio — usa sua assinatura ChatGPT Plus ou Pro.',
  taglineEn: 'Studio-managed Codex CLI — uses your ChatGPT Plus or Pro subscription.',
  accountHintPt: 'Login via conta ChatGPT (Plus / Pro)',
  accountHintEn: 'Sign in with ChatGPT account (Plus / Pro)',
  npmPackage: '@openai/codex',
  binName: 'codex',
  async checkAuth() {
    return (
      (await fileExists(path.join(os.homedir(), '.codex', 'auth.json'))) ||
      Boolean(process.env.OPENAI_API_KEY)
    )
  },
  async listModels() {
    return [
      { id: 'auto', label: 'Auto (padrão)' },
      { id: 'gpt-5.4', label: 'GPT-5.4' },
      { id: 'gpt-5.3-codex', label: 'GPT-5.3 Codex' },
      { id: 'o3', label: 'o3' },
    ]
  },
  async startLogin(binPath) {
    return spawnLoginCapture(
      binPath,
      ['login'],
      'Verifique a aba do navegador aberta pela OpenAI para concluir o login do ChatGPT.',
    )
  },
  buildTurnSpec({ prompt, sessionId, model, booksRoot }) {
    const args = sessionId
      ? ['exec', 'resume', sessionId, '--json', prompt]
      : ['exec', '--json', prompt]
    if (model && model !== 'auto') {
      args.splice(1, 0, '--model', model)
    }
    return { args, cwd: booksRoot }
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
