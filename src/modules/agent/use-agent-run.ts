import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import { useAgentThinking } from '@ghost/ui/base'
import { followRun, finishMessage } from '@/lib/agent-run'
import { agentRepository, type AgentStreamEvent } from '@/lib/agent-repository'
import type { ChatMessage } from '@/lib/agent-chat-store'
import { clearActiveRun, saveActiveRun } from './chat-storage'

type Start = (receive: (event: AgentStreamEvent) => void, signal: AbortSignal) => Promise<void>

export function useAgentRun(
  bookKey: string,
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>,
  setSession: (id: string) => void,
  setStreaming: (active: boolean) => void,
  reload: () => Promise<void>,
) {
  const { history, updateThinking } = useAgentThinking()
  const active = useRef<{ runId: string; controller: AbortController } | null>(null)
  const refresh = useRef(reload)
  refresh.current = reload

  // Detach the subscriber only. A remount will read the same run, never send a second prompt.
  useEffect(
    () => () => {
      active.current?.controller.abort()
      active.current = null
    },
    [bookKey],
  )

  const follow = useCallback(
    async (threadId: string, message: ChatMessage, start?: Start) => {
      const runId = message.runId
      if (!runId || active.current) return
      const controller = new AbortController()
      const { signal } = controller
      active.current = { runId, controller }
      saveActiveRun(bookKey, { runId, threadId, assistantMsgId: message.id })
      setStreaming(true)
      let offline = false
      try {
        await followRun({
          message,
          signal,
          onThinking: (delta, snapshot) => updateThinking(runId, delta, runId, snapshot),
          start: start && ((receive) => start(receive, signal)),
          attach: (receive) => agentRepository.attachRunStream(runId, receive, signal, bookKey),
          update: (next, session) => {
            if (signal.aborted) return
            if (session) setSession(session)
            offline = next.recovery === 'offline'
            setMessages((previous) =>
              previous.map((item) => (item.id === message.id ? next : item)),
            )
          },
        })
      } finally {
        if (active.current?.controller === controller) {
          updateThinking(runId)
          active.current = null
          setStreaming(false)
          if (!offline) void refresh.current().catch(() => {})
        }
      }
    },
    [bookKey, setMessages, setSession, setStreaming, updateThinking],
  )

  const stop = useCallback(() => {
    const run = active.current
    if (!run) return
    active.current = null
    updateThinking(run.runId)
    run.controller.abort()
    clearActiveRun(bookKey, run.runId)
    void agentRepository.stopRun(run.runId)
    setStreaming(false)
    setMessages((prev) =>
      prev.map((m) => (m.runId === run.runId ? finishMessage(m, 'stopped') : m)),
    )
  }, [bookKey, setMessages, setStreaming, updateThinking])

  return { follow, stop, thinking: history }
}
