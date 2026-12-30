import { runtime, type Story } from './runtime.ts'
import { connections, type Report } from './management.ts'

// The audit retains a sample of playable routes. Absence of a witness
// does not prove that the declared sequence is impossible.
export function eventRoutes(story: Story, report: Report) {
  const engine = runtime(story)
  const { incoming } = connections(report.edges)
  const seen = new Map<number[], string[]>()
  return (cause: string, effect: string) => {
    for (const { path } of incoming.get(effect) ?? []) {
      if (!path) continue
      let itinerary = seen.get(path)
      if (!itinerary) {
        try {
          itinerary = engine.itinerary(path, report.seed)
        } catch {
          continue
        }
        seen.set(path, itinerary)
      }
      if (itinerary.at(-1) === effect && itinerary.slice(0, -1).includes(cause)) return path
    }
  }
}
