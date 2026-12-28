import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { readChapter, resolveBookLocation, type BookMetaFile } from './book-service.ts'
import { getAuditPasses, WRITING_REVIEW_PASSES } from '../../src/lib/evaluation/index.ts'

export async function auditPolicy(root: string, bookId: string, pass: string, scope = 'book') {
  const { bookDir, collectionId } = await resolveBookLocation(root, bookId)
  const meta: BookMetaFile = JSON.parse(await readFile(path.join(bookDir, 'book.json'), 'utf8'))
  const kind = meta.bookKind ?? 'fiction'
  const ids = new Set<string>(getAuditPasses(kind).map((p) => p.id))
  const writing = WRITING_REVIEW_PASSES.some((p) => p.id === pass)
  if (!ids.has(pass) && pass !== 'full' && pass !== 'writing_full' && !writing)
    throw Error('Incompatible audit pass')
  if (pass === 'collection' && scope !== 'collection') throw Error('Collection scope required')
  if (scope === 'collection' && !collectionId) throw Error('Missing collection')
  if (kind === 'fiction') for (const id of ['character', 'loose_thread', 'world_rule']) ids.add(id)
  return {
    kind,
    async verify(
      category: string | undefined,
      locations: { bookId?: string; chapterId: string; quote?: string }[] = [],
    ) {
      const valid =
        writing || pass === 'writing_full'
          ? WRITING_REVIEW_PASSES.some((p) => p.id === category)
          : category && ids.has(category)
      if (!valid) throw Error('Choose a criterion matching this audit')
      if (!locations.length) throw Error('Missing evidence')
      for (const loc of locations) {
        const id = loc.bookId || bookId
        if (
          id !== bookId &&
          (scope !== 'collection' || (await resolveBookLocation(root, id)).collectionId !== collectionId)
        )
          throw Error('Invalid volume')
        if (
          !loc.quote?.trim() ||
          !(await readChapter(root, id, loc.chapterId)).content.includes(loc.quote)
        )
          throw Error('Quote does not match chapter')
      }
    },
  }
}
