import { address, locateMemory, readPreferences } from './author-memory.ts'
import { z } from 'zod'
import { terms, relevance } from '../../src/lib/relevance.ts'
import { readThreadsFile, type ThreadsFile } from './threads-service.ts'
import { chapterRevision } from './chapter-revision.ts'

export const memoryQuery = address.extend({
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
  const location = await locateMemory(root, input)
  const { bookDir, collectionDir, collectionId, meta, chapter, part } = location
  const preferences = (await readPreferences(root, location))
    .filter((x) => x.text)
    .map(({ scope, text }) => ({
      scope,
      text: relevantLines(text, input.query, 280),
    }))
  const context = meta.agentContext
  const scopes = [select(await readThreadsFile(bookDir), input, 'book')]
  if (collectionDir) scopes.push(select(await readThreadsFile(collectionDir), input, 'collection'))
  const memory = {
    bookId: meta.id,
    collectionId,
    preferences,
    part: part && { id: part.id, title: part.title.slice(0, 100) },
    chapter: chapter && {
      id: chapter.id,
      title: chapter.title.slice(0, 120),
      references: chapter.knowledgeRefs?.slice(0, 8),
    },
    author: {
      visual: context?.imageStyleGuide?.slice(0, 180),
      voice: context?.writingVoice?.slice(0, 250),
      guidelines: context?.editorialGuidelines?.slice(0, 300),
      rules: context?.worldRules?.slice(0, 200),
      audience: context?.genreAndAudience?.slice(0, 160),
    },
    scopes,
  }
  // Keep the most relevant matches even when all five levels have preferences.
  while (JSON.stringify(memory).length > 6000) {
    const longest = scopes.reduce((a, b) => (a.items.length >= b.items.length ? a : b))
    if (!longest.items.pop()) break
  }
  const text = JSON.stringify(memory)
  if (text.length > 6000) throw Error('Use a more specific query')
  return { ...memory, revision: chapterRevision(text) }
}

function relevantLines(text: string, query: string, max: number) {
  const words = terms(query)
  return text
    .split(/\n+/)
    .map((line) => ({ line, score: relevance(words, line) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.line)
    .join('\n')
    .slice(0, max)
}
