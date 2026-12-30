import { versionChapter } from './chapter-write.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { withWriteLock } from '@ghost/engine'
import {
  readChapter,
  replaceInChapter,
  resolveBookLocation,
  sanitizeSegment,
  writeJson,
} from './book-service.ts'
import { chapterRevision } from './chapter-revision.ts'

export const proposal = z.object({
  bookId: z.string().min(1),
  chapterId: z.string().min(1),
  expectedRevision: z.string().length(64),
  search: z.string().min(1).max(8000),
  replace: z.string().max(8000),
  reason: z.string().trim().min(1).max(600),
})
type Proposal = z.infer<typeof proposal>
const record = proposal.extend({ id: z.uuid(), createdAt: z.string(), title: z.string() })

async function store(root: string, bookId: string) {
  const { bookDir, gitRoot } = await resolveBookLocation(root, sanitizeSegment(bookId))
  const meta = JSON.parse(await fs.readFile(path.join(bookDir, 'book.json'), 'utf8'))
  const base = path.join(root, '.gw-proposals')
  await fs.mkdir(base, { recursive: true, mode: 0o700 })
  if (!(await fs.lstat(base)).isDirectory()) throw Error('Invalid proposal folder')
  const dir = path.join(base, chapterRevision(JSON.stringify([bookId, meta.createdAt])))
  await fs.mkdir(dir, { recursive: true, mode: 0o700 })
  if (!(await fs.lstat(dir)).isDirectory()) throw Error('Invalid proposal path')
  return { dir, gitRoot, bookDir }
}
async function check(root: string, item: Proposal) {
  const { content, chapter } = await readChapter(root, item.bookId, item.chapterId)
  if (chapterRevision(content) !== item.expectedRevision)
    throw Error('O capítulo mudou. Peça uma nova sugestão.')
  if (
    item.search === item.replace ||
    content.indexOf(item.search) < 0 ||
    content.indexOf(item.search) !== content.lastIndexOf(item.search)
  )
    throw Error('Indique um trecho único e uma alteração diferente do original.')
  return chapter.title
}
export async function propose(root: string, input: Proposal) {
  const item = proposal.parse(input)
  const { dir, gitRoot } = await store(root, item.bookId)
  return withWriteLock('book:' + gitRoot, async () => {
    const title = await check(root, item)
    const previous = (await pending(root, item.bookId)).find(
      (p) =>
        p.chapterId === item.chapterId &&
        p.expectedRevision === item.expectedRevision &&
        p.search === item.search &&
        p.replace === item.replace,
    )
    if (previous) return { id: previous.id, status: 'pending' }
    const id = randomUUID()
    await writeJson(path.join(dir, id + '.json'), {
      ...item,
      id,
      title,
      createdAt: new Date().toISOString(),
    })
    return { id, status: 'pending' }
  })
}
async function load(dir: string, bookId: string, id: string) {
  const file = path.join(dir, z.uuid().parse(id) + '.json')
  if (!(await fs.lstat(file)).isFile()) throw Error('Invalid proposal')
  const item = record.parse(JSON.parse(await fs.readFile(file, 'utf8')))
  if (item.bookId !== bookId || item.id !== id) throw Error('Invalid proposal')
  return { item, file }
}
export async function pending(root: string, bookId: string) {
  const { dir } = await store(root, bookId)
  const items = []
  for (const name of await fs.readdir(dir)) {
    if (name.endsWith('.json')) items.push((await load(dir, bookId, name.slice(0, -5))).item)
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function decide(root: string, bookId: string, input: unknown) {
  const { id, action, version } = z
    .object({ id: z.uuid(), action: z.enum(['accept', 'reject']), version: z.string() })
    .parse(input)
  const { dir, gitRoot, bookDir } = await store(root, bookId)
  return withWriteLock('book:' + gitRoot, async () => {
    const { item, file } = await load(dir, bookId, id)
    if (chapterRevision(JSON.stringify(item)) !== version) throw Error('A sugestão mudou.')
    let receipt = {}
    if (action === 'accept') {
      await check(root, item)
      receipt = (
        await versionChapter(
          { gitRoot, bookDir },
          item.chapterId,
          '[Revisão] ' + item.chapterId,
          () => replaceInChapter(root, bookId, item.chapterId, item.search, item.replace),
        )
      ).receipt
    }
    await fs.rename(file, file + '.' + action)
    return { action, ...receipt }
  })
}
export async function listProposals(root: string, bookId: string) {
  const revisions = new Map<string, string>()
  const items = await pending(root, bookId)
  for (const id of new Set(items.map((item) => item.chapterId))) {
    try {
      revisions.set(id, chapterRevision((await readChapter(root, bookId, id)).content))
    } catch {
      /* Missing chapters may still have proposals to discard. */
    }
  }
  return items.map((item) => ({
    ...item,
    stale: revisions.get(item.chapterId) !== item.expectedRevision,
    version: chapterRevision(JSON.stringify(item)),
  }))
}
