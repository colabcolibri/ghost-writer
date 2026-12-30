import { restoreMessage } from './agent-run'
import {
  buildMessageExcerpt,
  buildQuotedMessagesPrompt,
  type QuotedChatMessage,
} from '@ghost/ui/base'
import type { AgentModelOption, AgentProviderId } from './agent-repository'

export { buildMessageExcerpt, buildQuotedMessagesPrompt, type QuotedChatMessage }

import type { ChatMessage } from './conversation-events.ts'
export type { ChatMessage, ChatToolActivity } from './conversation-events.ts'
export { deriveThreadTitle } from './conversation-events.ts'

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

function keyForBook(bookId: string): string {
  return `${STORAGE_PREFIX}${bookId || '__global__'}`
}

// Read-only migration source for installations predating server history.
export function loadAgentThreads(bookId: string): SavedAgentThread[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(keyForBook(bookId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as SavedAgentThread[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((t) => t.bookId === bookId)
      .map((t) => ({
        ...t,
        // Keep history visible but retire provider sessions from before MCP isolation.
        sessionId: t.scopeVersion === CHAT_SCOPE_VERSION ? t.sessionId : undefined,
        messages: (t.messages || []).map((m) =>
          restoreMessage(
            t.scopeVersion !== CHAT_SCOPE_VERSION && m.role === 'assistant'
              ? { ...m, legacyContext: true, researchComplete: false }
              : m,
          ),
        ),
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  } catch {
    return []
  }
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

export function saveCachedModels(providerId: AgentProviderId, models: AgentModelOption[]): void {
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
      // Never discard a conversation to make space for preferences.
    }
  }
  return next
}
