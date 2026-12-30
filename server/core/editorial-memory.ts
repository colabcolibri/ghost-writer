import { editorialContext } from '../../src/lib/editorial-context.ts'
import { collectionContext } from './collection-context.ts'
import { address, locateMemory, readPreferences } from './author-memory.ts'
import { z } from 'zod'
import { terms, relevance } from '../../src/lib/relevance.ts'
import { readThreadsFile } from './threads-service.ts'
import { chapterRevision } from './chapter-revision.ts'

import { select } from './editorial-events.ts'
import { readNarrative } from './narrative.ts'
import { compile } from '../../narrative/index.ts'
export const memoryQuery = address.extend({
  passageId: z.string().min(1).optional(),
  query: z.string().max(512).default(''),
})
type Query = z.output<typeof memoryQuery>
export async function editorialMemory(root: string, params: Query) {
  const input = memoryQuery.parse(params)
  const location = await locateMemory(root, input)
  const { bookDir, collectionDir, collectionId, meta, chapter, part } = location
  let refs: string[] = []
  if (input.passageId) {
    if (input.chapterId) throw Error('Choose a chapter or a passage')
    const story = compile((await readNarrative(bookDir)).source)
    if (!story.scenes.some((s) => s.id === input.passageId)) throw Error('Unknown passage')
    refs = story.expectations.flatMap((e) => (e.at === input.passageId && e.ref ? [e.ref] : []))
  }
  const preferences = (await readPreferences(root, location))
    .filter((x) => x.text)
    .map(({ scope, text }) => ({
      scope,
      text: relevantLines(text, input.query, 280),
    }))
  const context = editorialContext(meta.agentContext, await collectionContext(collectionDir))
  const scopes = [select(await readThreadsFile(bookDir), { ...input, refs }, 'book')]
  if (collectionDir)
    scopes.push(select(await readThreadsFile(collectionDir), { ...input, refs }, 'collection'))
  const memory = {
    bookId: meta.id,
    passageId: input.passageId,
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
