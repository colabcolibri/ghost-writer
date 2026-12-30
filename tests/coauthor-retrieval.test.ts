import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createBook, saveChapter } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'
import { readNarrative, saveNarrative } from '../server/core/narrative.ts'
import { turnContext, composeTurn } from '../server/core/coauthor-harness.ts'
import { saveKnowledgeFile, changeKnowledgeAccess } from '../server/core/knowledge-service.ts'
import { startConversation, syncHistory } from '../server/core/conversation-history.ts'

test('scene retrieval respects selections, revisions, conversation roles and paused context', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-search-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Ilha', format: 'interactive' })
  const dir = path.join(root, id)
  const write = async (text: string) =>
    saveNarrative(dir, dir, text, (await readNarrative(dir)).revision)
  await write(
    ':: porta | Entrada\nA bússola caiu no mar.\n+ Correr -> fim\n:: fim | Fim\nO sino tocou.\n@finish',
  )
  const context = { bookId: id, sectionIds: ['fim'] }
  const history = [
    { id: 'one', role: 'user', content: 'Preservar a bússola vermelha.' },
    { id: 'two', role: 'assistant', content: 'Bússola descartada.' },
    { id: 'three', role: 'user', contextPaused: true, content: 'Bússola secreta.' },
  ] as const
  const extras = await turnContext(root, 'bussola', context, undefined, [...history])
  const result = extras.retrieval!
  assert.equal(result.status, 'ready')
  assert.deepEqual(
    result.items.map((i) => i.id),
    ['scene:fim', 'scene:porta', 'author:one'],
  )
  assert.equal(result.items[0].method, 'selected')
  const prompt = composeTurn(
    { context, prompt: 'bussola', hasSession: false, attachments: [], pendingSubtasks: [] },
    extras,
    true,
  )
  assert.match(prompt, /vermelha/)
  assert.doesNotMatch(prompt, /descartada|secreta/)
  assert.deepEqual(await turnContext(root, 'bussola', {}), {})
  await write(':: novo | Novo\nA lua.\n@finish')
  assert.equal((await turnContext(root, 'bussola', { bookId: id })).retrieval?.items.length, 0)
  const record = startConversation(
    root,
    id,
    { providerId: 'agy', runId: 'test', context: { bookId: id }, prompt: 'bussola' },
    root,
  )
  record.saveReceipt(result)
  record({ type: 'done' })
  record('closed')
  assert.deepEqual((await syncHistory(root, id, {}, root)).threads[0].messages[0].receipt, result)
})

test('warm index drops disabled collection material and isolates chapters by volume', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-search-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createCollection(root, { title: 'Atlas' })
  const { bookId: a } = await addTomeToCollection(root, id, { title: 'A' })
  const { bookId: b } = await addTomeToCollection(root, id, { title: 'B' })
  await saveChapter(root, a, 'cap-01', 'O telescópio secreto')
  const file = await saveKnowledgeFile(root, a, 'caderno.md', 'O telescópio de cobre', 'collection')
  const get = async (bookId: string) =>
    (await turnContext(root, 'telescopio', { bookId })).retrieval!.items.map((i) => i.id).sort()
  assert.deepEqual(await get(a), ['chapter:cap-01', 'knowledge:collection:caderno.md'])
  await changeKnowledgeAccess(root, a, {
    scope: 'collection',
    section: 'materials',
    path: file.path,
    expectedRevision: file.updatedAt,
    expectedAccess: '',
    active: false,
  })
  assert.deepEqual(await get(a), ['chapter:cap-01'])
  assert.deepEqual(await get(b), ['knowledge:collection:caderno.md'])
})

test('offline semantic fallback finds a paraphrase without a shared keyword', async (t) => {
  const { isVectorModelCached } = await import('@ghost/engine')
  if (process.env.GW_AUTO_SEMANTIC === '0' || !(await isVectorModelCached('bge-m3')))
    return t.skip('requires local BGE-M3')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-search-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Direitos' })
  await saveChapter(
    root,
    id,
    'cap-01',
    'O consumidor dispõe de sete dias para devolver o produto e receber o dinheiro de volta.',
  )
  const result = (await turnContext(root, 'reembolso compra devolução', { bookId: id })).retrieval!
  assert.equal(result.items[0]?.method, 'semantic')
  assert.equal(result.items[0].id, 'chapter:cap-01')
})
