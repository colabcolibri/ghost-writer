import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, readFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createBook, saveChapter, readCharacters, resolveBookLocation, saveCharacters } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'
import { editorialReview } from '../server/core/editorial-review.ts'
import {
  editorialState,
  saveEditorialState,
  recordAuditRun,
  upsertCoherenceIssue,
} from '../server/core/threads-service.ts'
import {
  buildComparisonPrompt,
  buildWritingReviewPrompt,
  buildFullAuditPrompt,
  buildSpecificAuditPrompt,
} from '../src/lib/audit-prompts.ts'

async function library(t: import('node:test').TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-review-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}
test('review compares the body in manuscript order, clips excerpts and refreshes after edits', async (t) => {
  const root = await library(t)
  const { id: bookId } = await createBook(root, { title: 'Narrativa' })
  await saveChapter(root, bookId, 'cap-01', 'Opening ' + 'long '.repeat(4000) + 'closed', {
    status: 'pronto',
  })
  await saveChapter(root, bookId, 'cap-02', 'Later', { title: 'B' })
  await saveChapter(root, bookId, 'cover', 'Excluded', { kind: 'cover', title: 'Cover' })
  const params = { bookId, compare: ['cap-01', 'cap-02'], limit: 1 }
  const first = await editorialReview(root, params)
  assert.equal(first.count, 2)
  assert.equal(first.ready, 1)
  assert.equal(first.nextOffset, 1)
  assert.equal(first.rows[0].id, 'cap-01')
  assert.ok(first.selection?.[0].text?.endsWith('closed'))
  assert.equal(first.selection?.[0].text?.length, 320)
  assert.ok(JSON.stringify(first).length < 1800)
  await saveChapter(root, bookId, 'cap-02', 'new')
  const second = await editorialReview(root, { ...params, offset: 1 })
  assert.equal(second.selection?.[1].text, 'new')
  assert.equal(second.nextOffset, null)
  await assert.rejects(editorialReview(root, { bookId, scope: 'collection' }))
  await assert.rejects(editorialReview(root, { bookId, compare: ['cap-01', 'cover'] }))
  await unlink(path.join(root, bookId, 'chapters/cap-02.md'))
  assert.equal((await editorialReview(root, { bookId })).missing, 1)
})
test('collection review separates shared issues from local ones even with repeated chapter IDs', async (t) => {
  const root = await library(t)
  const { id } = await createCollection(root, { title: 'Series' })
  const { bookId } = await addTomeToCollection(root, id, { title: 'Volume 1' })
  const second = await addTomeToCollection(root, id, { title: 'Volume 2' })
  await saveChapter(root, bookId, 'cap-01', 'first')
  await saveChapter(root, bookId, 'cap-02', 'last', { title: 'Final' })
  await saveChapter(root, second.bookId, 'cap-01', 'sequel')
  const issue = {
    title: 'Gap',
    category: 'timeline' as const,
    severity: 'warning' as const,
    description: 'Date',
    locations: [{ bookId, chapterId: 'cap-01' }],
  }
  await upsertCoherenceIssue(root, bookId, { ...issue, id: 'shared', scope: 'collection' })
  await upsertCoherenceIssue(root, bookId, { ...issue, id: 'local' })
  await recordAuditRun(root, bookId, { scope: 'collection', passId: 'collection', summary: 'Plan' })
  const params = { bookId, scope: 'collection' as const }
  const r = await editorialReview(root, { ...params, compare: [bookId, second.bookId] })
  assert.equal(r.latest?.summary, 'Plan')
  assert.equal(r.alerts, 1)
  assert.deepEqual(
    r.rows.map((row) => row.alerts),
    [1, 0],
  )
  assert.deepEqual(
    r.selection?.map((row) => row.text),
    ['last', 'sequel'],
  )
  await assert.rejects(editorialReview(root, { ...params, compare: [bookId, 'foreign'] }))
  assert.deepEqual(r.priorities?.map(item=>item.id), ['shared'])
  assert.deepEqual((await editorialReview(root, {bookId,scope:'book'})).priorities?.map(item=>item.id), ['local'])
  const original = await editorialState(root, bookId)
  await saveEditorialState(root, bookId, { ...original, audits: [] })
  assert.equal((await editorialState(root, second.bookId)).audits?.length, 1)
})
test('stale UI writes cannot erase new findings or audit history and malformed data is preserved', async (t) => {
  const root = await library(t)
  const { id } = await createBook(root, { title: 'Manuscript' })
  const first = await editorialState(root, id)
  await recordAuditRun(root, id, { passId: 'voice', summary: 'Check dates' })
  assert.equal(await saveEditorialState(root, id, first), null)
  const current = await editorialState(root, id)
  assert.equal(current.audits?.[0].scope, 'book')
  await saveEditorialState(root, id, { ...current, audits: [] })
  assert.equal((await editorialState(root, id)).audits?.[0].summary, 'Check dates')
  const target = path.join(root, id, 'threads.json')
  await writeFile(target, '{invalid')
  await assert.rejects(saveEditorialState(root, id, first))
  assert.equal(await readFile(target, 'utf8'), '{invalid')
})
test('audit plans keep the intended scope and separate a comparison from a full pass', () => {
  const book = {
    bookId: 'alpha',
    title: 'Book',
    collectionId: 'series',
    bookKind: 'nonfiction' as const,
  }
  for (const locale of ['pt-BR', 'en'] as const) {
    assert.match(buildSpecificAuditPrompt('collection', book, locale), /"scope":"collection"/)
    assert.match(buildFullAuditPrompt(book, locale), /"scope":"book"/)
    const writing = buildWritingReviewPrompt(book, locale)
    assert.match(writing, /gw_review_overview/)
    assert.match(writing, /style_grammar/)
    assert.doesNotMatch(writing, /spawn/)
    const pair = buildComparisonPrompt('alpha', 'collection', ['alpha', 'beta'], locale)
    assert.ok(pair.includes('["alpha","beta"]') && pair.length < 550)
    assert.doesNotMatch(pair, /gw_mutate/)
  }
})

test('evidence retains the originating volume even with identical chapter IDs', async () => {
  const { otherVolume, locationLabel } = await import('../src/lib/chapter-location.ts')
  const { buildIssueWorkPrompt, buildThreadWorkPrompt } = await import('../src/lib/audit-prompts.ts')
  const book = { bookId: 'one', title: 'One' }
  const loc = { bookId: 'two', chapterId: 'cap-01', quote: 'Only in two' }
  assert.equal(otherVolume(book.bookId, loc), true)
  assert.equal(locationLabel(book.bookId, loc), 'two · cap-01')
  assert.equal(otherVolume(book.bookId, { chapterId: 'cap-01' }), false)
  const alert = buildIssueWorkPrompt(
    {
      id: 'i',
      title: 'Dates',
      description: 'Date',
      status: 'open',
      severity: 'warning',
      category: 'timeline',
      locations: [loc],
      createdAt: '',
      updatedAt: '',
    },
    book,
    'pt-BR',
  )
  const thread = buildThreadWorkPrompt(
    {
      id: 't',
      title: 'Trip',
      kind: 'plot',
      status: 'open',
      updatedAt: '',
      beats: [{ ...loc, id: 'beat', kind: 'planted', summary: 'Train' }],
    },
    book,
    'en',
  )
  for (const prompt of [alert, thread]) assert.ok(prompt.includes('bookId: "two", chapterId: "cap-01"'))
})

test('chapter comparison pages only the requested volume and refuses changes between pages', async (t) => {
  const { chapterHistory } = await import('../server/core/chapter-history.ts')
  const { recordBookSnapshot } = await import('@ghost/engine')
  const { resolveBookLocation } = await import('../server/core/book-service.ts')
  const root = await library(t)
  const { id } = await createCollection(root, { title: 'Series' })
  const { bookId } = await addTomeToCollection(root, id, { title: 'One' })
  const other = await addTomeToCollection(root, id, { title: 'Two' })
  const chapterId = 'cap-01'
  const { gitRoot } = await resolveBookLocation(root, bookId)
  await saveChapter(root, bookId, chapterId, 'old version')
  await recordBookSnapshot(gitRoot, 'Before')
  const query = { bookId, chapterId }
  const { entries } = await chapterHistory(root, query)
  const from = entries[0].hash
  await saveChapter(root, other.bookId, chapterId, 'other volume')
  await saveChapter(root, bookId, chapterId, 'new version ' + '🌑'.repeat(2200))
  const first = await chapterHistory(root, { ...query, from })
  assert.match(first.content, /old version/)
  assert.match(first.content, /new version/)
  assert.doesNotMatch(first.content, /other volume/)
  assert.ok(first.nextOffset)
  const more = { ...query, from, revision: first.revision, offset: first.nextOffset }
  const last = await chapterHistory(root, more)
  assert.equal(first.content.length + last.content.length, first.totalChars)
  await saveChapter(root, bookId, chapterId, 'updated')
  await assert.rejects(chapterHistory(root, more), /changed/)
})
test('memory prioritizes linked evidence and separates collection decisions', async (t) => {
  const { editorialMemory } = await import('../server/core/editorial-memory.ts')
  const { upsertCanonFact } = await import('../server/core/threads-service.ts')
  const root = await library(t)
  const { id } = await createCollection(root, { title: 'Cartas' })
  const { bookId } = await addTomeToCollection(root, id, { title: 'Test' })
  const query = { bookId, chapterId: 'cap-01', query: 'mare' }
  const before = await editorialMemory(root, query)
  await upsertCanonFact(root, bookId, { id: 'c', statement: 'A maré baixa', status: 'established' })
  await upsertCoherenceIssue(root, bookId, {
    scope: 'collection',
    title: 'Eco',
    description: 'Repetition',
    status: 'intentional',
    category: 'voice',
    severity: 'suggestion',
    locations: [{ bookId, chapterId: 'cap-01' }],
  })
  const after = await editorialMemory(root, query)
  assert.notEqual(after.revision, before.revision)
  assert.equal(after.scopes[0].items[0].kind, 'canon')
  assert.equal(after.scopes[1].items[0].kind, 'intentional')
  await assert.rejects(editorialMemory(root, { ...query, chapterId: 'unknown' }))
})

test('version viewer drops Git metadata but keeps manuscript punctuation and continuation', async () => {
  const { changeLines } = await import('../src/modules/review/change-lines.ts')
  const diff =
    'diff --git a b\n--- file.md\n+++ file.md\n@@ -1 +1 @@\n-Old\n+New\n\\ No newline at end of file'
  assert.deepEqual(changeLines(diff, 0), [
    { kind: 'before', text: 'Old' },
    { kind: 'after', text: 'New' },
  ])
  assert.deepEqual(changeLines('-tail', 4000, '+'), [{ kind: 'after', text: '-tail' }])
})

test('review ranges partition long books once, leave small jobs local and skip empty work', async () => {
  const { reviewRanges } = await import('../server/core/review-ranges.ts')
  const rows = [0, 1500, 10000, 5000, 35000, 1200, 0].map((words, i) => ({ id: String(i), words }))
  const ranges = reviewRanges(rows)
  assert.ok(ranges.length >= 2 && ranges.length <= 3)
  assert.deepEqual(
    ranges.flatMap((r) => rows.slice(r.offset, r.offset + r.count)),
    rows,
  )
  assert.equal(reviewRanges(rows.slice(0, 2)).length, 1)
  assert.deepEqual(reviewRanges(rows.slice(0, 1)), [])
})
test('new audit IDs cannot reopen a matching intentional quotation', async (t) => {
  const root = await library(t)
  const { id } = await createBook(root, { title: 'Voz' })
  const issue = {
    category: 'voice' as const,
    severity: 'warning' as const,
    title: 'Eco',
    description: 'Repetição',
    locations: [{ chapterId: 'cap-01', quote: 'Mar, mar' }],
  }
  await upsertCoherenceIssue(root, id, { ...issue, id: 'author', status: 'intentional' })
  const repeat = await upsertCoherenceIssue(root, id, {
    ...issue,
    id: 'audit',
    title: 'Rephrased',
    category: 'dialogue',
    status: 'open',
    auditPassId: 'voice',
  })
  assert.equal(repeat.action, 'preserved')
  assert.equal((await editorialReview(root, { bookId: id })).alerts, 0)
})

test('effective catalog inherits shared cards without duplicating them in local edits', async t => {
  const root = await library(t)
  const {id} = await createCollection(root,{title:'Guides',bookKind:'nonfiction'})
  const {bookId} = await addTomeToCollection(root,id,{title:'First'})
  const {collectionDir} = await resolveBookLocation(root,bookId)
  assert.ok(collectionDir)
  const card = (id:string,name:string)=>({id,name,entityKind:'concept'})
  const shared = path.join(collectionDir,'concepts.json')
  await writeFile(shared,JSON.stringify([card('a','Shared'),card('b','Shared')]))
  await saveCharacters(root,bookId,[card('a','Local')])
  const entries = await readCharacters(root,bookId,'effective')
  assert.deepEqual(entries.map(c=>c.name),['Local','Shared'])
  assert.equal(entries[1].scope,'collection')
  assert.equal((await readCharacters(root,bookId)).length,1)
  const before = await editorialReview(root,{bookId})
  await writeFile(shared,JSON.stringify([card('b','Revised')]))
  const after = await editorialReview(root,{bookId})
  assert.notEqual(before.sourceRevision,after.sourceRevision)
})

test('canon accepts the legacy MCP world law and preserves custom categories', async t => {
  const { upsertCanonFact } = await import('../server/core/threads-service.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-canon-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Canon' })
  for (const [category, expected] of [['world_law', 'world_rule'], ['world_rule', 'world_rule'], ['Custom', 'Custom']]) {
    const { fact } = await upsertCanonFact(root, id, { id: 'rule', statement: 'The tide rises', category })
    assert.equal(fact.category, expected)
  }
})
