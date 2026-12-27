import { snapshot, uuid, folder, json, copy, entry } from './archive-storage.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { withWriteLock } from '@ghost/engine'
import {
  reserveLibraryDirectory,
  resolveBookLocation,
  sanitizeSegment,
  withLibraryCreation,
  writeJson,
} from './book-service.ts'

export async function listRecovery(root: string) {
  const base = await folder(root)
  const results = []
  for (const id of await fs.readdir(base)) {
    if (!uuid.test(id)) continue
    try {
      results.push(await entry(base, id))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

async function archive(root: string, bookId: string, kind: 'backup' | 'trash') {
  const loc = await resolveBookLocation(root, sanitizeSegment(bookId))
  const src = loc.bookDir
  if ((await fs.realpath(src)) !== path.resolve(await fs.realpath(root), path.relative(root, src)))
    throw Error('Invalid book path')
  const meta = await json(path.join(src, 'book.json'))
  if (meta.id !== bookId || typeof meta.title !== 'string') throw Error('Invalid book')
  if (kind === 'backup') return snapshot(root, src, meta.title, kind)
  const dir = path.join(await folder(root), randomUUID())
  await fs.mkdir(dir)
  const data = path.join(dir, 'data')
  const info = { kind, title: meta.title, createdAt: new Date().toISOString() }
  const manifest = loc.collectionDir && path.join(loc.collectionDir, 'collection.json')
  const collection = manifest && (await json(manifest))
  if (manifest && !Array.isArray(collection?.tomes)) throw Error('Invalid collection')
  await writeJson(path.join(dir, 'info.json'), info)
  await fs.rename(src, data)
  if (manifest) {
    try {
      collection.tomes = collection.tomes
        .filter((item: { bookId: string }) => item.bookId !== bookId)
        .map((item: object, index: number) => ({ ...item, order: index + 1 }))
      collection.updatedAt = info.createdAt
      await writeJson(manifest, collection)
    } catch (error) {
      await fs.rename(data, src)
      throw error
    }
  }
}
export function archiveBook(root: string, bookId: string, kind: 'backup' | 'trash') {
  return withLibraryCreation(root, async () => {
    const { gitRoot } = await resolveBookLocation(root, sanitizeSegment(bookId))
    return withWriteLock('book:' + gitRoot, () => archive(root, bookId, kind))
  })
}
export function restoreCopy(root: string, id: string) {
  return withLibraryCreation(root, async () => {
    const base = await folder(root)
    const { title } = await entry(base, id)
    const src = path.join(base, id, 'data')
    const dest = await reserveLibraryDirectory(root, root, title + ' copy')
    const stage = path.join(base, '.stage-' + randomUUID())
    try {
      await copy(src, stage)
      const file = path.join(stage, 'book.json')
      const meta = await json(file)
      const now = new Date().toISOString()
      await writeJson(file, {
        ...meta,
        id: dest.id,
        title: title + ' · ' + new Date(now).toISOString().slice(0, 16).replace('T', ' '),
        createdAt: now,
        updatedAt: now,
      })
      await fs.rename(stage, dest.dir)
      return { id: dest.id }
    } catch (error) {
      await fs.rm(stage, { recursive: true, force: true })
      await fs.rmdir(dest.dir)
      throw error
    }
  })
}
