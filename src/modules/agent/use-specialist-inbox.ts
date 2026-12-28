import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { useI18n } from '@/i18n'
import { useLiveSync } from '@/hooks/use-live-sync'
import { agentRepository, type AgentSubtaskRecord } from '@/lib/agent-repository'
import { INBOX_BATCH_SIZE } from '@/lib/agent-limits'
interface Options {
  bookId?: string
  activeThreadId: string | null
  streaming: boolean
  isProviderReady: boolean
  open: boolean
  composing: boolean
  sendMessage: (prompt: string, label?: string) => Promise<void>
}
export function useSpecialistInbox({
  bookId,
  activeThreadId,
  streaming,
  isProviderReady,
  open,
  composing,
  sendMessage,
}: Options) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [bookSubtasks, setBookSubtasks] = useState<AgentSubtaskRecord[]>([])
  const wokenSubtasksRef = useRef<Set<string>>(new Set())
  const version = useRef(0)
  const refreshSubtasks = useCallback(async () => {
    const request = ++version.current
    try {
      const list = await agentRepository.listSubtasks(bookId ? { bookId: bookId } : undefined)
      if (request === version.current) setBookSubtasks(list)
    } catch {
      // Keep chat resilient if subtasks endpoint is unavailable
    }
  }, [bookId])

  const subtasks = useMemo(
    () => (activeThreadId ? bookSubtasks.filter((st) => st.threadId === activeThreadId) : []),
    [bookSubtasks, activeThreadId],
  )

  useEffect(() => {
    void refreshSubtasks()
  }, [refreshSubtasks])

  useLiveSync(
    ['subtasks'],
    () => {
      void refreshSubtasks()
    },
    { ignoreLocalWrites: false },
  )

  const pendingInboxSubtasks = useMemo(
    () =>
      activeThreadId
        ? subtasks.filter(
            (st) =>
              st.threadId === activeThreadId &&
              st.source !== 'native' &&
              st.status === 'done' &&
              !st.deliveredToParent,
          )
        : [],
    [subtasks, activeThreadId],
  )

  const runningThreadSubtasksCount = useMemo(
    () =>
      activeThreadId
        ? subtasks.filter((st) => st.threadId === activeThreadId && st.status === 'running').length
        : 0,
    [subtasks, activeThreadId],
  )

  const deliverQueuedSubtasks = useCallback(
    (batch: AgentSubtaskRecord[]) => {
      if (batch.length === 0 || streaming || !isProviderReady) return
      batch = batch.slice(0, INBOX_BATCH_SIZE)
      for (const st of batch) {
        wokenSubtasksRef.current.add(st.id)
      }
      if (batch.length === 1) {
        const only = batch[0]
        void sendMessage(
          t('agent.subtaskAutoWakePrompt', {
            title: only.title.slice(0,128),
            role: only.role.slice(0,80),
          }),
          `✓ ${only.role}: ${only.title}`,
        )
        return
      }

      const prompt = isEn
        ? `${batch.length} background subtasks finished and were delivered to this thread's inbox. Please review all delivered results together and summarize the outcome cleanly.`
        : `${batch.length} sub-tasks em background foram concluídas e entregues acumuladas na fila desta conversa. Por favor, consolide todos os resultados entregues e apresente um resumo claro.`
      const displayLabel = isEn
        ? `✓ ${batch.length} subtasks ready from queue`
        : `✓ ${batch.length} sub-tasks entregues da fila`
      void sendMessage(prompt, displayLabel)
    },
    [streaming, isProviderReady, sendMessage, t, isEn],
  )

  // Batch inbox auto-delivery: never interrupts while the user is typing/dictating or while
  // other parallel subtasks are still running. Once idle, delivers the accumulated batch together.
  useEffect(() => {
    if (!activeThreadId || streaming || !isProviderReady || !open) return
    if (composing) return
    if (runningThreadSubtasksCount > 0) return

    const unwoken = pendingInboxSubtasks.slice(0, INBOX_BATCH_SIZE).filter((st) => !wokenSubtasksRef.current.has(st.id))
    if (unwoken.length === 0) return

    const timer = window.setTimeout(() => {
      deliverQueuedSubtasks(unwoken)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [
    activeThreadId,
    streaming,
    isProviderReady,
    open,
    composing,
    runningThreadSubtasksCount,
    pendingInboxSubtasks,
    deliverQueuedSubtasks,
  ])

  return {
    bookSubtasks,
    subtasks,
    refreshSubtasks,
    pendingInboxSubtasks,
    runningThreadSubtasksCount,
    deliverQueuedSubtasks,
  }
}
