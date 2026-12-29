import { withWriteLock } from '@ghost/engine'
import fs from 'node:fs/promises'
import path from 'node:path'
import { resolveBookLocation, sanitizeSegment } from './book-service.ts'
import type { LibraryTarget } from '../../src/lib/library-target.ts'
export type { LibraryTarget }

export function resolveCollectionDir(booksRoot: string, collectionId: string): string {
  const safeId = sanitizeSegment(collectionId)
  const resolvedRoot = path.resolve(booksRoot)
  const resolvedCol = path.resolve(resolvedRoot, safeId)
  if (!resolvedCol.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Access outside books root is forbidden: ${collectionId}`)
  }
  return resolvedCol
}

export interface LibraryLocation {
  gitRoot: string
  bookDir?: string
  collectionDir?: string
}

export async function libraryLocation(
  root: string,
  target: LibraryTarget,
): Promise<LibraryLocation> {
  if (typeof target === 'string') {
    const loc = await resolveBookLocation(root, target)
    await fs.access(path.join(loc.bookDir, 'book.json'))
    return loc
  }
  const collectionDir = resolveCollectionDir(root, target.collectionId)
  if (
    !(await fs.lstat(collectionDir)).isDirectory() ||
    !(await fs.lstat(path.join(collectionDir, 'collection.json'))).isFile()
  )
    throw Error('Coleção inválida.')
  return { gitRoot: collectionDir, collectionDir }
}

// A volume can be detached while a save waits for the collection lock.
export async function withLibraryWrite<T>(
  root: string,
  owner: LibraryTarget,
  write: (loc: LibraryLocation) => Promise<T>,
) {
  const prior = await libraryLocation(root, owner)
  return withWriteLock('book:' + prior.gitRoot, async () => {
    const current = await libraryLocation(root, owner)
    if (current.bookDir !== prior.bookDir || current.collectionDir !== prior.collectionDir)
      throw Error('A coleção mudou. Atualize antes de continuar.')
    return write(current)
  })
}
