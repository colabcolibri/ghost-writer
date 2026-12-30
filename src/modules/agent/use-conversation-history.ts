import { useEffect, useRef, useState } from 'react'
import { loadAgentThreads, type SavedAgentThread } from '@/lib/agent-chat-store'
import { requestJson } from '@/lib/book-repository'

type History = { threads: SavedAgentThread[]; deleted: string[]; conflicts: string[] }

export function useConversationHistory(book: string, streaming: boolean, historyOpen: boolean) {
  const [remote, set] = useState<History>()
  const [failed, fail] = useState(false)
  const [tick, refresh] = useState(0)
  const sequence = useRef(0)
  const imported = useRef(false)
  async function sync(
    remove?: string,
    link?: { thread: string; message: string; research: string },
  ) {
    const current = ++sequence.current
    const legacy = imported.current ? [] : loadAgentThreads(book)
    const threads = legacy.map(({ sessionId, ...thread }) => ({
      ...thread,
      scopeVersion: 1,
      messages: thread.messages.map(({ attachments, recovery, ...m }) => ({
        ...m,
        recovery: recovery === 'offline' || recovery === 'reconnecting' ? 'interrupted' : recovery,
        attachments: attachments?.map(({ path, url, ...image }) => image),
      })),
    }))
    try {
      const data = await requestJson<History>(
        '/api/books/' + encodeURIComponent(book) + '/conversations',
        { method: 'POST', body: JSON.stringify({ threads, remove, link }) },
      )
      if (current === sequence.current) {
        imported.current = true
        // Reopening an archived reply must not automatically perform another research save.
        for (const t of data.threads) for (const m of t.messages) m.researchComplete = false
        set(data)
        fail(false)
      }
      return true
    } catch {
      if (current === sequence.current) {
        fail(true)
        set((prev) => prev ?? { threads: legacy, deleted: [], conflicts: [] })
      }
      return false
    }
  }
  useEffect(() => {
    if (streaming) return
    void sync()
    return () => {
      sequence.current++
    }
  }, [book, streaming, historyOpen, tick])
  return {
    ready: !!remote,
    threads: remote?.threads ?? [],
    deleted: remote?.deleted ?? [],
    failed,
    conflict: !!remote?.conflicts.length,
    refresh: () => refresh((n) => n + 1),
    remove: sync,
    link: (thread: string, message: string, research: string) =>
      sync(undefined, { thread, message, research }),
  }
}
