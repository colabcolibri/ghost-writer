import { useEffect, useState } from 'react'
import { useLiveSync } from '@/hooks/use-live-sync'
import { requestJson } from '@/lib/book-repository'
import type { ReviewReport, ReviewScope } from '@/types/review'

export function useReview(bookId: string, scope: ReviewScope, flush: () => Promise<boolean>) {
  const [report, setReport] = useState<ReviewReport>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [pair, setPair] = useState<{ id: string; title: string }[]>([])
  const first = pair.length === 2 ? pair[0].id : undefined
  const second = pair[1]?.id
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion((v) => v + 1)
  useLiveSync(['chapters', 'threads', 'collections', 'meta', 'knowledge'], refresh)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const params = new URLSearchParams({ scope, offset: String(offset) })
    if (first && second) for (const id of [first, second]) params.append('compare', id)
    setLoading(true)
    setError(false)
    void (async () => {
      if (!(await flush())) throw Error()
      signal.throwIfAborted()
      const result = await requestJson<ReviewReport>(
        '/api/books/' + encodeURIComponent(bookId) + '/review?' + params,
        { signal },
      )
      if (!signal.aborted) setReport(result)
    })()
      .catch(() => {
        if (!signal.aborted) setError(true)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [scope, bookId, offset, version, flush, first, second])
  return { report, error, loading, offset, setOffset, pair, setPair, refresh }
}
