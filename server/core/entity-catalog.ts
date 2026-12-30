import fs from 'node:fs/promises'
import path from 'node:path'
import { recordBookSnapshot } from '@ghost/engine'
import { z } from 'zod'
import {
  normalizeCharacterRecord,
  readBookEntities,
  writeJson,
  type BookMetaFile,
} from './book-service.ts'
import {
  catalogEntry,
  cleanEntry,
  entityFileNameForBookKind,
  readCatalogFile,
  type Entry,
  type CatalogKind,
} from './catalog-storage.ts'
import { copyCatalogImages } from './catalog-images.ts'
import {
  libraryLocation,
  withLibraryWrite,
  type LibraryTarget,
  type LibraryLocation,
} from './library-location.ts'
import { resolveCollectionBookKind } from './collection-kind.ts'

const scope = z.enum(['book', 'collection'])
const id = z.string().trim().min(1).max(500)
const expectedRevision = z.string().min(1)
const card = z.looseObject({
  id,
  name: z.string().trim().min(1),
  entityKind: z.string().optional(),
  aliases: z.array(z.string()).optional(),
  referenceImages: z.array(z.string()).optional(),
  avatarImage: z.string().optional(),
  introducedInChapterId: z.string().optional(),
})
export const catalogCommand = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('save'),
    scope,
    entry: card,
    expectedRevision: expectedRevision.optional(),
  }),
  z.strictObject({ action: z.literal('share'), id, expectedRevision, collectionId: id }),
  z.strictObject({ action: z.literal('delete'), scope, id, expectedRevision }),
])
export class CatalogConflict extends Error {}
async function kindOf(loc: LibraryLocation): Promise<CatalogKind> {
  if (loc.bookDir) {
    const meta: BookMetaFile = JSON.parse(
      await fs.readFile(path.join(loc.bookDir, 'book.json'), 'utf8'),
    )
    return meta.bookKind ?? 'fiction'
  }
  const col = JSON.parse(await fs.readFile(path.join(loc.gitRoot, 'collection.json'), 'utf8'))
  return resolveCollectionBookKind(loc.gitRoot, col)
}
const visible = async (loc: LibraryLocation, kind: CatalogKind) =>
  loc.bookDir
    ? readBookEntities({ bookDir: loc.bookDir, collectionDir: loc.collectionDir }, kind)
    : (await readCatalogFile(loc.gitRoot, kind)).map((r) =>
        catalogEntry(normalizeCharacterRecord(r), 'collection'),
      )

export async function readCatalog(root: string, target: LibraryTarget) {
  const loc = await libraryLocation(root, target)
  return visible(loc, await kindOf(loc))
}
function conflict(): never {
  throw new CatalogConflict('A ficha já existe ou mudou. Atualize o catálogo antes de continuar.')
}
function validateKind(kind: CatalogKind, entry: Entry) {
  if (entry.entityKind && (entry.entityKind === 'character') !== (kind === 'fiction'))
    throw Error('Tipo de ficha incompatível com a coleção.')
}
type Edit =
  | z.infer<typeof catalogCommand>
  | { action: 'patch'; scope: 'collection'; entry: Entry; expectedRevision?: string }

export async function changeCatalog(root: string, target: LibraryTarget, op: Edit) {
  return withLibraryWrite(root, target, async (loc) => {
    const kind = await kindOf(loc)
    const file = entityFileNameForBookKind(kind)
    const sharing = op.action === 'share'
    const area = sharing ? 'book' : op.scope
    const dir = area === 'collection' ? loc.collectionDir : loc.bookDir
    if (!dir) throw Error('Escopo indisponível.')
    const key = 'entry' in op ? id.parse(op.entry.id) : op.id
    const rows = await readCatalogFile(dir, kind)
    const index = rows.findIndex((r) => r.id === key)
    const before = rows[index]
    const version = before
      ? catalogEntry(normalizeCharacterRecord(before), area).catalogRevision
      : undefined
    if (
      (op.action !== 'patch' || op.expectedRevision !== undefined) &&
      version !== op.expectedRevision
    )
      conflict()
    if ((sharing || op.action === 'delete') && !before) conflict()
    const save = (dest: string, entries: Entry[]) => writeJson(path.join(dest, file), entries)
    const rest = rows.filter((r) => r.id !== key)
    let rollback: (() => Promise<void>) | undefined
    try {
      if (sharing) {
        if (
          typeof target !== 'string' ||
          !loc.collectionDir ||
          path.basename(loc.collectionDir) !== op.collectionId
        )
          throw Error('Coleção de destino inválida.')
        const shared = await readCatalogFile(loc.collectionDir, kind)
        if (shared.some((r) => r.id === key))
          throw new CatalogConflict(
            'Já existe uma ficha com este ID na coleção. Nenhuma ficha foi substituída.',
          )
        const entry = cleanEntry(before)
        validateKind(kind, entry)
        if (entry.introducedInChapterId) entry.introducedInBookId = target
        rollback = await copyCatalogImages(dir, loc.collectionDir, [entry])
        await save(loc.collectionDir, [...shared, entry])
        try {
          await save(dir, rest)
        } catch (error) {
          await save(loc.collectionDir, shared)
          throw error
        }
      } else if (op.action === 'delete') {
        await save(dir, rest)
      } else {
        if (!before && loc.bookDir && loc.collectionDir) {
          const other = await readCatalogFile(
            area === 'book' ? loc.collectionDir : loc.bookDir,
            kind,
          )
          if (other.some((r) => r.id === key)) conflict()
        }
        const item = cleanEntry(
          normalizeCharacterRecord({
            ...(op.action === 'patch' ? before : {}),
            ...op.entry,
            id: key,
          }),
        )
        validateKind(kind, item)
        if (area === 'collection') {
          // A sibling editor cannot change or erase the original chapter binding.
          if (before?.introducedInBookId && before.introducedInBookId !== target) {
            item.introducedInBookId = before.introducedInBookId
            item.introducedInChapterId = before.introducedInChapterId
          } else if (item.introducedInChapterId && typeof target === 'string')
            item.introducedInBookId = target
          else if (!item.introducedInChapterId) delete item.introducedInBookId
          if (loc.bookDir)
            rollback = await copyCatalogImages(loc.bookDir, dir, [item], 'destination')
        }
        if (index < 0) rows.push(item)
        else rows[index] = item
        await save(dir, rows)
      }
    } catch (e) {
      await rollback?.()
      throw e
    }
    await recordBookSnapshot(loc.gitRoot, 'Catalog · ' + op.action + ' · ' + key).catch(
      () => undefined,
    )
    return {
      action: before ? ('updated' as const) : ('inserted' as const),
      count: rows.length,
      characters: await visible(loc, kind),
    }
  })
}
