import { spawn, type ChildProcess } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { publishLiveTopics } from '../live-events.ts'
import { AGENT_ADAPTERS, AGENT_PROVIDER_ORDER } from './adapters.ts'
import {
  getGwHomeDir,
  resolveProviderBinary,
  resolveScopedAgentEnv,
} from './runtime-manager.ts'
import type {
  AgentProviderId,
  AgentSubtaskRecord,
  AgentSubtaskStatus,
} from './types.ts'

const MAX_PERSISTED_SUBTASKS = 120
const runningChildren = new Map<string, ChildProcess>()
let cache: AgentSubtaskRecord[] | null = null
let writeChain: Promise<void> = Promise.resolve()

function getSubtasksFilePath(): string {
  return path.join(getGwHomeDir(), 'subtasks.json')
}

async function loadSubtasks(): Promise<AgentSubtaskRecord[]> {
  if (cache) return cache
  try {
    const raw = await fs.readFile(getSubtasksFilePath(), 'utf-8')
    const parsed = JSON.parse(raw) as AgentSubtaskRecord[]
    if (Array.isArray(parsed)) {
      let dirty = false
      cache = parsed.map((item) => {
        // Any task still marked running from a previous process died on restart
        if (item.status === 'running' && !runningChildren.has(item.id)) {
          dirty = true
          return {
            ...item,
            status: 'error' as const,
            finishedAt: item.finishedAt || new Date().toISOString(),
            error: item.error || 'Interrompida ao reiniciar o servidor.',
          }
        }
        return item
      })
      if (dirty) void persistSubtasks()
      return cache
    }
  } catch {
    // File does not exist yet
  }
  cache = []
  return cache
}

function persistSubtasks(): Promise<void> {
  const snapshot = JSON.stringify((cache || []).slice(0, MAX_PERSISTED_SUBTASKS), null, 2)
  writeChain = writeChain
    .then(async () => {
      const target = getSubtasksFilePath()
      await fs.mkdir(path.dirname(target), { recursive: true })
      const tmp = `${target}.${Date.now()}.tmp`
      await fs.writeFile(tmp, `${snapshot}\n`, 'utf-8')
      await fs.rename(tmp, target)
    })
    .catch(() => {
      // Keep runtime resilient on transient fs errors
    })
  return writeChain
}

async function resolveSubtaskProvider(
  preferred?: AgentProviderId,
): Promise<{ providerId: AgentProviderId; binPath: string }> {
  const candidates: AgentProviderId[] = preferred
    ? [preferred, ...AGENT_PROVIDER_ORDER.filter((id) => id !== preferred)]
    : [...AGENT_PROVIDER_ORDER]

  for (const id of candidates) {
    const adapter = AGENT_ADAPTERS[id]
    if (!adapter) continue
    const resolved = await resolveProviderBinary(id, adapter.binName)
    if (!resolved?.path) continue
    const auth = await adapter.checkAuth(resolved.path).catch(() => false)
    if (auth) {
      return { providerId: id, binPath: resolved.path }
    }
  }

  throw new Error(
    'Nenhum provedor de IA autenticado para executar sub-task. Conecte um provedor nas configurações do chat.',
  )
}

function buildSubtaskPrompt(input: {
  role: string
  title: string
  bookId?: string
  prompt: string
}): string {
  return [
    `[Ghost Writer Studio — Sub-agente Especialista: ${input.role}]`,
    `Tarefa: ${input.title}`,
    input.bookId ? `Livro em foco (bookId): "${input.bookId}"` : '',
    'Você está executando uma sub-task em paralelo disparada pelo agente principal do Studio.',
    'Você tem acesso ao servidor MCP "ghost-writer" (tools gw_*). Leia gw://guide/formatting antes de editar texto ou inserir imagens, e siga consistência visual (gw_get_characters, gw_list_images) antes de gerar ou salvar qualquer imagem.',
    'Execute a tarefa de forma objetiva e entregue ao final um resumo claro, estruturado e direto do que foi feito e de quaisquer arquivos/IDs criados ou atualizados.',
    '',
    input.prompt,
  ]
    .filter(Boolean)
    .join('\n')
}

export interface SpawnSubtaskInput {
  threadId: string
  bookId?: string
  title: string
  role: string
  prompt: string
  providerId?: AgentProviderId
  model?: string
  booksRoot: string
  mcpUrl: string
}

export async function spawnSubtask(input: SpawnSubtaskInput): Promise<AgentSubtaskRecord> {
  const list = await loadSubtasks()
  const { providerId, binPath } = await resolveSubtaskProvider(input.providerId)
  const adapter = AGENT_ADAPTERS[providerId]
  if (!adapter) throw new Error(`Provedor desconhecido: ${providerId}`)

  const scoped = await resolveScopedAgentEnv(input.booksRoot, input.mcpUrl, input.bookId)
  const id = `subtask-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const startedMs = Date.now()
  const record: AgentSubtaskRecord = {
    id,
    threadId: input.threadId || 'default',
    bookId: input.bookId,
    source: 'gw',
    title: input.title.trim(),
    role: input.role.trim() || 'Especialista',
    prompt: input.prompt.trim(),
    providerId,
    model: input.model,
    status: 'running',
    createdAt: new Date(startedMs).toISOString(),
    steps: [],
    deliveredToParent: false,
  }

  list.unshift(record)
  if (list.length > MAX_PERSISTED_SUBTASKS) list.length = MAX_PERSISTED_SUBTASKS
  await persistSubtasks()
  publishLiveTopics(['subtasks'])

  const fullPrompt = buildSubtaskPrompt(input)
  const spec = adapter.buildTurnSpec({
    prompt: fullPrompt,
    model: input.model,
    mcpUrl: scoped.mcpUrl,
    mcpConfigPath: scoped.mcpConfigPath,
    booksRoot: scoped.cwd,
  })

  const child = spawn(binPath, spec.args, {
    cwd: spec.cwd || scoped.cwd,
    env: { ...process.env, ...(spec.env || {}) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  runningChildren.set(id, child)

  let buffer = ''
  let accumulatedText = ''
  let stderrText = ''

  const finalize = (status: AgentSubtaskStatus, errMsg?: string) => {
    if (record.status !== 'running') return
    runningChildren.delete(id)
    record.status = status
    record.finishedAt = new Date().toISOString()
    record.durationMs = Date.now() - startedMs
    record.steps = record.steps.map((s) => ({ ...s, status: 'done' }))
    if (accumulatedText.trim()) {
      record.result = accumulatedText.trim()
    }
    if (errMsg) {
      record.error = errMsg
    }
    void persistSubtasks()
    publishLiveTopics(['subtasks'])
  }

  const handleEvents = (line: string) => {
    const events = adapter.parseStreamLine(line)
    let touched = false
    for (const ev of events) {
      if (ev.type === 'text') {
        accumulatedText += ev.delta
      } else if (ev.type === 'tool') {
        const stepId = ev.stepId || `step-${record.steps.length + 1}`
        const existingIdx = record.steps.findIndex((s) => s.id === stepId)
        if (existingIdx >= 0) {
          record.steps[existingIdx] = {
            ...record.steps[existingIdx],
            status: ev.status || 'done',
            detail: ev.detail || record.steps[existingIdx].detail,
          }
        } else {
          record.steps.push({
            id: stepId,
            name: ev.name,
            detail: ev.detail,
            status: ev.status || 'running',
            at: new Date().toISOString(),
          })
        }
        touched = true
      } else if (ev.type === 'error') {
        record.error = ev.message
      }
    }
    if (touched) {
      publishLiveTopics(['subtasks'])
    }
  }

  child.stdout?.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf-8')
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) handleEvents(line)
  })

  child.stderr?.on('data', (chunk: Buffer) => {
    stderrText += chunk.toString('utf-8')
  })

  child.on('error', (err) => {
    finalize('error', err.message)
  })

  child.on('close', (code) => {
    if (record.status !== 'running') return
    if (buffer.trim()) handleEvents(buffer)
    if (code !== 0) {
      const cleanErr = stderrText.trim().slice(0, 400) || `Sub-task encerrou com código ${code}.`
      finalize('error', record.error || cleanErr)
    } else if (!accumulatedText.trim() && stderrText.trim()) {
      finalize('error', stderrText.trim().slice(0, 400))
    } else {
      finalize('done')
    }
  })

  return record
}

export async function listSubtasks(filter?: {
  threadId?: string
  bookId?: string
  status?: AgentSubtaskStatus
}): Promise<AgentSubtaskRecord[]> {
  const list = await loadSubtasks()
  return list.filter((item) => {
    if (filter?.threadId && item.threadId !== filter.threadId) return false
    if (filter?.bookId && item.bookId && item.bookId !== filter.bookId) return false
    if (filter?.status && item.status !== filter.status) return false
    return true
  })
}

export async function getSubtask(taskId: string): Promise<AgentSubtaskRecord | null> {
  const list = await loadSubtasks()
  return list.find((item) => item.id === taskId) || null
}

export async function cancelSubtask(taskId: string): Promise<AgentSubtaskRecord | null> {
  const list = await loadSubtasks()
  const record = list.find((item) => item.id === taskId)
  if (!record) return null
  const child = runningChildren.get(taskId)
  if (child && !child.killed) {
    try {
      child.kill('SIGTERM')
    } catch {
      // ignore
    }
  }
  runningChildren.delete(taskId)
  if (record.status === 'running') {
    record.status = 'cancelled'
    record.finishedAt = new Date().toISOString()
    record.durationMs = Date.now() - new Date(record.createdAt).getTime()
    record.steps = record.steps.map((s) => ({ ...s, status: 'done' }))
    await persistSubtasks()
    publishLiveTopics(['subtasks'])
  }
  return record
}

export async function deleteSubtask(taskId: string): Promise<boolean> {
  const list = await loadSubtasks()
  const idx = list.findIndex((item) => item.id === taskId)
  if (idx === -1) return false
  if (list[idx].status === 'running') {
    await cancelSubtask(taskId)
  }
  list.splice(idx, 1)
  await persistSubtasks()
  publishLiveTopics(['subtasks'])
  return true
}

export async function consumePendingInboxForThread(
  threadId?: string,
): Promise<AgentSubtaskRecord[]> {
  if (!threadId) return []
  const list = await loadSubtasks()
  const pending = list.filter(
    (item) =>
      item.threadId === threadId &&
      item.status !== 'running' &&
      !item.deliveredToParent,
  )
  if (pending.length === 0) return []
  for (const item of pending) {
    item.deliveredToParent = true
  }
  await persistSubtasks()
  publishLiveTopics(['subtasks'])
  return pending.filter((item) => item.source !== 'native')
}

export interface NativeSubagentEventInput {
  parentRunId: string
  stepKey: string
  threadId: string
  bookId?: string
  providerId: AgentProviderId
  model?: string
  title: string
  role: string
  subagentType?: string
  prompt: string
  status: 'running' | 'done'
  durationMs?: number
  externalId?: string
  resultSummary?: string
}

export async function recordNativeSubagentEvent(
  input: NativeSubagentEventInput,
): Promise<AgentSubtaskRecord> {
  const list = await loadSubtasks()
  const stableId = `native-${input.parentRunId.slice(0, 8)}-${input.stepKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`
  let record = list.find(
    (item) =>
      item.id === stableId ||
      (input.externalId && item.externalId === input.externalId),
  )

  const nowIso = new Date().toISOString()

  if (!record) {
    record = {
      id: stableId,
      threadId: input.threadId || 'default',
      bookId: input.bookId,
      source: 'native',
      subagentType: input.subagentType,
      externalId: input.externalId,
      parentRunId: input.parentRunId,
      title: input.title,
      role: input.role,
      prompt: input.prompt,
      providerId: input.providerId,
      model: input.model,
      status: input.status,
      createdAt: nowIso,
      finishedAt: input.status === 'done' ? nowIso : undefined,
      durationMs: input.durationMs,
      steps: [],
      result: input.resultSummary,
      deliveredToParent: input.status === 'done',
    }
    list.unshift(record)
    if (list.length > MAX_PERSISTED_SUBTASKS) list.length = MAX_PERSISTED_SUBTASKS
  } else {
    if (input.title && record.title === 'invoke_subagent') record.title = input.title
    if (input.role && record.role === 'Subagente') record.role = input.role
    if (input.subagentType && !record.subagentType) record.subagentType = input.subagentType
    if (input.externalId && !record.externalId) record.externalId = input.externalId
    if (input.prompt && !record.prompt) record.prompt = input.prompt
    if (input.resultSummary) record.result = input.resultSummary
    if (input.status === 'done' && record.status === 'running') {
      record.status = 'done'
      record.deliveredToParent = true
      record.finishedAt = nowIso
      record.durationMs =
        input.durationMs !== undefined
          ? input.durationMs
          : Math.max(0, Date.now() - new Date(record.createdAt).getTime())
    }
  }

  await persistSubtasks()
  publishLiveTopics(['subtasks'])
  return record
}

export async function finalizeNativeSubagentsForRun(
  parentRunId: string,
  finalStatus: 'done' | 'error',
  options?: { hadPostLaunchActivity?: boolean },
): Promise<void> {
  const list = await loadSubtasks()
  let dirty = false
  const nowIso = new Date().toISOString()
  for (const item of list) {
    if (item.source === 'native' && item.parentRunId === parentRunId && item.status === 'running') {
      item.status = finalStatus
      item.finishedAt = nowIso
      item.durationMs = Math.max(0, Date.now() - new Date(item.createdAt).getTime())
      // If the parent turn ended right after launching an async subagent without post-launch
      // continuation/result, mark as pending delivery rather than falsely "done & delivered".
      item.deliveredToParent =
        finalStatus === 'error' ? true : Boolean(options?.hadPostLaunchActivity)
      dirty = true
    }
  }
  if (dirty) {
    await persistSubtasks()
    publishLiveTopics(['subtasks'])
  }
}
