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

export type AgentStreamEvent =
  | { type: 'session'; sessionId: string }
  | {
      type: 'tool'
      stepId?: string
      name: string
      detail?: string
      status?: 'running' | 'done'
      input?: string
      output?: string
      durationMs?: number
    }
  | { type: 'text'; delta: string }
  | { type: 'done'; sessionId?: string }
  | { type: 'error'; message: string }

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
  if (!res.ok) {
    let message = text || `HTTP ${res.status}`
    try {
      const parsed = JSON.parse(text) as { error?: string }
      if (parsed.error) message = parsed.error
    } catch {
      // keep raw message
    }
    throw new Error(message)
  }
  return JSON.parse(text) as T
}

async function consumeAgentSseResponse(
  res: Response,
  onEvent: (event: AgentStreamEvent) => void,
): Promise<void> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let message = text || `HTTP ${res.status}`
    try {
      const parsed = JSON.parse(text) as { error?: string }
      if (parsed.error) message = parsed.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }

  if (!res.body) {
    throw new Error('Stream indisponível.')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const frames = buffer.split('\n\n')
    buffer = frames.pop() ?? ''

    for (const frame of frames) {
      const dataLine = frame.split('\n').find((l) => l.startsWith('data:'))
      if (!dataLine) continue
      const jsonStr = dataLine.slice('data:'.length).trim()
      if (!jsonStr) continue
      try {
        const event = JSON.parse(jsonStr) as AgentStreamEvent
        onEvent(event)
      } catch {
        // ignore malformed frames
      }
    }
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
    const res = await fetch('/api/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    })
    await consumeAgentSseResponse(res, onEvent)
  },

  async attachRunStream(
    runId: string,
    onEvent: (event: AgentStreamEvent) => void,
    signal?: AbortSignal,
  ): Promise<'attached' | 'not_found'> {
    const res = await fetch(`/api/agent/runs/${encodeURIComponent(runId)}/stream`, {
      method: 'GET',
      signal,
    })
    if (res.status === 404) {
      return 'not_found'
    }
    await consumeAgentSseResponse(res, onEvent)
    return 'attached'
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
