import { withBookStructure } from '../../src/lib/book-structure.ts'
import { editorialContext } from '../../src/lib/editorial-context.ts'
import { collectionContext } from './collection-context.ts'
import {researchLibrary} from './research.ts'
import { normalizeProfiles, engineVersion } from '../../src/lib/evaluation/index.ts'
import { overlapIndex, paragraphKeys } from './paragraph-overlap.ts'
import { reviewRanges } from './review-ranges.ts'
import type { ReviewReport, ReviewRow } from '../../src/types/review.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import {
  readBookEntities,
  resolveBookLocation,
  sanitizeSegment,
  countWords,
  type BookMetaFile,
} from './book-service.ts'
import type { CollectionFile } from './collection-service.ts'
import { readThreadsFile, type ThreadsFile } from './threads-service.ts'
import { chapterRevision } from './chapter-revision.ts'

export const reviewQuery = z.object({
  bookId: z.string().min(1),
  scope: z.enum(['book', 'collection']).default('book'),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(20).default(10),
  compare: z
    .array(z.string().min(1))
    .length(2)
    .optional()
    .describe('IDs de dois capítulos no livro ou dois livros na coleção, na ordem desejada.'),
})
type Query = z.input<typeof reviewQuery>
type Unit = ReviewRow & {
  keys?: string[]
  first?: string
  last?: string
  opening?: string
  ending?: string
  revision?: string
}
function clip(text: string, n = 120) {
  return text.length > n ? text.slice(0, n) + '…' : text
}
const severityRank = { inconsistency: 0, warning: 1, suggestion: 2 }
function signals(data: ThreadsFile, sourceRevision: string) {
  const current = (data.audits || []).filter((a) => a.engineVersion === engineVersion)
  const last = [...current].sort((a, b) => b.ranAt.localeCompare(a.ranAt))[0]
  const recent = <T extends { updatedAt: string }>(items: T[], label: (item: T) => string) =>
    items
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 3)
      .map((item) => clip(label(item), 100))
  return {
    priorities: data.issues
      .filter((issue) => issue.status === 'open')
      .sort(
        (a, b) =>
          severityRank[a.severity] - severityRank[b.severity] ||
          (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      )
      .slice(0, 3)
      .map(({ id, title, suggestion, description, locations }) => ({
        id,
        title: clip(title, 100),
        detail: clip(suggestion || description || '', 180),
        chapterId: locations?.[0]?.chapterId,
        bookId: locations?.[0]?.bookId,
      })),
    sourceRevision,
    outdated: Boolean(last?.sourceRevision && last.sourceRevision !== sourceRevision),
    legacyRuns: (data.audits || []).length - current.length,
    memory: {
      intentional: recent(
        data.issues.filter((i) => i.status === 'intentional'),
        (i) => i.title,
      ),
      canon: recent(
        data.canon.filter((c) => c.status === 'established'),
        (c) => c.statement,
      ),
      open: recent(
        data.issues.filter((i) => i.status === 'open'),
        (i) => i.title,
      ),
    },
    alerts: data.issues.filter((i) => i.status === 'open').length,
    openThreads: data.threads.filter((t) => !['abandoned', 'resolved'].includes(t.status)).length,
    canon: data.canon.filter((c) => c.status !== 'superseded').length,
    latest: last
      ? { passId: last.passId, ranAt: last.ranAt, summary: clip(last.summary || '', 300) }
      : null,
  }
}
function totals(rows: Unit[]) {
  return rows.reduce(
    (a, r) => ({
      words: a.words + r.words,
      total: a.total + r.total,
      empty: a.empty + r.empty,
      missing: a.missing + r.missing,
      ready: a.ready + r.ready,
    }),
    { words: 0, total: 0, ready: 0, empty: 0, missing: 0 },
  )
}
// Bounded derived data only. Revisions for writes are always recomputed from disk.
type Summary = { keys: string[]; words: number; opening: string; ending: string; revision: string }
const cache = new Map<string, { stamp: string; summary: Summary }>()
async function summarize(file: string, root: string) {
  const real = await fs.realpath(file)
  if (!real.startsWith(root + path.sep)) throw Error('Invalid chapter location')
  const stat = await fs.stat(real, { bigint: true })
  const stamp = [stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join('/')
  const cached = cache.get(real)
  if (cached?.stamp === stamp) return cached.summary
  const text = await fs.readFile(real, 'utf8')
  const excerpt = text.trim()
  const summary = {
    keys: paragraphKeys(text),
    words: countWords(text),
    opening: excerpt.slice(0, 320),
    ending: excerpt.slice(-320),
    revision: chapterRevision(text),
  }
  if (cache.size >= 512) cache.delete(cache.keys().next().value!)
  cache.set(real, { stamp, summary })
  return summary
}
async function inspect(dir: string, id: string, collectionDir?: string) {
  const meta: BookMetaFile = withBookStructure(JSON.parse(await fs.readFile(path.join(dir, 'book.json'), 'utf8')))
  if (meta.id !== id) throw Error('Invalid volume')
  const notes = await readThreadsFile(dir)
  const counts = new Map<string, number>()
  for (const issue of notes.issues) {
    if (issue.status !== 'open') continue
    for (const key of new Set(
      issue.locations.filter((l) => !l.bookId || l.bookId === id).map((l) => l.chapterId),
    ))
      counts.set(key, (counts.get(key) || 0) + 1)
  }
  const chapters: Unit[] = []
  const overlap = overlapIndex()
  const root = await fs.realpath(dir)
  for (const ch of meta.chapters
    .filter((c) => !c.kind || c.kind === 'chapter')
    .sort((a, b) => a.order - b.order)) {
    const file = path.resolve(dir, ch.file)
    if (!file.startsWith(path.resolve(dir, 'chapters') + path.sep)) throw Error('Invalid chapter path')
    let missing = 0,
      summary: Summary | undefined
    try {
      summary = await summarize(file, root)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      missing = 1
    }
    const words = summary?.words ?? 0
    chapters.push({
      id: ch.id,
      title: clip(ch.title),
      words,
      ready: Number(ch.status === 'pronto' && words > 0),
      total: 1,
      missing,
      empty: Number(!missing && !words),
      alerts: counts.get(ch.id) || 0,
      first: ch.id,
      last: ch.id,
      ...summary,
      repeatedParagraphs: overlap(ch.id, summary ? [summary] : []),
    })
  }
  const revision = chapterRevision(
    JSON.stringify([
      meta.bookKind,
      meta.editorialProfiles,
      meta.nonfictionTaxonomy,
      await readBookEntities({ bookDir: dir, collectionDir }, meta.bookKind),
      editorialContext(meta.agentContext,await collectionContext(collectionDir)),
      chapters.map((c) => [c.id, c.revision, c.title, c.ready]),
    ]),
  )
  const data = signals(notes, revision)
  const start = chapters[0],
    end = chapters.at(-1)
  const volume: Unit = {
    id,
    title: clip(meta.title),
    revision,
    ...totals(chapters),
    alerts: data.alerts,
    first: start?.id,
    last: end?.id,
    opening: start?.opening,
    ending: end?.ending,
  }
  return {
    chapters,
    volume,
    data,
    bookKind: meta.bookKind ?? 'fiction',
    editorialProfiles: meta.bookKind === 'nonfiction' ? normalizeProfiles(meta.editorialProfiles) : [],
  }
}
function page(rows: Unit[], q: z.output<typeof reviewQuery>) {
  const { compare, offset, limit } = q
  if (compare && compare[0] === compare[1]) throw Error('Choose two different items')
  const selection = compare?.map((id, index) => {
    const row = rows.find((item) => item.id === id)
    if (!row) throw Error('Item outside review scope')
    return {
      id,
      title: row.title,
      words: row.words,
      alerts: row.alerts,
      chapterId: index ? row.first : row.last,
      text: index ? row.opening : row.ending,
    }
  })
  return {
    count: rows.length,
    ranges: offset === 0 && !compare ? reviewRanges(rows) : undefined,
    ...totals(rows),
    nextOffset: offset + limit < rows.length ? offset + limit : null,
    rows: rows
      .slice(offset, offset + limit)
      .map(({ keys, opening, ending, first, last, ...item }) => item),
    selection,
  }
}
async function buildReport(root: string, input: Query): Promise<Omit<ReviewReport, 'snapshot'>> {
  const q = reviewQuery.parse(input)
  const loc = await resolveBookLocation(root, sanitizeSegment(q.bookId))
  if (q.scope === 'book') {
    const { chapters, data, volume, bookKind, editorialProfiles } = await inspect(
      loc.bookDir,
      q.bookId,
      loc.collectionDir,
    )
    return {
      scope: q.scope,
      bookKind,
      editorialProfiles,
      title: volume.title,
      collectionId: loc.collectionId || null,
      ...data,
      ...page(chapters, q),
    }
  }
  if (!loc.collectionDir) throw Error('No collection for this book')
  const dir = loc.collectionDir
  const collection: CollectionFile = JSON.parse(
    await fs.readFile(path.join(dir, 'collection.json'), 'utf8'),
  )
  if (collection.id !== loc.collectionId || !collection.tomes.some((t) => t.bookId === q.bookId))
    throw Error('Invalid collection')
  let bookKind: 'fiction' | 'nonfiction' = 'fiction'
  const rows: Unit[] = []
  const overlap = overlapIndex()
  const base = await fs.realpath(dir)
  for (const tome of [...collection.tomes].sort((a, b) => a.order - b.order)) {
    const id = sanitizeSegment(tome.bookId)
    const child = path.join(dir, 'tomes', id)
    if ((await fs.realpath(child)) !== path.join(base, 'tomes', id) || rows.some((row) => row.id === id))
      throw Error('Invalid tome')
    const { volume, chapters, bookKind: kind } = await inspect(child, id, dir)
    if (id === q.bookId) bookKind = kind
    rows.push({ ...volume, repeatedParagraphs: overlap(id, chapters) })
  }
  const shared = signals(
    await readThreadsFile(dir),
    chapterRevision(JSON.stringify(rows.map((r) => [r.id, r.revision]))),
  )
  return {
    scope: q.scope,
    bookKind,
    editorialProfiles: [],
    title: clip(collection.title),
    collectionId: collection.id,
    ...shared,
    ...page(rows, q),
  }
}
export async function editorialReview(root: string, input: Query): Promise<ReviewReport> {
  const report = await buildReport(root, input)
  const library=await researchLibrary(root,input.bookId).catch(()=>null)
  const records=library?.items.filter(r=>!r.archived && (report.scope==='book'||r.scope==='collection'))??[]
  if(records.length)report.research={
    records:records.length,
    pending:records.reduce((n,r)=>n+r.sources.filter(s=>!s.checkedAt).length,0),
    gaps:records.reduce((n,r)=>n+r.gaps.length,0),
    revision:chapterRevision(JSON.stringify(records.map(r=>[r.id,r.updatedAt])))
  }
  return { ...report, snapshot: chapterRevision(JSON.stringify(report)) }
}
export type EditorialReview = Awaited<ReturnType<typeof editorialReview>>
