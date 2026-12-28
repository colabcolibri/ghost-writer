import { useState, useEffect } from 'react'
import { requestJson } from '@/lib/book-repository'
const api = '/api/agent/coauthor/'
export function useCoauthorResource<T>(route: string) {
  const [rows, setRows] = useState<T[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    requestJson<T[]>(api + route, { signal: controller.signal })
      .then(setRows)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [route])
  async function save(change: object) {
    setBusy(true)
    setError('')
    try {
      const next = await requestJson<T[]>(api + route.split('?')[0], {
        method: 'POST',
        body: JSON.stringify(change),
      })
      setRows(next)
      return next
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return { rows, save, error, busy }
}
