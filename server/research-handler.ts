import type { LibraryTarget } from './core/library-location.ts'
import { z } from 'zod'
import { moveResearch, researchInput, reviewResearch, writeResearch } from './core/research.ts'
import { lookupReferences } from './core/research-lookup.ts'

const command = z.union([
  moveResearch,
  reviewResearch,
  z
    .object({
      action: z.literal('crossref'),
      scope: researchInput.shape.scope,
      query: z.string().trim().min(3).max(250),
    })
    .strict(),
  z
    .object({ action: z.literal('save'), origin: z.enum(['chat', 'author']), input: researchInput })
    .strict(),
])
export async function researchCommand(root: string, bookId: LibraryTarget, body: unknown) {
  const parsed = command.safeParse(body)
  if (!parsed.success) throw Error('Confira os dados da pesquisa e das fontes.')
  const op = parsed.data
  if (op.action === 'crossref') return lookupReferences(root, bookId, op.query, fetch, op.scope)
  return writeResearch(root, bookId, op)
}
