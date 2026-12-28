import fs from 'node:fs/promises'
import path from 'node:path'
import { resolveBookLocation, type BookMetaFile } from './book-service.ts'
import { resolveNonfictionTaxonomy } from '../../src/lib/nonfiction-taxonomy.ts'

/** Validate the intended catalog before dispatching to the shared storage adapter. */
export async function assertCatalogTarget(
  root: string,
  bookId: string,
  target: 'concept' | 'character',
  items: Record<string, unknown>[] = [],
) {
  const { bookDir } = await resolveBookLocation(root, bookId)
  const meta: BookMetaFile = JSON.parse(await fs.readFile(path.join(bookDir, 'book.json'), 'utf8'))
  const nonfiction = meta.bookKind === 'nonfiction'
  if (target !== (nonfiction ? 'concept' : 'character'))
    throw Error(
      nonfiction ? 'Use gw_get_concepts e target=concept.' : 'Use gw_get_characters e target=character.',
    )
  if (!items.length) return
  const active = new Set(resolveNonfictionTaxonomy(meta.nonfictionTaxonomy).entityTypes.map((t) => t.id))
  for (const item of items) {
    const kind = item.entityKind
    if (kind === undefined) continue // Partial updates retain their stored type.
    if (typeof kind !== 'string' || (nonfiction ? !active.has(kind) : kind !== 'character'))
      throw Error('Tipo de ficha não habilitado. Consulte gw_get_book_overview antes de cadastrar.')
  }
}
