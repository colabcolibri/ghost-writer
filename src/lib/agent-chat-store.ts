import {
  buildMessageExcerpt,
  buildQuotedMessagesPrompt,
  type QuotedChatMessage,
} from '@ghost/ui/base'
import type {
  AgentChatAttachment,
  AgentModelOption,
  AgentProviderId,
} from './agent-repository'

export { buildMessageExcerpt, buildQuotedMessagesPrompt, type QuotedChatMessage }

export interface ChatToolActivity {
  id: string
  stepId?: string
  name: string
  detail?: string
  status?: 'running' | 'done'
  input?: string
  output?: string
  durationMs?: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  displayLabel?: string
  quotedMessages?: QuotedChatMessage[]
  attachments?: AgentChatAttachment[]
  tools?: ChatToolActivity[]
  error?: string
  legacyContext?: boolean
  researchId?: string
  researchBook?: string
  researchChapter?: string
  researchComplete?: boolean
  streaming?: boolean
}

export interface SavedAgentThread {
  id: string
  bookId: string
  title: string
  providerId: AgentProviderId
  model: string
  sessionId?: string
  scopeVersion?: number
  updatedAt: string
  messages: ChatMessage[]
}

export const CHAT_SCOPE_VERSION = 1
const STORAGE_PREFIX = 'gw:agent-threads:v1:'
const MAX_THREADS_PER_BOOK = 30

function keyForBook(bookId: string): string {
  return `${STORAGE_PREFIX}${bookId || '__global__'}`
}

export function finalizeChatMessage(
  msg: ChatMessage,
  extra?: Partial<ChatMessage>,
): ChatMessage {
  return {
    ...msg,
    ...extra,
    streaming: false,
    tools: msg.tools?.map((tool) =>
      tool.status === 'running' ? { ...tool, status: 'done' as const } : tool,
    ),
  }
}

export function loadAgentThreads(bookId: string): SavedAgentThread[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(keyForBook(bookId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as SavedAgentThread[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(t => t.bookId === bookId)
      .map((t) => ({
        ...t,
        // Keep history visible but retire provider sessions from before MCP isolation.
        sessionId: t.scopeVersion === CHAT_SCOPE_VERSION ? t.sessionId : undefined,
        messages: (t.messages || []).map((m) => finalizeChatMessage(m,
          t.scopeVersion !== CHAT_SCOPE_VERSION && m.role === 'assistant' ? { legacyContext: true, researchComplete: false } : undefined,
        )),
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  } catch {
    return []
  }
}

const MAX_TOOL_INPUT_PERSIST_CHARS = 400
const MAX_TOOL_OUTPUT_PERSIST_CHARS = 800

function compactToolForStorage(tool: ChatToolActivity): ChatToolActivity {
  return {
    ...tool,
    input:
      tool.input && tool.input.length > MAX_TOOL_INPUT_PERSIST_CHARS
        ? `${tool.input.slice(0, MAX_TOOL_INPUT_PERSIST_CHARS)}…`
        : tool.input,
    output:
      tool.output && tool.output.length > MAX_TOOL_OUTPUT_PERSIST_CHARS
        ? `${tool.output.slice(0, MAX_TOOL_OUTPUT_PERSIST_CHARS)}…`
        : tool.output,
  }
}

export function saveAgentThreads(bookId: string, threads: SavedAgentThread[]): void {
  if (typeof window === 'undefined') return
  try {
    const trimmed = threads
      .slice(0, MAX_THREADS_PER_BOOK)
      .map((t) => ({
        ...t,
        messages: t.messages.slice(-80).map((m) => ({
          ...finalizeChatMessage(m),
          tools: m.tools ? m.tools.map((tool) => compactToolForStorage({ ...tool, status: tool.status === 'running' ? 'done' : tool.status })) : undefined,
        })),
      }))
    window.localStorage.setItem(keyForBook(bookId), JSON.stringify(trimmed))
  } catch {
    // ignore storage quota errors
  }
}

export function deriveThreadTitle(prompt: string, displayLabel?: string): string {
  const source = (displayLabel || prompt).replace(/\s+/g, ' ').trim()
  if (source.length <= 56) return source
  return `${source.slice(0, 55)}…`
}

const MODELS_CACHE_PREFIX = 'gw:agent-models:v1:'
const MODELS_STALE_MS = 6 * 60 * 60 * 1000 // 6 hours

export interface CachedModelsEntry {
  models: AgentModelOption[]
  updatedAt: number
  isStale: boolean
}

export function loadCachedModels(providerId: AgentProviderId): CachedModelsEntry | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(`${MODELS_CACHE_PREFIX}${providerId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { models?: AgentModelOption[]; updatedAt?: number }
    if (!Array.isArray(parsed.models) || typeof parsed.updatedAt !== 'number') return null
    return {
      models: parsed.models,
      updatedAt: parsed.updatedAt,
      isStale: Date.now() - parsed.updatedAt > MODELS_STALE_MS,
    }
  } catch {
    return null
  }
}

export function saveCachedModels(
  providerId: AgentProviderId,
  models: AgentModelOption[],
): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      `${MODELS_CACHE_PREFIX}${providerId}`,
      JSON.stringify({ models, updatedAt: Date.now() }),
    )
  } catch {
    // ignore storage quota errors
  }
}

export function clearCachedModels(providerId: AgentProviderId): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(`${MODELS_CACHE_PREFIX}${providerId}`)
  } catch {
    // ignore
  }
}

const AGENT_PREFS_KEY = 'gw:agent-prefs:v1'

export interface AgentUserPrefs {
  providerId?: AgentProviderId
  modelByProvider: Partial<Record<AgentProviderId, string>>
}

export function loadAgentPrefs(): AgentUserPrefs {
  if (typeof window === 'undefined') return { modelByProvider: {} }
  try {
    const raw = window.localStorage.getItem(AGENT_PREFS_KEY)
    if (!raw) return { modelByProvider: {} }
    const parsed = JSON.parse(raw) as Partial<AgentUserPrefs>
    return {
      providerId: parsed.providerId,
      modelByProvider:
        parsed.modelByProvider && typeof parsed.modelByProvider === 'object'
          ? parsed.modelByProvider
          : {},
    }
  } catch {
    return { modelByProvider: {} }
  }
}

export function saveAgentPrefs(patch: {
  providerId?: AgentProviderId
  modelForProvider?: { providerId: AgentProviderId; model: string }
}): AgentUserPrefs {
  const current = loadAgentPrefs()
  const next: AgentUserPrefs = {
    providerId: patch.providerId ?? current.providerId,
    modelByProvider: {
      ...current.modelByProvider,
      ...(patch.modelForProvider
        ? { [patch.modelForProvider.providerId]: patch.modelForProvider.model }
        : {}),
    },
  }
  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(next)
    try {
      window.localStorage.setItem(AGENT_PREFS_KEY, serialized)
    } catch {
      // Free space from bulky thread history caches and retry once
      try {
        for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
          const k = window.localStorage.key(i)
          if (k && k.startsWith(STORAGE_PREFIX)) {
            window.localStorage.removeItem(k)
            break
          }
        }
        window.localStorage.setItem(AGENT_PREFS_KEY, serialized)
      } catch {
        // ignore storage errors (server-side ~/.gw/agent-prefs.json still persists it)
      }
    }
  }
  return next
}
