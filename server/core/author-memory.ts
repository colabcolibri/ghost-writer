import { withBookStructure } from '../../src/lib/book-structure.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { withWriteLock } from '@ghost/engine'
import { z } from 'zod'
import { chapterRevision } from './chapter-revision.ts'
import { resolveBookLocation, sanitizeSegment, type BookMetaFile } from './book-service.ts'

export const address = z.object({ bookId: z.string().min(1), chapterId: z.string().min(1).optional() })
type Address = z.infer<typeof address>
const update = address
  .extend({
    scope: z.enum(['library', 'collection', 'book', 'part', 'chapter']),
    text: z.string().trim().max(1200),
    version: z.string().length(64),
  })
  .strict()
export async function locateMemory(root: string, input: Address) {
  const { bookDir, collectionId, collectionDir } = await resolveBookLocation(
    root,
    sanitizeSegment(input.bookId),
  )
  const meta: BookMetaFile = withBookStructure(JSON.parse(await fs.readFile(path.join(bookDir, 'book.json'), 'utf8')))
  if (meta.id !== input.bookId) throw Error('Invalid volume')
  const chapter = meta.chapters.find((c) => c.id === input.chapterId)
  if (input.chapterId && !chapter) throw Error('Unknown chapter')
  const part = meta.parts?.find((p) => p.id === chapter?.partId)
  const collection = collectionDir
    ? JSON.parse(await fs.readFile(path.join(collectionDir, 'collection.json'), 'utf8'))
    : undefined
  const book = [meta.id, meta.createdAt]
  const scopes = [
    { scope: 'library', id: [] },
    ...(collectionId ? [{ scope: 'collection', id: [collectionId, collection.createdAt] }] : []),
    { scope: 'book', id: book },
    ...(part ? [{ scope: 'part', id: [...book, part.id] }] : []),
    ...(chapter ? [{ scope: 'chapter', id: [...book, chapter.id] }] : []),
  ]
  return { meta, bookDir, collectionDir, collectionId, chapter, part, scopes }
}
type Location = Awaited<ReturnType<typeof locateMemory>>
const folder = (root: string) => path.join(root, '.coauthor')
async function load(root: string, loc: Location) {
  const dir = folder(root)
  const stat = await fs.lstat(dir).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (stat && !stat.isDirectory()) throw Error('Invalid memory directory')
  return Promise.all(
    loc.scopes.map(async ({ scope, id }) => {
      const key = chapterRevision(JSON.stringify([scope, ...id]))
      const file = path.join(dir, key + '.txt')
      let text = ''
      try {
        if (!(await fs.lstat(file)).isFile()) throw Error('Invalid memory file')
        text = await fs.readFile(file, 'utf8')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      }
      return { scope, text, version: chapterRevision(key + text), file }
    }),
  )
}
export async function readPreferences(root: string, loc: Location) {
  return (await load(root, loc)).map(({ scope, text, version }) => ({ scope, text, version }))
}
export async function savePreference(root: string, body: unknown) {
  const input = update.parse(body)
  return withWriteLock('coauthor:' + root, async () => {
    const loc = await locateMemory(root, input)
    const target = (await load(root, loc)).find((row) => row.scope === input.scope)
    if (!target || target.version !== input.version)
      throw Error('Memory changed. Reopen before editing.')
    await fs.mkdir(folder(root), { recursive: true, mode: 0o700 })
    const tmp = target.file + '.' + randomUUID()
    await fs.writeFile(tmp, input.text, { flag: 'wx', mode: 0o600 })
    await fs.rename(tmp, target.file)
    return readPreferences(root, loc)
  })
}
