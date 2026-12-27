import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createSaveQueue, type SaveState } from '../src/lib/save-queue.ts'
import { libraryModel } from '../src/modules/library/library-model.ts'
import { createBook, listBooks, saveChapter } from '../server/core/book-service.ts'
import { addTomeToCollection, createCollection, listCollections } from '../server/core/collection-service.ts'

test('Flush drains edits typed during a write, coalesces drafts and never reports saved early', async () => {
  const states: SaveState[] = []
  const queue = createSaveQueue(state => states.push(state))
  const writes: string[] = []
  let release!: () => void
  const pause = new Promise<void>(resolve => { release = resolve })
  queue.schedule('chapter/1', async () => { await pause; writes.push('first') })
  const closing = queue.flush()
  queue.schedule('chapter/1', async () => { writes.push('superseded') })
  queue.schedule('chapter/1', async () => { writes.push('latest') })
  queue.schedule('chapter/2', async () => { writes.push('other chapter') })
  release()
  assert.equal(await closing, true)
  assert.deepEqual(writes, ['first', 'latest', 'other chapter'])
  assert.deepEqual(states.filter(state => state === 'saved'), ['saved'])
  assert.equal(states.at(-1), 'saved')
  assert.equal(queue.dirty(), false)
})

test('Unrelated saves do not hide an error. Retry saves only the pending resource', async () => {
  const queue = createSaveQueue(() => {})
  let attempts = 0
  let metadata = 0
  queue.schedule('chapter', async () => { if (!attempts++) throw Error('offline') })
  assert.equal(await queue.flush(), false)
  await queue.enqueue('meta', async () => { metadata++ })
  assert.equal(queue.dirty(), true)
  assert.equal(await queue.retry(), true)
  assert.equal(attempts, 2)
  assert.equal(metadata, 1)
})

test('A replacement draft supersedes a failed write before retry', async () => {
  const queue = createSaveQueue(() => {})
  let attempts = 0
  await queue.enqueue('first', async () => { attempts++; throw Error('offline') })
  queue.schedule('first', async () => { attempts += 10 })
  assert.ok(await queue.retry())
  assert.equal(attempts, 11)
})

test('Duplicate titles preserve existing manuscripts and keep books, collections and tomes addressable', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-studio-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const title = 'Memórias'
  const first = await createBook(root, { title })
  const file = path.join(root, first.id, 'chapters/cap-01.md')
  assert.equal(await readFile(file, 'utf8'), '')
  assert.equal((await listBooks(root))[0].author, '')
  await saveChapter(root, first.id, 'cap-01', 'Original')
  const [book, col] = await Promise.all([createBook(root, { title: 'Memorias' }), createCollection(root, { title })])
  const [one, two] = await Promise.all([
    addTomeToCollection(root, col.id, { title, author: 'Amélia' }),
    addTomeToCollection(root, col.id, { title }),
  ])
  const copy = await createBook(root, { title })
  assert.equal(new Set([first.id, book.id, col.id, one.bookId, two.bookId, copy.id]).size, 6)
  assert.equal(await readFile(file, 'utf8'), 'Original')
  const books = await listBooks(root)
  const shelves = await listCollections(root)
  assert.equal(books.length, 5)
  assert.equal(libraryModel(books, shelves, 'amelia', null).count, 1)
  assert.equal(libraryModel(books, shelves, 'memorias', col.id).count, 2)
  assert.equal(libraryModel(books, shelves, '', '').count, 3)
  assert.equal(libraryModel(books, [], '', null).count, 5)
})

test('Concurrent studio writes reject a stale revision without losing text and allow idempotent retry', async t => {
  const { chapterRevision } = await import('../server/core/chapter-revision.ts')
  const { writeStudioChapter } = await import('../server/core/chapter-write.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-revision-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Vozes' })
  const write = (content: string, base = '') =>
    writeStudioChapter(root, id, 'cap-01', { content, expectedRevision: chapterRevision(base) })
  const results = await Promise.all([write('Ana'), write('Bia')])
  const winner = results[0] === null ? 'Ana' : 'Bia'
  assert.equal(results.filter(value => value === null).length, 1)
  assert.equal(results.find(Boolean)?.current, winner)
  assert.equal(await write(winner), null)
  assert.equal(await write('Ana e Bia', winner), null)
  assert.equal(await readFile(path.join(root, id, 'chapters/cap-01.md'), 'utf8'), 'Ana e Bia')
})
