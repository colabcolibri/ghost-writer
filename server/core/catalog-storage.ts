import fs from 'node:fs/promises'
import path from 'node:path'
import { chapterRevision } from './chapter-revision.ts'

export type Entry = Record<string, unknown>
export type CatalogKind = 'fiction' | 'nonfiction'
export function entityFileNameForBookKind(kind?: CatalogKind) {
  return kind === 'nonfiction' ? 'concepts.json' : 'characters.json'
}
export function cleanEntry({ scope: _scope, catalogRevision: _revision, ...record }: Entry) {
  return record
}

export function catalogEntry(record: Entry, scope: 'collection' | 'book', bookId?: string): Entry {
  const clean = cleanEntry(record)
  const catalogRevision = chapterRevision(JSON.stringify(clean))
  if (
    scope === 'collection' &&
    bookId &&
    clean.introducedInBookId &&
    clean.introducedInBookId !== bookId
  )
    delete clean.introducedInChapterId
  return { ...clean, scope, catalogRevision }
}

async function readFile(file: string): Promise<Entry[] | undefined> {
  const info = await fs.lstat(file).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!info) return undefined
  if (!info.isFile()) throw Error('Arquivo de fichas inválido.')
  return validatedCatalog(JSON.parse(await fs.readFile(file, 'utf8')))
}

export function validatedCatalog(items: unknown): Entry[] {
  if (
    !Array.isArray(items) ||
    items.some((e) => !e || typeof e.id !== 'string' || !e.id.trim()) ||
    new Set(items.map((e) => e.id)).size !== items.length
  )
    throw Error('Há fichas inválidas ou IDs duplicados. O arquivo foi preservado.')
  return items
}
export async function readCatalogFile(dir: string, kind?: CatalogKind) {
  const rows = await readFile(path.join(dir, entityFileNameForBookKind(kind)))
  if (rows || kind !== 'nonfiction') return rows ?? []
  // Legacy nonfiction volumes used characters.json for concepts. Never overwrite that file.
  const legacy = await readFile(path.join(dir, 'characters.json'))
  return (
    legacy?.filter((r) => typeof r.entityKind === 'string' && r.entityKind !== 'character') ?? []
  )
}
