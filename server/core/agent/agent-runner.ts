import { type ChildProcess, spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { AGENT_ADAPTERS, AGENT_PROVIDER_ORDER } from './adapters.ts'
import {
  ensureManagedMcpConfig,
  getGwHomeDir,
  installManagedRuntime,
  resolveProviderBinary,
  resolveScopedAgentEnv,
} from './runtime-manager.ts'
import {
  isNativeSubagentTool,
  normalizeNativeSubagentTool,
  resolveNativeSubagentPhase,
} from './subagent-normalizer.ts'
import {
  consumePendingInboxForThread,
  finalizeNativeSubagentsForRun,
  recordNativeSubagentEvent,
} from './subtask-manager.ts'
import type {
  AgentChatAttachment,
  AgentLoginResult,
  AgentModelOption,
  AgentProviderId,
  AgentProviderStatus,
  AgentStreamEvent,
  StudioContextPayload,
} from './types.ts'

const MODEL_CACHE_TTL_MS = 10 * 60 * 1000
const RUN_RETENTION_MS = 10 * 60 * 1000
const modelsCache = new Map<AgentProviderId, { expiresAt: number; models: AgentModelOption[] }>()

interface ActiveAgentRun {
  runId: string
  status: 'running' | 'done' | 'error'
  events: AgentStreamEvent[]
  subscribers: Set<ServerResponse>
  child: ChildProcess
  lastSessionId?: string
  hasNativeSubagent?: boolean
  hadPostLaunchActivity?: boolean
}

const activeRuns = new Map<string, ActiveAgentRun>()

function formatAgentErrorMessage(raw: string): string {
  const trimmed = raw.trim().slice(0, 400)
  if (/INVALID_ARGUMENT|code 400/i.test(trimmed)) {
    return `${trimmed}\n\nDica: o histórico desta sessão pode conter um anexo ou argumento inválido (ex: PDF corrompido ou muito grande). Clique em "Nova conversa" (+) para continuar em uma sessão limpa.`
  }
  return trimmed
}

function emitRunEvent(run: ActiveAgentRun, event: AgentStreamEvent): void {
  run.events.push(event)
  for (const sub of run.subscribers) {
    writeSseEvent(sub, event)
  }
}

function finalizeRun(run: ActiveAgentRun, status: 'done' | 'error'): void {
  if (run.status !== 'running') return
  run.status = status
  void finalizeNativeSubagentsForRun(run.runId, status, {
    hadPostLaunchActivity: Boolean(run.hadPostLaunchActivity),
  })
  for (const sub of run.subscribers) {
    if (!sub.writableEnded) sub.end()
  }
  run.subscribers.clear()
  setTimeout(() => {
    activeRuns.delete(run.runId)
  }, RUN_RETENTION_MS)
}

function initSseHeaders(res: ServerResponse): void {
  res.statusCode = 200
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()
}

async function appendAgentLog(level: 'INFO' | 'ERROR', message: string): Promise<void> {
  try {
    const logDir = path.join(getGwHomeDir(), 'logs')
    await fs.mkdir(logDir, { recursive: true })
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`
    await fs.appendFile(path.join(logDir, 'agent.log'), line, 'utf-8')
  } catch {
    // never fail agent execution due to log write errors
  }
}

export async function readRecentAgentLogs(maxLines = 80): Promise<string[]> {
  try {
    const raw = await fs.readFile(path.join(getGwHomeDir(), 'logs', 'agent.log'), 'utf-8')
    const lines = raw.trim().split('\n')
    return lines.slice(-maxLines)
  } catch {
    return []
  }
}

export async function listAgentProviders(): Promise<AgentProviderStatus[]> {
  return Promise.all(
    AGENT_PROVIDER_ORDER.map(async (id) => {
      const adapter = AGENT_ADAPTERS[id]
      const resolved = await resolveProviderBinary(adapter.id, adapter.binName)
      const [authenticated, account] = await Promise.all([
        resolved ? adapter.checkAuth(resolved.path) : Promise.resolve(false),
        resolved ? adapter.getAccountInfo(resolved.path) : Promise.resolve(undefined),
      ])
      return {
        id: adapter.id,
        name: adapter.name,
        taglinePt: adapter.taglinePt,
        taglineEn: adapter.taglineEn,
        accountHintPt: adapter.accountHintPt,
        accountHintEn: adapter.accountHintEn,
        installed: Boolean(resolved),
        source: resolved ? resolved.source : 'none',
        canInstall: Boolean(adapter.npmPackage),
        canDisconnect: Boolean(adapter.disconnect),
        isolatedProfile: adapter.isolatedProfile,
        authenticated,
        account: authenticated ? account : undefined,
        binaryPath: resolved?.path,
      }
    }),
  )
}

export async function listProviderModels(
  providerId: AgentProviderId,
  forceRefresh = false,
): Promise<AgentModelOption[]> {
  const adapter = AGENT_ADAPTERS[providerId]
  if (!adapter) return []

  const cached = modelsCache.get(providerId)
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.models
  }

  const resolved = await resolveProviderBinary(adapter.id, adapter.binName)
  if (!resolved) return []

  const models = await adapter.listModels(resolved.path)
  modelsCache.set(providerId, {
    expiresAt: Date.now() + MODEL_CACHE_TTL_MS,
    models,
  })
  return models
}

export async function installAgentProvider(
  providerId: AgentProviderId,
  mcpUrl: string,
): Promise<AgentProviderStatus> {
  const adapter = AGENT_ADAPTERS[providerId]
  if (!adapter) throw new Error('Provedor desconhecido.')
  if (!adapter.npmPackage) {
    throw new Error(`${adapter.name} não possui instalação automática via npm.`)
  }
  await ensureManagedMcpConfig(mcpUrl)
  await installManagedRuntime(adapter.id, adapter.npmPackage)
  const statuses = await listAgentProviders()
  const updated = statuses.find((s) => s.id === providerId)
  if (!updated) throw new Error('Falha ao verificar provedor após instalação.')
  return updated
}

export async function loginAgentProvider(
  providerId: AgentProviderId,
  mcpUrl: string,
): Promise<AgentLoginResult> {
  const adapter = AGENT_ADAPTERS[providerId]
  if (!adapter) throw new Error('Provedor desconhecido.')
  await ensureManagedMcpConfig(mcpUrl)
  const resolved = await resolveProviderBinary(adapter.id, adapter.binName)
  if (!resolved) {
    throw new Error(`${adapter.name} ainda não está instalado no estúdio.`)
  }
  modelsCache.delete(providerId)
  return adapter.startLogin(resolved.path, mcpUrl)
}

export async function disconnectAgentProvider(providerId: AgentProviderId): Promise<void> {
  const adapter = AGENT_ADAPTERS[providerId]
  if (!adapter) throw new Error('Provedor desconhecido.')
  if (!adapter.disconnect) {
    throw new Error(`${adapter.name} usa a sessão do sistema e não pode ser desconectado por aqui.`)
  }
  await adapter.disconnect()
  modelsCache.delete(providerId)
  void appendAgentLog('INFO', `disconnect provider=${adapter.id} (isolated GW profile cleared)`)
}

function buildContextEnvelope(
  prompt: string,
  context: StudioContextPayload | undefined,
  hasSession: boolean,
  pendingSubtasks: Array<{
    id: string
    title: string
    role: string
    status: string
    result?: string
    error?: string
  }> = [],
  attachments: AgentChatAttachment[] = [],
): string {
  if (
    (!context || (!context.bookId && !context.chapterId && !context.selectedText && !context.threadId)) &&
    pendingSubtasks.length === 0 &&
    attachments.length === 0
  ) {
    return prompt
  }

  const lines: string[] = []
  if (!hasSession) {
    lines.push(
      '[Ghost Writer Studio — Contexto Vivo]',
      'Você está operando dentro do Ghost Writer Studio com acesso ao servidor MCP "ghost-writer" (tools gw_*).',
      'Antes de editar qualquer capítulo .md, proponha opções ao autor — a menos que o autor peça explicitamente para editar agora. Ao editar, use gw_mutate_chapter (action: "replace").',
      'Escopo Isolado Obrigatório: opere EXCLUSIVAMENTE dentro do livro/coleção em foco usando as tools MCP do "ghost-writer". Nunca execute comandos shell (bash/terminal) nem leia/edite arquivos fora do livro/coleção ativa.',
      'Costura & Continuidade ao editar/revisar capítulos: antes de mexer ou avaliar um capítulo, leia o final do capítulo anterior e o início do próximo (via gw_get_chapter) para manter transição entre capítulos, e confira parágrafo a parágrafo se não há saltos lógicos sem ponte (ver gw://guide/writing-review).',
      'Formatação & Imagens (leia gw://guide/formatting): use sempre 2 Enters (\\n\\n) entre parágrafos normais e 1 Enter (\\n) apenas para estrofes/cartas/listas curtas. Para imagens: centralizada padrão ![Legenda](assets/arq.webp); lateral ao lado do parágrafo seguinte ![Legenda|esquerda,pequena](assets/arq.webp) ou ![Legenda|direita,media](assets/arq.webp); abertura ![Legenda|abertura](assets/arq.webp); página inteira ![Legenda|pagina-inteira](assets/arq.webp).',
      'Sub-tasks paralelas em background (OBRIGATÓRIO para tarefas longas): para geração de imagens, auditorias longas ou pesquisa em vários capítulos, SEMPRE delegue via `gw_mutate_subtask` (action: "spawn", passando o `threadId` atual) em vez de chamar `invoke_subagent` diretamente no turno principal — assim a conversa principal fica livre na hora para o autor continuar falando enquanto os sub-agentes trabalham em paralelo e devolvem os resultados acumulados na fila da thread.',
      'Links clicáveis no Studio: sempre que mencionar um item específico do livro, prefira criar links Markdown internos `gw://` para que o autor clique e abra direto na tela:',
      '  - Capítulo: [Nome do Capítulo](gw://chapter/<chapterId>)',
      '  - Personagem: [Nome](gw://character/<characterId>)',
      '  - Fios & Coerência: [Título do fio/alerta](gw://threads) ou [Coerência](gw://threads/coherence) ou [Cânone](gw://threads/canon)',
      '  - Plano de Ilustrações: [Texto](gw://illustrations) | Visão Geral: [Texto](gw://overview)',
    )
  } else {
    lines.push(
      '[Contexto atual da tela do autor]',
      '- Lembrete de paralelismo: para tarefas longas ou geração de imagens, delegue via `gw_mutate_subtask` (action: "spawn", passando o `threadId` abaixo) em vez de `invoke_subagent` no turno principal, e encerre o turno logo em seguida para deixar o chat livre.',
    )
  }

  if (context?.threadId) {
    lines.push(`- Thread ativa (threadId): "${context.threadId}"`)
  }
  if (context?.bookTitle || context?.bookId) {
    lines.push(`- Livro aberto: "${context.bookTitle || context.bookId}" (bookId: "${context.bookId || ''}")`)
  }
  const kind = context?.bookKind === 'nonfiction' ? 'nonfiction' : 'fiction'
  if (kind === 'nonfiction') {
    lines.push(
      '- Modo do livro: NÃO-FICÇÃO (Guia / Técnico / Ensaio).',
      '  - Princípios & Definições (gw_mutate_thread com target: "canon", action: "upsert"): regras imutáveis do método, postulados e definições fechadas.',
      '  - Pilares & Argumentos (gw_mutate_thread com target: "thread", action: "upsert"): teses centrais, promessas do livro e fechamento de argumentos.',
      '  - Conceitos, Práticas & Casos (gw_mutate_entity com target: "concept", action: "upsert"): use SEMPRE `entityKind` ("concept" para conceitos/frameworks, "practice" para ferramentas/exercícios, "case_study" para exemplos/personas), preenchendo `definition`, `applicationSteps`, `commonPitfalls` e `introducedInChapterId` como texto simples.',
      '  - Tags & Marcas no texto (gw_mutate_tags com target: "category" | "mark"): para marcar trechos pontuais nos capítulos (ex.: conceito, prática, evidência/fonte, caso, clareza/revisão). Regra: ficha estruturada do que o livro ensina -> gw_mutate_entity; marcação pontual em parágrafo -> gw_mutate_tags.',
      '  - Conhecimento (gw_mutate_knowledge com action: "save"): pesquisa, fontes e referências.',
    )
  } else {
    lines.push(
      '- Modo do livro: FICÇÃO (História / Narrativa). Aqui: Cânone = Fatos do Universo; Fios = Tramas, Arcos & Mistérios; Elenco = Personagens; Conhecimento = Bíblia do mundo e referências.',
    )
  }
  if (context?.chapterTitle || context?.chapterId) {
    lines.push(
      `- Capítulo em foco: "${context.chapterTitle || context.chapterId}" (chapterId: "${context.chapterId || ''}")`,
    )
  }
  if (context?.activeView) {
    lines.push(`- Tela atual: ${context.activeView}`)
  }
  if (pendingSubtasks.length > 0) {
    lines.push('', '[Sub-tasks concluídas recentemente nesta thread — incorpore os resultados se relevante]')
    for (const st of pendingSubtasks) {
      const summary = st.status === 'done' ? st.result || 'Concluída sem texto.' : `Erro: ${st.error || 'falha desconhecida'}`
      lines.push(`- [${st.status.toUpperCase()}] (${st.role}) "${st.title}" [id=${st.id}]: ${summary.slice(0, 1200)}`)
    }
  }
  if (context?.selectedText?.trim()) {
    lines.push(`- Trecho selecionado pelo autor:\n"""\n${context.selectedText.trim().slice(0, 1500)}\n"""`)
  }
  if (attachments.length > 0) {
    lines.push(
      '',
      '[Imagens anexadas pelo autor nesta mensagem — inspecione-as visualmente usando sua ferramenta de leitura de arquivos antes de responder]',
    )
    attachments.forEach((att, idx) => {
      lines.push(`- Imagem ${idx + 1} (${att.name}, ${att.mimeType}): ${att.path}`)
    })
  }

  return `${lines.join('\n')}\n\n---\n\n${prompt}`
}

function writeSseEvent(res: ServerResponse, event: AgentStreamEvent): void {
  if (res.writableEnded) return
  res.write(`event: agent\ndata: ${JSON.stringify(event)}\n\n`)
}

export async function handleAgentChatStream(
  req: IncomingMessage,
  res: ServerResponse,
  payload: {
    runId?: string
    providerId: AgentProviderId
    model?: string
    prompt: string
    sessionId?: string
    context?: StudioContextPayload
    attachments?: AgentChatAttachment[]
  },
  opts: { booksRoot: string; mcpUrl: string },
): Promise<void> {
  const adapter = AGENT_ADAPTERS[payload.providerId]
  if (!adapter) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Provedor inválido.' }))
    return
  }

  const resolved = await resolveProviderBinary(adapter.id, adapter.binName)
  if (!resolved) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(
      JSON.stringify({
        error: `${adapter.name} não está instalado. Clique em "Conectar IA" para preparar o conector.`,
      }),
    )
    return
  }

  const scoped = await resolveScopedAgentEnv(opts.booksRoot, opts.mcpUrl, payload.context?.bookId)
  const pendingSubtasks = await consumePendingInboxForThread(payload.context?.threadId)
  const finalPrompt = buildContextEnvelope(
    payload.prompt,
    payload.context,
    Boolean(payload.sessionId),
    pendingSubtasks,
    payload.attachments ?? [],
  )

  const spec = adapter.buildTurnSpec({
    prompt: finalPrompt,
    sessionId: payload.sessionId,
    model: payload.model,
    mcpUrl: scoped.mcpUrl,
    mcpConfigPath: scoped.mcpConfigPath,
    booksRoot: scoped.cwd,
  })

  initSseHeaders(res)

  const runId = payload.runId || crypto.randomUUID()

  void appendAgentLog(
    'INFO',
    `start run=${runId} provider=${adapter.id} model=${payload.model || 'auto'} session=${payload.sessionId || 'new'} bin=${resolved.path}`,
  )

  const child = spawn(resolved.path, spec.args, {
    cwd: spec.cwd || scoped.cwd,
    env: { ...process.env, ...(spec.env || {}) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const run: ActiveAgentRun = {
    runId,
    status: 'running',
    events: [],
    subscribers: new Set([res]),
    child,
    lastSessionId: payload.sessionId,
  }
  activeRuns.set(runId, run)

  let buffer = ''
  let stderrText = ''
  let emittedDone = false
  let emittedTextChars = 0

  // Detach only this HTTP response on refresh/close; keep the agent process alive!
  req.on('close', () => {
    run.subscribers.delete(res)
  })

  const trackIfNativeSubagent = (ev: AgentStreamEvent) => {
    if (ev.type === 'tool' && isNativeSubagentTool(ev.name)) {
      const normalized = normalizeNativeSubagentTool({
        toolName: ev.name,
        detail: ev.detail,
        input: ev.input,
        output: ev.output,
      })
      const phase = resolveNativeSubagentPhase({
        toolName: ev.name,
        toolStatus: ev.status,
        output: ev.output,
      })
      run.hasNativeSubagent = true
      void recordNativeSubagentEvent({
        parentRunId: runId,
        stepKey: ev.stepId || ev.detail || ev.name,
        threadId: payload.context?.threadId || 'default',
        bookId: payload.context?.bookId,
        providerId: adapter.id,
        model: payload.model,
        title: normalized.title,
        role: normalized.role,
        subagentType: normalized.subagentType,
        prompt: normalized.prompt,
        status: phase,
        durationMs: phase === 'done' ? ev.durationMs : undefined,
        externalId: normalized.externalId,
        resultSummary: normalized.resultSummary,
      })
      return
    }

    // Any subsequent non-subagent tool call after launching a native subagent indicates the
    // parent received its result and continued working (e.g. saving/updating book files).
    if (run.hasNativeSubagent && ev.type === 'tool') {
      run.hadPostLaunchActivity = true
    }
  }

  child.stdout?.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf-8')
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      const events = adapter.parseStreamLine(line)
      for (const ev of events) {
        if (ev.type === 'session') run.lastSessionId = ev.sessionId
        if (ev.type === 'text') emittedTextChars += ev.delta.length
        if (ev.type === 'done') emittedDone = true
        if (ev.type === 'error') {
          void appendAgentLog('ERROR', `provider=${adapter.id} event_error=${ev.message}`)
          ev.message = formatAgentErrorMessage(ev.message)
        }
        trackIfNativeSubagent(ev)
        emitRunEvent(run, ev)
      }
    }
  })

  child.stderr?.on('data', (chunk: Buffer) => {
    stderrText += chunk.toString('utf-8')
  })

  child.on('error', (err) => {
    void appendAgentLog('ERROR', `provider=${adapter.id} spawn_error=${err.message}`)
    emitRunEvent(run, { type: 'error', message: err.message })
    finalizeRun(run, 'error')
  })

  child.on('close', (code) => {
    if (run.status !== 'running') return

    if (buffer.trim()) {
      for (const ev of adapter.parseStreamLine(buffer)) {
        if (ev.type === 'session') run.lastSessionId = ev.sessionId
        if (ev.type === 'text') emittedTextChars += ev.delta.length
        if (ev.type === 'done') emittedDone = true
        trackIfNativeSubagent(ev)
        emitRunEvent(run, ev)
      }
    }

    let finalStatus: 'done' | 'error' = 'done'
    if (code !== 0) {
      finalStatus = 'error'
      const cleanErr = stderrText.trim().slice(0, 400) || `Processo encerrou com código ${code}.`
      void appendAgentLog('ERROR', `provider=${adapter.id} exit=${code} stderr=${cleanErr}`)
      if (!emittedDone) {
        emitRunEvent(run, { type: 'error', message: formatAgentErrorMessage(cleanErr) })
      }
    } else if (emittedTextChars === 0 && stderrText.trim()) {
      finalStatus = 'error'
      const cleanErr = stderrText.trim().slice(0, 400)
      void appendAgentLog('ERROR', `provider=${adapter.id} empty_text stderr=${cleanErr}`)
      emitRunEvent(run, { type: 'error', message: cleanErr })
    } else {
      void appendAgentLog(
        'INFO',
        `done run=${runId} provider=${adapter.id} exit=${code} chars=${emittedTextChars} session=${run.lastSessionId || 'none'}`,
      )
    }

    if (!emittedDone) {
      emitRunEvent(run, { type: 'done', sessionId: run.lastSessionId })
    }
    finalizeRun(run, finalStatus)
  })
}

export function handleAttachAgentRunStream(
  req: IncomingMessage,
  res: ServerResponse,
  runId: string,
): void {
  const run = activeRuns.get(runId)
  if (!run) {
    res.statusCode = 404
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Execução não encontrada ou expirada.' }))
    return
  }

  initSseHeaders(res)
  for (const ev of run.events) {
    writeSseEvent(res, ev)
  }

  if (run.status !== 'running') {
    if (!res.writableEnded) res.end()
    return
  }

  run.subscribers.add(res)
  req.on('close', () => {
    run.subscribers.delete(res)
  })
}

export function stopAgentRun(runId: string): boolean {
  const run = activeRuns.get(runId)
  if (!run) return false
  if (run.status === 'running') {
    if (!run.child.killed) {
      try {
        run.child.kill('SIGTERM')
      } catch {
        // ignore
      }
    }
    emitRunEvent(run, { type: 'done', sessionId: run.lastSessionId })
    finalizeRun(run, 'done')
  }
  return true
}
