import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, symlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  createBook,
  readChapter,
  saveChapter,
  deleteChapter,
  listBooks,
} from '../server/core/book-service.ts'
import { archiveBook, listRecovery, restoreCopy } from '../server/core/recovery.ts'

test('recovery preserves chapter, original, backups and separate copies', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-archive-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Test' })
  await saveChapter(root, id, 'cap-01', 'Original')
  await archiveBook(root, id, 'backup')
  await deleteChapter(root, id, 'cap-01', true)
  await archiveBook(root, id, 'trash')
  assert.equal((await listBooks(root)).length, 0)
  const entries = await listRecovery(root)
  assert.equal(entries.length, 3)
  for (const entry of entries.filter((item) => item.kind !== 'trash')) {
    const restored = await restoreCopy(root, entry.id)
    assert.equal((await readChapter(root, restored.id, 'cap-01')).content, 'Original')
  }
  assert.equal((await listBooks(root)).length, 2)
  await assert.rejects(restoreCopy(root, '../'))
  const restored = await restoreCopy(root, entries.find((item) => item.kind === 'trash')!.id)
  await symlink(root, path.join(root, restored.id, 'link'))
  await assert.rejects(archiveBook(root, restored.id, 'backup'))
  assert.equal((await listRecovery(root)).length, 3)
})

test('proposal approval checks revision, rejection preserves text and replacements are literal', async (t) => {
  const { propose, decide, listProposals } = await import('../server/core/proposals.ts')
  const { chapterRevision } = await import('../server/core/chapter-revision.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-proposal-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Test' })
  const read = async () => (await readChapter(root, id, 'cap-01')).content
  await saveChapter(root, id, 'cap-01', 'First')
  const change = {
    bookId: id,
    chapterId: 'cap-01',
    expectedRevision: chapterRevision(await read()),
    search: 'First',
    replace: '$&',
    reason: 'literal',
  }
  const pair=await Promise.all([propose(root, change),propose(root,change)])
  assert.equal(pair[0].id,pair[1].id)
  assert.equal(await read(), 'First')
  const [item] = await listProposals(root, id)
  assert.equal(item.stale,false)
  await saveChapter(root, id, 'cap-01', 'Second')
  assert.equal((await listProposals(root,id))[0].stale,true)
  await assert.rejects(decide(root, id, { ...item, action: 'accept' }))
  await decide(root, id, { ...item, action: 'reject' })
  assert.equal(await read(), 'Second')
  await propose(root, { ...change, search: 'Second', expectedRevision: chapterRevision(await read()) })
  const [next] = await listProposals(root, id)
  await decide(root, id, { ...next, action: 'accept' })
  assert.equal(await read(), '$&')
  assert.deepEqual(await listProposals(root, id), [])
})

test('trashing one tome keeps its siblings in order and restores separately', async (t) => {
  const { createCollection, addTomeToCollection } = await import('../server/core/collection-service.ts')
  const { readFile } = await import('node:fs/promises')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-tomes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createCollection(root, { title: 'Series' })
  const first = await addTomeToCollection(root, id, { title: 'First' })
  const second = await addTomeToCollection(root, id, { title: 'Second' })
  await archiveBook(root, first.bookId, 'trash')
  const read = async () =>
    JSON.parse(await readFile(path.join(root, id, 'collection.json'), 'utf8')).tomes
  assert.equal((await read()).length, 1)
  assert.equal((await read())[0].bookId, second.bookId)
  assert.equal((await read())[0].order, 1)
  await restoreCopy(root, (await listRecovery(root))[0].id)
  assert.equal((await read()).length, 1)
})
