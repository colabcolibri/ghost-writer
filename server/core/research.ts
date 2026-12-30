import { knowledgeAccess } from './knowledge-access.ts'
import { researchAccess, researchRevisions } from './research-access.ts'
import type { ResearchCatalog } from '../../src/lib/research.ts'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { recordBookSnapshot } from '@ghost/engine'
import { z } from 'zod'
import { writeJson } from './book-service.ts'
import {
  libraryLocation,
  withLibraryWrite,
  type LibraryLocation,
  type LibraryTarget,
} from './library-location.ts'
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
  bookId: line.optional(),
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
    if (
      records.some(
        (item) =>
          item.scope !== expected ||
          (!item.bookId && (expected === 'book' || item.chapterIds.length)),
      )
    )
      throw Error('Invalid research scope')
    return records
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw Error('Não foi possível ler pesquisas.json. O arquivo foi preservado.')
  }
}
// When the entire collection becomes its only volume, retain every source and
// check. Chapter IDs from previously detached volumes must not point into this book.
export async function restoreSharedResearch(
  collectionDir: string,
  bookDir: string,
  bookId: string,
) {
  const shared = await load(collectionDir, 'collection')
  if (!shared.length) return
  const local = await load(bookDir, 'book')
  const ids = new Set(local.map((r) => r.id))
  const restored = shared.map((r) => {
    if (ids.has(r.id))
      throw Error('Há pesquisas com o mesmo identificador. A coleção foi preservada.')
    ids.add(r.id)
    return {
      ...r,
      scope: 'book' as const,
      bookId,
      chapterIds: r.bookId === bookId ? r.chapterIds : [],
    }
  })
  await writeJson(libraryPath(bookDir), [...local, ...restored])
}

export async function researchInventory(
  loc: LibraryLocation,
  scope: ResearchScope,
  section: 'research' | 'sources',
) {
  const dir = scope === 'book' ? loc.bookDir : loc.collectionDir
  if (!dir) throw Error('Acervo indisponível.')
  return researchRevisions(await load(dir, scope), section)
}

async function researchGroups(root: string, target: LibraryTarget, volume?: string) {
  const loc = await libraryLocation(root, target)
  const groups = []
  for (const scope of ['book', 'collection'] as const) {
    const dir = scope === 'book' ? loc.bookDir : loc.collectionDir
    if (!dir) continue
    const [records, access] = await Promise.all([
      load(dir, scope),
      researchAccess(loc, scope, volume),
    ])
    groups.push({ records, access })
  }
  return { groups, hasCollection: !!loc.collectionDir }
}
const newest = (a: Research, b: Research) => b.updatedAt.localeCompare(a.updatedAt)
export async function researchLibrary(
  root: string,
  target: LibraryTarget,
  volume?: string,
): Promise<ResearchLibrary> {
  const { groups, hasCollection } = await researchGroups(root, target, volume)
  return {
    hasCollection,
    items: groups.flatMap(({ records, access }) => records.flatMap(access.project)).sort(newest),
  }
}

export async function researchCatalog(
  root: string,
  target: LibraryTarget,
  section: 'research' | 'sources',
  volume?: string,
): Promise<ResearchCatalog> {
  const { groups, hasCollection } = await researchGroups(root, target, volume)
  const catalogs = groups.map(({ records, access }) => access.catalog(records))
  return {
    hasCollection,
    trees: groups.map((g) => g.access[section].tree),
    items: catalogs.flatMap((c) => c.items).sort(newest),
    references: catalogs
      .flatMap((c) => c.references)
      .sort((a, b) =>
        (a.source.author || a.source.title).localeCompare(b.source.author || b.source.title),
      ),
  }
}

export class ResearchConflict extends Error {
  constructor() {
    super('A pesquisa mudou ou foi excluída. Atualize antes de continuar.')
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
const deleteResearch = reviewResearch
  .pick({ id: true, scope: true })
  .extend({ action: z.literal('delete'), expectedRevision: z.string().min(1) })
const researchEdit = z.union([reviewResearch, deleteResearch])
export const moveResearch = z
  .object({
    action: z.literal('move'),
    id: z.uuid(),
    expectedRevision: z.string().min(1),
  })
  .strict()

// Preserve stable research IDs used by the chat, citations and chapter context.
// The caller holds the same collection lock as edits and author reviews.
async function forgetRemoved(loc: LibraryLocation, previous: Research, remaining: Research[]) {
  const scope = previous.scope
  // Both sections persist in the same access file. Read the second after saving the first.
  if (!remaining.some((r) => r.id === previous.id))
    await (await knowledgeAccess(loc, scope, undefined, 'research')).forget(previous.id)
  const kept = researchRevisions(remaining, 'sources')
  const removed = [...researchRevisions([previous], 'sources').keys()].filter((id) => !kept.has(id))
  if (removed.length) {
    const access = await knowledgeAccess(loc, scope, undefined, 'sources')
    for (const id of removed) await access.forget(id)
  }
}

async function promoteResearch(
  loc: LibraryLocation,
  bookId: string,
  command: z.infer<typeof moveResearch>,
) {
  if (!loc.bookDir || !loc.collectionDir) throw Error('Este livro não pertence a uma coleção.')
  const local = await load(loc.bookDir, 'book')
  const shared = await load(loc.collectionDir, 'collection')
  const record = local.find((item) => item.id === command.id)
  if (!record || record.bookId !== bookId || record.updatedAt !== command.expectedRevision)
    throw new ResearchConflict()
  if (shared.some((item) => item.id === command.id))
    throw Error('Esta pesquisa já está na coleção.')
  const localAccess = await researchAccess(loc, 'book')
  localAccess.checkRecord(record)
  const sharedAccess = await researchAccess(loc, 'collection')
  sharedAccess.checkRecord(record)
  const moved: Research = { ...record, scope: 'collection', updatedAt: nextRevision(record) }
  await writeJson(libraryPath(loc.collectionDir), [moved, ...shared])
  try {
    await writeJson(
      libraryPath(loc.bookDir),
      local.filter((item) => item.id !== moved.id),
    )
  } catch (error) {
    await writeJson(libraryPath(loc.collectionDir), shared)
    throw error
  }
  await forgetRemoved(
    loc,
    record,
    local.filter((r) => r.id !== record.id),
  )
  return moved
}

function nextRevision(prev?: Research) {
  return new Date(Math.max(Date.now(), prev ? Date.parse(prev.updatedAt) + 1 : 0)).toISOString()
}

export async function writeResearch(
  root: string,
  owner: LibraryTarget,
  command:
    | { action: 'save'; input: Input; origin: Research['origin'] }
    | z.infer<typeof researchEdit>
    | z.infer<typeof moveResearch>,
) {
  const bookId = typeof owner === 'string' ? owner : undefined
  return withLibraryWrite(root, owner, async (loc) => {
    if (command.action === 'move') {
      if (!bookId) throw Error('Selecione o livro de origem.')
      const moved = await promoteResearch(loc, bookId, moveResearch.parse(command))
      await recordBookSnapshot(loc.gitRoot, 'Research · move').catch(() => undefined)
      return moved
    }
    const target =
      command.action === 'save' ? researchInput.parse(command.input) : researchEdit.parse(command)
    const area = target.scope ?? (bookId ? 'book' : 'collection')
    const dir = area === 'collection' ? loc.collectionDir : loc.bookDir
    if (!dir) throw Error('Este livro não pertence a uma coleção.')
    const items = await load(dir, area)
    const prev = items.find((r) => r.id === target.id)
    if (target.id && (!prev || prev.updatedAt !== target.expectedRevision))
      throw new ResearchConflict()
    const access = await researchAccess(loc, area)
    if (prev) {
      if ('action' in target && target.action === 'check') {
        access.research.check(prev.id)
        const source = prev.sources[target.index ?? -1]
        if (source && loc.bookDir && !access.visible(source))
          throw Error('Fonte desativada neste livro.')
      } else if ('action' in target && target.action === 'archive') access.research.check(prev.id)
      else access.checkRecord(prev)
    }
    if ('action' in target && target.action === 'delete') {
      if (!prev || (area === 'book' && prev.bookId !== bookId)) throw new ResearchConflict()
      const remaining = items.filter((item) => item.id !== prev.id)
      if (remaining.length !== items.length - 1) throw new ResearchConflict()
      await writeJson(libraryPath(dir), remaining)
      await forgetRemoved(loc, prev, remaining)
      await recordBookSnapshot(loc.gitRoot, 'Research · delete').catch(() => undefined)
      return prev
    }
    const now = nextRevision(prev)
    let record: Research
    if ('question' in target && command.action === 'save') {
      const { question, summary, chapterIds = [], gaps = [], sources = [] } = target
      if (prev && (prev.bookId !== bookId || prev.archived))
        throw Error('Abra a pesquisa no volume original.')
      if (chapterIds.length) {
        if (!loc.bookDir) throw Error('Vincule capítulos pelo livro de origem.')
        const meta = JSON.parse(await fs.readFile(path.join(loc.bookDir, 'book.json'), 'utf8'))
        if (chapterIds.some((id) => !meta.chapters.some((ch: { id: string }) => ch.id === id)))
          throw Error('Capítulo inválido.')
      }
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
      if (same && !prev) {
        access.checkRecord(same)
        return same
      }
      record = {
        id: prev?.id ?? randomUUID(),
        ...(bookId ? { bookId } : {}),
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
      access.checkRecord(record)
    } else if ('action' in target && prev) {
      record = { ...prev, updatedAt: now }
      if (target.action === 'archive') record.archived = target.value
      else {
        if (target.index === undefined || !record.sources[target.index])
          throw Error('Fonte inválida.')
        record.sources[target.index].checkedAt = target.value ? now : undefined
      }
    } else throw Error('Pesquisa inválida.')
    const updated = [record, ...items.filter((r) => r.id !== record.id)]
    await writeJson(libraryPath(dir), updated)
    if (prev && command.action === 'save') await forgetRemoved(loc, prev, updated)
    await recordBookSnapshot(loc.gitRoot, 'Research · ' + command.action).catch(() => undefined)
    if (loc.bookDir && 'action' in target)
      return (
        access.project(record)[0] ?? {
          ...record,
          summary: '',
          sources: [],
          gaps: [],
          chapterIds: [],
        }
      )
    return record
  })
}

export function researchMatches(
  items: Research[],
  query: string,
  bookId: string,
  chapterId?: string,
) {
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
