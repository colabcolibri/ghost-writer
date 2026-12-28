import { z } from 'zod'
import { researchInput, reviewResearch, writeResearch } from './core/research.ts'
import { lookupReferences } from './core/research-lookup.ts'

const command = z.union([
  reviewResearch,
  z.object({ action: z.literal('crossref'), query: z.string().trim().min(3).max(250) }).strict(),
  z
    .object({ action: z.literal('save'), origin: z.enum(['chat', 'author']), input: researchInput })
    .strict(),
])
export async function researchCommand(root: string, bookId: string, body: unknown) {
  const parsed = command.safeParse(body)
  if (!parsed.success) throw Error('Confira os dados da pesquisa e das fontes.')
  const op = parsed.data
  if (op.action === 'crossref') return lookupReferences(root, bookId, op.query)
  return writeResearch(root, bookId, op)
}
