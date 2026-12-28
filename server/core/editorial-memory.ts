import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { terms, relevance } from '../../src/lib/relevance.ts'
import { resolveBookLocation, sanitizeSegment, type BookMetaFile } from './book-service.ts'
import { readThreadsFile, type ThreadsFile } from './threads-service.ts'
import { chapterRevision } from './chapter-revision.ts'

export const memoryQuery = z.object({
  bookId: z.string().min(1),
  chapterId: z.string().min(1).optional(),
  query: z.string().max(512).default(''),
})
type Query = z.output<typeof memoryQuery>
function select(data: ThreadsFile, input: Query, scope: 'book' | 'collection') {
  const words = terms(input.query)
  const related = (loc: { bookId?: string; chapterId?: string }) =>
    input.chapterId &&
    input.chapterId === loc.chapterId &&
    (scope === 'book' ? !loc.bookId || input.bookId === loc.bookId : input.bookId === loc.bookId)
  const candidates: { kind: string; id: string; text: string; score: number; updated: string }[] = []
  function add(kind: string, id: string, text: string, updated: string, linked: boolean) {
    const score = relevance(words, text.slice(0, 2000))
    if (words.size && !linked && !score && kind !== 'intentional') return
    candidates.push({
      kind,
      id,
      text: text.slice(0, 200),
      updated,
      score: score + (linked ? 10 : 0) + (kind === 'intentional' ? 3 : 0),
    })
  }
  for (const i of data.issues)
    if (i.status !== 'resolved')
      add(i.status, i.id, i.title + ' · ' + i.description, i.updatedAt, i.locations.some(related))
  for (const c of data.canon)
    if (c.status === 'established')
      add(
        'canon',
        c.id,
        c.statement,
        c.updatedAt,
        !!related({ bookId: c.sourceBookId, chapterId: c.sourceChapterId }),
      )
  for (const th of data.threads)
    if (!['abandoned', 'resolved'].includes(th.status)) {
      const beat = th.beats.find(related)
      add(
        'thread',
        th.id,
        th.title + ' · ' + (beat?.summary ?? th.description ?? ''),
        th.updatedAt,
        !!beat,
      )
    }
  candidates.sort((a, b) => b.score - a.score || (b.updated ?? '').localeCompare(a.updated ?? ''))
  return {
    scope,
    matches: candidates.length,
    items: candidates.slice(0, 5).map(({ kind, id, text }) => ({ kind, id, text })),
  }
}
export async function editorialMemory(root: string, params: Query) {
  const input = memoryQuery.parse(params)
  const { bookDir, collectionId, collectionDir } = await resolveBookLocation(
    root,
    sanitizeSegment(input.bookId),
  )
  const meta: BookMetaFile = JSON.parse(await fs.readFile(path.join(bookDir, 'book.json'), 'utf8'))
  if (meta.id !== input.bookId) throw Error('Invalid volume')
  const chapter = meta.chapters.find((c) => c.id === input.chapterId)
  if (input.chapterId && !chapter) throw Error('Unknown chapter')
  const context = meta.agentContext
  const scopes = [select(await readThreadsFile(bookDir), input, 'book')]
  if (collectionDir) scopes.push(select(await readThreadsFile(collectionDir), input, 'collection'))
  const memory = {
    bookId: meta.id,
    collectionId,
    chapter: chapter && {
      id: chapter.id,
      title: chapter.title.slice(0, 120),
      references: chapter.knowledgeRefs?.slice(0, 8),
    },
    author: {
      voice: context?.writingVoice?.slice(0, 250),
      guidelines: context?.editorialGuidelines?.slice(0, 300),
      rules: context?.worldRules?.slice(0, 200),
      audience: context?.genreAndAudience?.slice(0, 160),
    },
    scopes,
  }
  const text = JSON.stringify(memory)
  if (text.length > 6000) throw Error('Use a more specific query')
  return { ...memory, revision: chapterRevision(text) }
}
