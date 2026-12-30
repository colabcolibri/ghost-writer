import { STREAM_LIMIT_MS } from './agent-limits.ts'
import type { AgentStreamEvent } from '@ghost/engine'
import type {
  UiByokModelProfile,
  UiByokProtocol,
  UiByokProvider,
  UiByokProviderPreset,
  UiLlmUsageSummary,
} from '@ghost/ui/base'

export type AgentProviderId = 'agy' | 'claude' | 'gemini' | 'codex'

export interface AgentModelOption {
  id: string
  label: string
}

export interface AgentAccountInfo {
  label: string
  method: string
}

export interface AgentProviderStatus {
  id: AgentProviderId
  name: string
  taglinePt: string
  taglineEn: string
  accountHintPt: string
  accountHintEn: string
  installed: boolean
  source: 'managed' | 'system' | 'none'
  canInstall: boolean
  canDisconnect: boolean
  isolatedProfile: boolean
  authenticated: boolean
  account?: AgentAccountInfo
  binaryPath?: string
}

export interface AgentChatAttachment {
  id: string
  fileName: string
  name: string
  mimeType: string
  path: string
  url: string
  sizeBytes: number
}

export interface StudioContextPayload {
  threadId?: string
  bookId?: string
  bookTitle?: string
  bookKind?: 'fiction' | 'nonfiction'
  chapterId?: string
  chapterTitle?: string
  activeView?: string
  activeViewLabel?: string
  sectionIds?:string[]
  selectedText?: string
  locale?: 'pt-BR' | 'en'
}

export type AgentSubtaskStatus = 'running' | 'done' | 'error' | 'cancelled'

export interface AgentSubtaskStep {
  id: string
  name: string
  detail?: string
  status: 'running' | 'done'
  at: string
}

export type AgentSubtaskSource = 'gw' | 'native'

export interface AgentSubtaskRecord {
  id: string
  threadId: string
  bookId?: string
  source?: AgentSubtaskSource
  subagentType?: string
  externalId?: string
  parentRunId?: string
  title: string
  role: string
  prompt: string
  providerId: AgentProviderId
  model?: string
  status: AgentSubtaskStatus
  createdAt: string
  finishedAt?: string
  durationMs?: number
  steps: AgentSubtaskStep[]
  result?: string
  error?: string
  deliveredToParent?: boolean
}

export type { AgentStreamEvent }

export interface AgentLoginResult {
  ok: boolean
  authUrl?: string
  message: string
}

type RoleModel = {providerId?: string; model?: string}
export interface AgentPersistedPrefs {
  roleOverrides?: {decider?: RoleModel}
  providerId?: AgentProviderId
  modelByProvider: Partial<Record<AgentProviderId, string>>
  userName?: string
  userRole?: string
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const text = await res.text()
  if (!res.ok) throw responseError(res.status, text)
  return JSON.parse(text) as T
}

export class AgentRequestError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function responseError(status: number, text: string) {
  let message = text || `HTTP ${status}`
  try {
    const parsed = JSON.parse(text) as { error?: string }
    if (typeof parsed.error === 'string' && parsed.error) message = parsed.error
  } catch {
    // Keep a plain text server error.
  }
  return new AgentRequestError(message, status)
}

export async function consumeAgentSseResponse(
  res: Response,
  onEvent: (event: AgentStreamEvent) => void,
): Promise<void> {
  if (!res.ok) throw responseError(res.status, await res.text().catch(() => ''))

  if (!res.body) {
    throw new Error('Stream indisponível.')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const frames = buffer.split(/\r?\n\r?\n/)
      buffer = frames.pop() ?? ''
      for (const frame of frames) {
        const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trimStart()).join('\n')
        if (!data) continue
        // Stop at a corrupt frame. Skipping it would invalidate the replay cursor.
        const event: AgentStreamEvent = JSON.parse(data)
        if (!event || !['tool','text','session','error','done','thinking'].includes(event.type)) throw Error('Evento inválido')
        if (event.type === 'thinking' && typeof event.delta !== 'string') throw Error('Evento inválido')
        onEvent(event)
        if (event.type === 'error' || event.type === 'done') return
      }
      if (done) break
    }
  } finally {
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function openAgentStream(url: string, init: RequestInit, signal?: AbortSignal) {
  const opening = new AbortController()
  const timer = setTimeout(() => opening.abort(), 60_000)
  const deadline = AbortSignal.timeout(STREAM_LIMIT_MS)
  try {
    const signals = [opening.signal, deadline]
    if (signal) signals.push(signal)
    const headers = new Headers(init.headers)
    headers.set('X-Ghost-Thinking', '1')
    return await fetch(url, { ...init, headers, signal: AbortSignal.any(signals) })
  } finally {
    clearTimeout(timer)
  }
}

export const agentRepository = {
  async listProviders(): Promise<AgentProviderStatus[]> {
    const res = await requestJson<{ providers: AgentProviderStatus[] }>('/api/agent/providers')
    return res.providers
  },

  async listModels(
    providerId: AgentProviderId,
    refresh = false,
  ): Promise<AgentModelOption[]> {
    const qs = new URLSearchParams({ providerId })
    if (refresh) qs.set('refresh', '1')
    const res = await requestJson<{ models: AgentModelOption[] }>(
      `/api/agent/models?${qs.toString()}`,
    )
    return res.models
  },

  async getPrefs(): Promise<AgentPersistedPrefs> {
    const res = await requestJson<{ prefs: AgentPersistedPrefs }>('/api/agent/prefs')
    return res.prefs
  },

  async savePrefs(patch: {
    roleOverrides?: {decider?: RoleModel|null}
    providerId?: AgentProviderId
    modelForProvider?: { providerId: AgentProviderId; model: string }
    userName?: string
    userRole?: string
  }): Promise<AgentPersistedPrefs> {
    const res = await requestJson<{ prefs: AgentPersistedPrefs }>('/api/agent/prefs', {
      method: 'PUT',
      body: JSON.stringify(patch),
    })
    return res.prefs
  },

  async installProvider(providerId: AgentProviderId): Promise<AgentProviderStatus> {
    const res = await requestJson<{ provider: AgentProviderStatus }>('/api/agent/install', {
      method: 'POST',
      body: JSON.stringify({ providerId }),
    })
    return res.provider
  },

  async loginProvider(providerId: AgentProviderId): Promise<AgentLoginResult> {
    return requestJson<AgentLoginResult>('/api/agent/login', {
      method: 'POST',
      body: JSON.stringify({ providerId }),
    })
  },

  async logoutProvider(providerId: AgentProviderId): Promise<void> {
    await requestJson<{ ok: boolean }>('/api/agent/logout', {
      method: 'POST',
      body: JSON.stringify({ providerId }),
    })
  },

  async uploadAttachment(file: File): Promise<AgentChatAttachment> {
    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result)
        } else {
          reject(new Error('Falha ao ler imagem.'))
        }
      }
      reader.onerror = () => reject(new Error('Falha ao ler imagem.'))
      reader.readAsDataURL(file)
    })
    const res = await requestJson<{ attachment: AgentChatAttachment }>('/api/agent/attachments', {
      method: 'POST',
      body: JSON.stringify({
        name: file.name || 'imagem.png',
        mimeType: file.type || 'image/png',
        dataBase64,
      }),
    })
    return res.attachment
  },

  async streamChat(
    payload: {
      turn?: {id:string;answerId:string;content:string;displayLabel?:string;previousId:string|null;quotedMessages?:{id:string;role:string;excerpt:string}[]}
      runId?: string
      providerId: AgentProviderId
      model?: string
      prompt: string
      sessionId?: string
      scopeBookId?: string
      skillId?: string
      context?: StudioContextPayload
      attachments?: AgentChatAttachment[]
    },
    onEvent: (event: AgentStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const res = await openAgentStream('/api/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, signal)
    await consumeAgentSseResponse(res, onEvent)
  },

  async attachRunStream(
    runId: string,
    onEvent: (event: AgentStreamEvent) => void,
    signal: AbortSignal,
    bookId: string,
  ): Promise<'attached' | 'interrupted' | 'not_found'> {
    const query = new URLSearchParams({ bookId })
    const res = await openAgentStream(`/api/agent/runs/${encodeURIComponent(runId)}/stream?${query}`, {
      method: 'GET',
      cache: 'no-store',
    }, signal)
    if (res.status === 404) {
      return 'not_found'
    }
    await consumeAgentSseResponse(res, onEvent)
    return res.headers.get('X-Ghost-Run') === 'interrupted' ? 'interrupted' : 'attached'
  },

  async stopRun(runId: string): Promise<void> {
    await fetch(`/api/agent/runs/${encodeURIComponent(runId)}/stop`, {
      method: 'POST',
    }).catch(() => {})
  },

  async listSubtasks(filter?: {
    threadId?: string
    bookId?: string
  }): Promise<AgentSubtaskRecord[]> {
    const params = new URLSearchParams()
    if (filter?.threadId) params.set('threadId', filter.threadId)
    if (filter?.bookId) params.set('bookId', filter.bookId)
    const qs = params.toString()
    const data = await requestJson<{ subtasks: AgentSubtaskRecord[] }>(
      `/api/agent/subtasks${qs ? `?${qs}` : ''}`,
    )
    return data.subtasks || []
  },

  async cancelSubtask(taskId: string): Promise<void> {
    await requestJson(`/api/agent/subtasks/${encodeURIComponent(taskId)}/cancel`, {
      method: 'POST',
    })
  },

  async getByokConfig(): Promise<{
    byokProviders: UiByokProvider[]
    byokModels: UiByokModelProfile[]
    byokPresets: UiByokProviderPreset[]
  }> {
    return requestJson('/api/agent/byok')
  },

  async saveByokProvider(input: {
    id?: string
    name: string
    protocol: UiByokProtocol
    baseUrl?: string
    apiKey?: string
    clearApiKey?: boolean
    defaultModel?: string
    enabled?: boolean
  }): Promise<{ provider: UiByokProvider; providers: UiByokProvider[] }> {
    return requestJson('/api/agent/byok', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async testByokProvider(id: string): Promise<{
    ok: boolean
    latencyMs: number
    modelCount: number
    error?: string
  }> {
    return requestJson('/api/agent/byok/test', {
      method: 'POST',
      body: JSON.stringify({ id }),
    })
  },

  async deleteByokProvider(id: string): Promise<{
    removed: boolean
    providers: UiByokProvider[]
  }> {
    return requestJson(`/api/agent/byok/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async saveByokModel(
    input: Partial<UiByokModelProfile> & {
      label: string
      modelId: string
      credentialId: string
      protocol: UiByokProtocol
    },
  ): Promise<{ model: UiByokModelProfile; models: UiByokModelProfile[] }> {
    return requestJson('/api/agent/byok/models', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async testByokModel(id: string): Promise<{
    ok: boolean
    latencyMs: number
    protocol?: string
    model?: string
    preview?: string
    error?: string
  }> {
    return requestJson('/api/agent/byok/models/test', {
      method: 'POST',
      body: JSON.stringify({ id }),
    })
  },

  async deleteByokModel(id: string): Promise<{
    removed: boolean
    models: UiByokModelProfile[]
  }> {
    return requestJson(`/api/agent/byok/models/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async getUsage(params?: { days?: number; date?: string }): Promise<UiLlmUsageSummary> {
    const qs = new URLSearchParams()
    if (params?.days) qs.set('days', String(params.days))
    if (params?.date) qs.set('date', params.date)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return requestJson<UiLlmUsageSummary>(`/api/agent/usage${suffix}`)
  },

  async deleteSubtask(taskId: string): Promise<void> {
    await requestJson(`/api/agent/subtasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    })
  },
}
