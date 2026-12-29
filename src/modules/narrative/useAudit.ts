import { useEffect, useState } from 'react'
import type { Story, inspectRoutes } from '../../../narrative/index'

type Result = {
  story: Story
  seed: number
  report?: ReturnType<typeof inspectRoutes>
  failure?: string
}
export function useAudit(
  story: Story | undefined,
  seed: number,
): Pick<Result, 'report' | 'failure'> {
  const [result, set] = useState<Result>()
  useEffect(() => {
    if (!story) return
    const worker = new Worker(new URL('./audit.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      set({ story, seed, ...data })
      worker.terminate()
    }
    worker.onerror = (event) => {
      set({ story, seed, failure: event.message || 'Worker error' })
      worker.terminate()
    }
    worker.postMessage({ story, seed })
    return () => worker.terminate()
  }, [story, seed])
  return result && result.story === story && result.seed === seed ? result : {}
}
