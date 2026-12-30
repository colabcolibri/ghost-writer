import fs from 'node:fs/promises'
import path from 'node:path'
import { editorialContext } from '../../src/lib/editorial-context.ts'
import { collectImagesRecursive, writeJson, type BookMetaFile } from './book-service.ts'
import { collectionContext } from './collection-context.ts'
import { copyCatalogImages } from './catalog-images.ts'
import { cleanEntry, entityFileNameForBookKind, readCatalogFile } from './catalog-storage.ts'
import { readThreadsFile } from './threads-service.ts'

// Always work in a private staging directory. A failed merge leaves both originals intact.
export async function materializeCatalog(
  collection: string,
  volume: string,
  bookId: string,
  dissolve = false,
) {
  const metaFile = path.join(volume, 'book.json')
  const meta: BookMetaFile = JSON.parse(await fs.readFile(metaFile, 'utf8'))
  const defaults = await collectionContext(collection)
  if (Object.keys(defaults).length)
    await writeJson(metaFile, {
      ...meta,
      agentContext: editorialContext(meta.agentContext, defaults),
    })
  const shared = await readCatalogFile(collection, meta.bookKind)
  const local = await readCatalogFile(volume, meta.bookKind)
  // A local card may point at an inherited file even if no card is shared.
  await copyCatalogImages(collection, volume, local, 'destination')
  // The collection folder will disappear on dissolution. Retain even unassigned images.
  const refs = path.join(collection, 'referencias', 'imagens')
  const files = dissolve ? await collectImagesRecursive(refs, refs, bookId, 'references') : []
  if (shared.length || files.length) {
    const ids = new Set(local.map((c) => c.id))
    const inherited = shared
      .filter((c) => !ids.has(c.id))
      .map((c) => {
        const item = cleanEntry(c)
        if (item.introducedInBookId && item.introducedInBookId !== bookId)
          delete item.introducedInChapterId
        delete item.introducedInBookId
        return item
      })
    if (dissolve && inherited.length !== shared.length)
      throw Error('Há fichas com o mesmo ID. Resolva o conflito antes de desfazer a coleção.')
    await copyCatalogImages(
      collection,
      volume,
      inherited,
      'source',
      files.map((f) => f.name),
    )
    await writeJson(path.join(volume, entityFileNameForBookKind(meta.bookKind)), [
      ...local.map(cleanEntry),
      ...inherited,
    ])
  }
  if (!dissolve) return
  const threads = await readThreadsFile(collection)
  const own = await readThreadsFile(volume)
  let changed = false
  for (const key of ['threads', 'canon', 'issues', 'audits'] as const) {
    const extra = threads[key] ?? []
    if (!extra.length) continue
    const entries = own[key] ?? []
    const ids = new Set(entries.map((r) => r.id))
    if (extra.some((r) => ids.has(r.id)))
      throw Error('Há registros de continuidade com o mesmo ID. A coleção foi preservada.')
    Object.assign(own, { [key]: [...entries, ...extra] })
    changed = true
  }
  if (changed) await writeJson(path.join(volume, 'threads.json'), own)
}

export async function separateVolume(
  collection: string,
  book: string,
  dest: string,
  bookId: string,
  commit: () => Promise<void>,
) {
  const stage = await fs.mkdtemp(path.join(path.dirname(collection), '.gw-detach-'))
  const next = path.join(stage, 'volume')
  const previous = path.join(stage, 'original')
  let keep = false
  try {
    await fs.cp(book, next, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true })
    await materializeCatalog(collection, next, bookId)
    await fs.rename(book, previous)
    keep = true
    try {
      await fs.rename(next, dest)
      try {
        await commit()
      } catch (error) {
        await fs.rename(dest, next)
        throw error
      }
    } catch (error) {
      await fs.rename(previous, book)
      keep = false
      throw error
    }
    keep = false
  } finally {
    if (!keep) await fs.rm(stage, { recursive: true, force: true })
  }
}
