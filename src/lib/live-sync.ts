import { isShowcase } from '@/lib/edition'
export type LiveEventTopic =
  | 'chapters'
  | 'meta'
  | 'characters'
  | 'tags'
  | 'threads'
  | 'knowledge'
  | 'illustrations'
  | 'assets'
  | 'collections'
  | 'history'
  | 'subtasks'

export interface LiveChangeEvent {
  topics: LiveEventTopic[]
  timestamp: number
}

type Listener = (event: LiveChangeEvent) => void

const listeners = new Set<Listener>()
let eventSource: EventSource | null = null
let lastLocalMutationAt = 0

/**
 * Call whenever the local UI initiates a write so incoming fs.watch echoes
 * within a short window don't clobber the user's active typing state.
 */
export function markLocalMutation(): void {
  lastLocalMutationAt = Date.now()
}

export function isRecentLocalMutation(windowMs = 900): boolean {
  return Date.now() - lastLocalMutationAt < windowMs
}

function ensureConnection(): void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return
  if (eventSource) return

  const es = new EventSource('/api/events')
  es.addEventListener('gw-change', (raw) => {
    try {
      const parsed = JSON.parse((raw as MessageEvent<string>).data) as LiveChangeEvent
      if (!Array.isArray(parsed.topics) || parsed.topics.length === 0) return
      for (const listener of listeners) {
        listener(parsed)
      }
    } catch {
      // ignore malformed event payloads
    }
  })

  eventSource = es
}

function teardownIfIdle(): void {
  if (listeners.size === 0 && eventSource) {
    eventSource.close()
    eventSource = null
  }
}

export function subscribeLiveSync(listener: Listener): () => void {
  if (isShowcase) return () => {}
  listeners.add(listener)
  ensureConnection()
  return () => {
    listeners.delete(listener)
    teardownIfIdle()
  }
}
