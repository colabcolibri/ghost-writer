import { useMemo } from 'react'
import type { BookMeta } from '@/types/book'
import { countWords } from './text-metrics'

export function useBookProgress(meta: BookMeta, contents: Record<string, string>) {
  const totalWords = useMemo(
    () => meta.chapters.reduce((sum, chapter) => sum + countWords(contents[chapter.id] || ''), 0),
    [meta.chapters, contents],
  )
  const hasTarget = meta.targetWords > 0
  const progress = hasTarget ? Math.min(100, Math.round(totalWords * 100 / meta.targetWords)) : 0
  return { totalWords, hasTarget, progress }
}
