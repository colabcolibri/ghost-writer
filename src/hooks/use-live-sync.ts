import { useEffect, useRef } from 'react'
import {
  isRecentLocalMutation,
  subscribeLiveSync,
  type LiveChangeEvent,
  type LiveEventTopic,
} from '@/lib/live-sync'

interface UseLiveSyncOptions {
  enabled?: boolean
  ignoreLocalWrites?: boolean
}

/**
 * Declarative real-time subscription to server-side book/collection changes.
 * Shares a single EventSource connection across the entire application.
 */
export function useLiveSync(
  topics: readonly LiveEventTopic[],
  onChange: (event: LiveChangeEvent) => void,
  options: UseLiveSyncOptions = {},
): void {
  const { enabled = true, ignoreLocalWrites = true } = options
  const callbackRef = useRef(onChange)
  callbackRef.current = onChange

  const topicsKey = topics.join(',')

  useEffect(() => {
    if (!enabled) return
    const topicSet = new Set(topicsKey.split(',').filter(Boolean) as LiveEventTopic[])
    return subscribeLiveSync((event) => {
      if (ignoreLocalWrites && isRecentLocalMutation()) return
      if (event.topics.some((t) => topicSet.has(t))) {
        callbackRef.current(event)
      }
    })
  }, [enabled, ignoreLocalWrites, topicsKey])
}
