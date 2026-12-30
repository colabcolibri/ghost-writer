import { z } from 'zod'
import { resolveBookLocation } from '../../core/book-service.ts'
import { assertNarrative } from '../../core/manuscript.ts'

export function narrativeLocation(root: string) {
  return async (bookId: string) => {
    const loc = await resolveBookLocation(root, bookId)
    return { ...loc, meta: await assertNarrative(loc.bookDir) }
  }
}
export type NarrativeLocation = ReturnType<typeof narrativeLocation>
export const revisionSchema = z.string().regex(/^[0-9a-f]{64}$/)
export const seedSchema = z.number().int().min(0).max(4294967295)
