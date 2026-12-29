import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createBook, resolveBookLocation, saveChapter } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'
import { researchLibrary, writeResearch } from '../server/core/research.ts'
import { lookupReferences } from '../server/core/research-lookup.ts'
import { turnContext } from '../server/core/coauthor-harness.ts'
import { researchCommand } from '../server/research-handler.ts'
import { bibliography, sourcesOf } from '../src/lib/research.ts'
import { editorialReview } from '../server/core/editorial-review.ts'
import { researchEvent, researchIntent, researchRequest, chatResearchInput } from '../src/lib/research-chat.ts'

async function setup(t: import('node:test').TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-research-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Private' })
  return { root, id }
}
const input = {
  question: 'Navegação costeira',
  summary: 'Uma hipótese',
  sources: [{ title: 'Cartas', doi: '10.1234/abc', evidence: 'Passagem A', location: 'p. 10' }],
  gaps: ['Falta data'],
}
const save = { action: 'save' as const, origin: 'agent' as const, input }
test('research persists, reuses only relevant context and author controls verification', async (t) => {
  const { root, id } = await setup(t)
  const initial = await editorialReview(root, { bookId: id })
  const a = await writeResearch(root, id, save)
  assert.equal((await writeResearch(root, id, save)).id, a.id)
  const library = await researchLibrary(root, id)
  assert.equal(library.items.length, 1)
  assert.equal(bibliography(library.items), '')
  const report = await editorialReview(root, { bookId: id })
  assert.notEqual(initial.snapshot, report.snapshot)
  assert.equal(report.research?.pending, 1)
  assert.match(JSON.stringify(await turnContext(root, 'navegacao', { bookId: id })), /hipótese/)
  assert.doesNotMatch(
    JSON.stringify(await turnContext(root, 'chá de camomila', { bookId: id })),
    /hipótese/,
  )
  const check = {
    action: 'check',
    scope: 'book',
    index: 0,
    id: a.id,
    expectedRevision: a.updatedAt,
    value: true,
  }
  const checked = await researchCommand(root, id, check)
  await assert.rejects(researchCommand(root, id, check))
  assert.match(bibliography((await researchLibrary(root, id)).items), /10.1234\/abc/)
  const edit = await writeResearch(root, id, {
    ...save,
    input: { ...input, id: a.id, expectedRevision: checked.updatedAt, summary: 'Nova hipótese' },
  })
  assert.equal(edit.sources[0].checkedAt, checked.sources[0].checkedAt)
  const changed = await writeResearch(root, id, {
    ...save,
    input: {
      ...input,
      id: a.id,
      expectedRevision: edit.updatedAt,
      sources: [{ ...input.sources[0], evidence: 'Passagem B' }],
    },
  })
  assert.equal(changed.sources[0].checkedAt, undefined)
  await researchCommand(root, id, { ...check, action: 'archive', expectedRevision: changed.updatedAt })
  assert.equal(bibliography((await researchLibrary(root, id)).items), '')
  assert.doesNotMatch(JSON.stringify(await turnContext(root, 'navegacao', { bookId: id })), /hipótese/)
})
test('sharing is explicit, foreign book data and author-only flags are rejected', async (t) => {
  const { root, id } = await setup(t)
  const col = await createCollection(root, { title: 'Ocean' })
  const a = await addTomeToCollection(root, col.id, { title: 'One' })
  const b = await addTomeToCollection(root, col.id, { title: 'Two' })
  await saveChapter(root, a.bookId, 'cap-01', 'Texto')
  await writeResearch(root, a.bookId, save)
  const shared = { ...save, input: { ...input, scope: 'collection' as const, chapterIds: ['cap-01'] } }
  await writeResearch(root, a.bookId, shared)
  assert.equal((await researchLibrary(root, b.bookId)).items.length, 1)
  assert.equal((await researchLibrary(root, id)).items.length, 0)
  assert.equal(sourcesOf((await researchLibrary(root, a.bookId)).items).length, 1)
  await assert.rejects(writeResearch(root, id, shared))
  await assert.rejects(
    researchCommand(root, id, {
      ...save,
      origin: 'chat',
      input: { ...input, sources: [{ title: 'x', checkedAt: 'now' }] },
    }),
  )
  await assert.rejects(
    writeResearch(root, id, {
      ...save,
      input: { ...input, sources: [{ title: 'x', url: 'javascript:alert(1)' }] },
    }),
  )
})
test('malformed research is never silently overwritten', async (t) => {
  const { root, id } = await setup(t)
  const file = path.join((await resolveBookLocation(root, id)).bookDir, 'pesquisas.json')
  await writeFile(file, 'bad')
  await assert.rejects(writeResearch(root, id, save))
  assert.equal(await readFile(file, 'utf8'), 'bad')
})
test('Crossref sends just the query and stores deduplicated leads without claiming evidence', async (t) => {
  const { root, id } = await setup(t)
  const item = { DOI: '10.1234/abcd', title: ['Tides'], issued: { 'date-parts': [[2020]] } }
  const result = await lookupReferences(root, id, 'ocean tides', async (u) => {
    const url = new URL(String(u))
    assert.equal(url.host, 'api.crossref.org')
    assert.equal(url.searchParams.get('query.bibliographic'), 'ocean tides')
    assert.ok(!url.href.includes(id))
    return Response.json({ message: { items: [item, item, {}] } })
  })
  assert.equal(result.sources.length, 1)
  assert.equal(result.sources[0].year, '2020')
  assert.equal(bibliography([result]), '')
})
test('chat recognizes external tools, avoids counting manuscript reads, and respects opt-out', () => {
  const msg = { id: 'a', role: 'assistant' as const, content: '[source](https://example.org/a)' }
  assert.equal(researchEvent({ ...msg, tools: [{ id: 'a', name: 'gw_search_book' }] }), undefined)
  assert.equal(researchEvent({ ...msg, tools: [{ id: 'a', name: 'web_search' }] }), 'web')
  assert.equal(researchIntent('pesquise mas não salve'), 'private')
  assert.equal(chatResearchInput(msg, 'Q').sources[0].url, 'https://example.org/a')
})

test('chat fallback respects only the explicit destination from the research panel', () => {
  const msg = { id: 'm', role: 'assistant' as const, content: 'Mar' }
  for (const en of [true, false]) {
    const input = chatResearchInput(msg, researchRequest(en, 'collection', 'Farol'))
    assert.equal(input.scope, 'collection')
    assert.equal(input.question, 'Farol')
    assert.equal(chatResearchInput(msg, researchRequest(en, 'book', 'scope=collection')).scope, undefined)
  }
  assert.equal(chatResearchInput(msg, 'Pesquise scope=collection').scope, undefined)
})
