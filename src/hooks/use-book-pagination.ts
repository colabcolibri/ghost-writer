import { useLayoutEffect, useState } from 'react'
import type { BookMeta } from '@/types/book'
import type { BookPaginationSummary } from './measure-book'

export function useBookPagination(
  meta: BookMeta | null,
  chaptersContent: Record<string, string>,
  enabled = true,
): BookPaginationSummary {
  const [summary, setSummary] = useState<BookPaginationSummary>({
    startPages: {},
    pageCounts: {},
    blankBefore: {},
    totalPages: 0,
  })

  const [failure, setFailure] = useState<Error>()
  useLayoutEffect(() => {
    if (!enabled || !meta) return
    let current = true
    import('./measure-book')
      .then(({ measureBook }) => {
        if (current) setSummary(measureBook(meta, chaptersContent))
      })
      .catch((error) => {
        if (current) setFailure(error)
      })
    return () => {
      current = false
    }
  }, [enabled, meta, chaptersContent])

  if (failure) throw failure
  return summary
}
