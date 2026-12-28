import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { recordBookSnapshot, withWriteLock } from '@ghost/engine'
import { z } from 'zod'
import { resolveBookLocation, sanitizeSegment, writeJson } from './book-service.ts'
import {
  sourceKey,
  type Research,
  type ResearchLibrary,
  type ResearchScope,
} from '../../src/lib/research.ts'
import { terms, relevance } from '../../src/lib/relevance.ts'

const scope = z.enum(['book', 'collection'])
const line = z.string().trim().min(1).max(500)
const source = z
  .object({
    title: line,
    author: line.optional(),
    year: z
      .string()
      .regex(/^\d{4}$/)
      .optional(),
    doi: z
      .string()
      .max(250)
      .regex(/^10\.\d{4,9}\/\S+$/i)
      .optional(),
    isbn: z
      .string()
      .max(24)
      .regex(/^[\d Xx-]+$/)
      .optional(),
    url: z
      .string()
      .max(2048)
      .url()
      .regex(/^https?:\/\//i)
      .optional(),
    location: line.optional(),
    evidence: z.string().trim().max(1200).optional(),
  })
  .strict()
export const researchInput = z
  .object({
    scope: scope.optional(),
    question: line,
    summary: z.string().trim().min(1).max(6000),
    chapterIds: z.array(line).max(40).optional(),
    gaps: z.array(line).max(12).optional(),
    sources: z.array(source).max(20).optional(),
    id: z.uuid().optional(),
    expectedRevision: z.string().max(40).optional(),
  })
  .strict()
const stored = researchInput.extend({
  id: z.uuid(),
  scope,
  bookId: line,
  origin: z.enum(['author', 'chat', 'agent', 'crossref']),
  archived: z.boolean(),
  updatedAt: z.string(),
  chapterIds: z.array(line),
  gaps: z.array(line),
  sources: z.array(source.extend({ checkedAt: z.string().optional(), accessedAt: z.string() })),
})
type Input = z.input<typeof researchInput>
const libraryPath = (dir: string) => path.join(dir, 'pesquisas.json')
async function load(dir: string, expected: ResearchScope): Promise<Research[]> {
  const file = libraryPath(dir)
  try {
    if (!(await fs.lstat(file)).isFile()) throw Error('Invalid research file')
    const records = z.array(stored).parse(JSON.parse(await fs.readFile(file, 'utf8')))
    if (records.some((item) => item.scope !== expected)) throw Error('Invalid research scope')
    return records
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw Error('Não foi possível ler pesquisas.json. O arquivo foi preservado.')
  }
}
async function location(root: string, bookId: string) {
  const loc = await resolveBookLocation(root, sanitizeSegment(bookId))
  await fs.access(path.join(loc.bookDir, 'book.json'))
  return loc
}
export async function researchLibrary(root: string, bookId: string): Promise<ResearchLibrary> {
  const loc = await location(root, bookId)
  const [local, shared] = await Promise.all([
    load(loc.bookDir, 'book'),
    loc.collectionDir ? load(loc.collectionDir, 'collection') : [],
  ])
  return {
    hasCollection: !!loc.collectionDir,
    items: [...local, ...shared].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  }
}
export const reviewResearch = z
  .object({
    action: z.enum(['check', 'archive']),
    id: z.uuid(),
    scope,
    expectedRevision: z.string(),
    index: z.number().int().nonnegative().optional(),
    value: z.boolean(),
  })
  .strict()
export async function writeResearch(
  root: string,
  bookId: string,
  command: { action: 'save'; input: Input; origin: Research['origin'] } | z.infer<typeof reviewResearch>,
) {
  const loc = await location(root, bookId)
  const target =
    command.action === 'save' ? researchInput.parse(command.input) : reviewResearch.parse(command)
  const area = target.scope ?? 'book'
  const dir = area === 'collection' ? loc.collectionDir : loc.bookDir
  if (!dir) throw Error('Este livro não pertence a uma coleção.')
  return withWriteLock('book:' + loc.gitRoot, async () => {
    const items = await load(dir, area)
    const prev = items.find((r) => r.id === target.id)
    if (target.id && (!prev || prev.updatedAt !== target.expectedRevision))
      throw Error('A pesquisa mudou. Atualize antes de continuar.')
    const now = new Date(Math.max(Date.now(), prev ? Date.parse(prev.updatedAt) + 1 : 0)).toISOString()
    let record: Research
    if ('question' in target && command.action === 'save') {
      const { question, summary, chapterIds = [], gaps = [], sources = [] } = target
      if (prev && (prev.bookId !== bookId || prev.archived))
        throw Error('Abra a pesquisa no volume original.')
      const meta = JSON.parse(await fs.readFile(path.join(loc.bookDir, 'book.json'), 'utf8'))
      if (chapterIds.some((id) => !meta.chapters.some((ch: { id: string }) => ch.id === id)))
        throw Error('Capítulo inválido.')
      const refs = sources.map(
        (s) =>
          prev?.sources.find(
            ({ checkedAt, accessedAt, ...old }) => JSON.stringify(old) === JSON.stringify(s),
          ) ?? { ...s, accessedAt: now },
      )
      const same = items.find(
        (r) =>
          !r.archived &&
          r.bookId === bookId &&
          r.question === question &&
          r.summary === summary &&
          JSON.stringify([
            r.chapterIds,
            r.gaps,
            r.sources.map(({ accessedAt, checkedAt, ...s }) => s),
          ]) === JSON.stringify([chapterIds, gaps, sources]),
      )
      if (same && !prev) return same
      record = {
        id: prev?.id ?? randomUUID(),
        bookId,
        scope: area,
        origin: command.origin,
        question,
        summary,
        chapterIds,
        gaps,
        sources: refs,
        updatedAt: now,
        archived: false,
      }
    } else if ('action' in target && prev) {
      record = { ...prev, updatedAt: now }
      if (target.action === 'archive') record.archived = target.value
      else {
        if (target.index === undefined || !record.sources[target.index]) throw Error('Fonte inválida.')
        record.sources[target.index].checkedAt = target.value ? now : undefined
      }
    } else throw Error('Pesquisa inválida.')
    await writeJson(libraryPath(dir), [record, ...items.filter((r) => r.id !== record.id)])
    await recordBookSnapshot(loc.gitRoot, 'Research · ' + command.action).catch(() => undefined)
    return record
  })
}

export function researchMatches(items: Research[], query: string, bookId: string, chapterId?: string) {
  const words = terms(query)
  return items
    .filter((r) => !r.archived)
    .map((item) => ({
      item,
      score:
        (chapterId && item.bookId === bookId && item.chapterIds.includes(chapterId) ? 3 : 0) +
        2 * relevance(words, item.question) +
        relevance(words, item.summary + ' ' + item.sources.map((s) => s.title).join(' ')),
    }))
    .filter((r) => r.score > 0 || (!query && !chapterId))
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item)
}
export function brief(r: Research) {
  return {
    id: r.id,
    scope: r.scope,
    question: r.question.slice(0, 160),
    summary: r.summary.slice(0, 260),
    revision: r.updatedAt,
    sources: new Set(r.sources.map(sourceKey)).size,
    checked: r.sources.filter((s) => s.checkedAt).length,
    gaps: r.gaps.length,
  }
}
