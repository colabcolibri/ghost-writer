import { useEffect, useMemo, useState } from 'react'
import { useLiveSync } from '@/hooks/use-live-sync'
import { knowledgeRepository } from '@/lib/knowledge-repository'
import { threadsRepository } from '@/lib/threads-repository'
import type { BookChapter, BookThreadsData, KnowledgeFileSummary } from '@/types/book'

interface Sources {
  id: string
  data: BookThreadsData
  files: KnowledgeFileSummary[]
  unavailable: boolean
}

export function useChapterContext(bookId?: string, chapter?: BookChapter) {
  const [sources, setSources] = useState<Sources>()
  const [revision, refresh] = useState(0)
  useLiveSync(['threads', 'knowledge', 'meta'], () => refresh(v => v + 1), { enabled: !!bookId })
  useEffect(() => {
    if (!bookId) return
    let cancelled = false
    void Promise.all([
      threadsRepository.getThreads(bookId).catch(()=>null),
      knowledgeRepository.list(bookId).catch(() => null),
    ]).then(([data, catalog]) => {
      if (!cancelled) setSources({ id: bookId, data:data??{threads:[],canon:[],issues:[]}, files: catalog?.files ?? [], unavailable: !catalog || !data })
    })
    return () => { cancelled = true }
  }, [bookId, revision])

  return useMemo(() => {
    if (!chapter || !bookId) return null
    const source = sources?.id === bookId ? sources : undefined
    const data = source?.data
    const threads = (data?.threads ?? []).filter(thread => thread.beats.some(beat => beat.chapterId === chapter.id && (!beat.bookId || beat.bookId === bookId)))
    const ids = new Set(threads.map(thread => thread.id))
    const facts = (data?.canon ?? []).filter(fact =>
      (fact.sourceChapterId === chapter.id && (!fact.sourceBookId || fact.sourceBookId === bookId)) || fact.relatedThreadIds?.some(id => ids.has(id)))
    const issues = (data?.issues ?? []).filter(issue =>
      issue.status === 'open' && issue.locations.some(loc => loc.chapterId === chapter.id && (!loc.bookId || loc.bookId === bookId)))
    const direct = chapter.knowledgeRefs ?? []
    const inherited = [...new Set(facts.map(fact => fact.sourceRef?.trim())
      .filter((ref): ref is string => !!ref && !direct.includes(ref)))]
    return { chapter, threads, facts, issues, direct, inherited, files: source?.files ?? [],
      loading: !source, unavailable: source?.unavailable }
  }, [chapter, bookId, sources])
}

export type ChapterContext = NonNullable<ReturnType<typeof useChapterContext>>
