import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, readFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createBook, saveChapter } from '../server/core/book-service.ts'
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
