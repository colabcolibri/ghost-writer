import path from 'node:path'
import { readJson, type BookMetaFile } from './book-service.ts'
import type { CollectionFile } from './collection-service.ts'

export async function resolveCollectionBookKind(
  colDir: string,
  col: CollectionFile,
): Promise<'fiction' | 'nonfiction'> {
  if (col.bookKind === 'nonfiction' || col.bookKind === 'fiction') {
    return col.bookKind
  }
  const firstTome = [...(col.tomes || [])].sort((a, b) => a.order - b.order)[0]
  if (firstTome) {
    const firstMeta = await readJson<BookMetaFile | null>(
      path.join(colDir, 'tomes', firstTome.bookId, 'book.json'),
      null,
    )
    if (firstMeta?.bookKind === 'nonfiction' || firstMeta?.bookKind === 'fiction') {
      return firstMeta.bookKind
    }
  }
  return 'fiction'
}
