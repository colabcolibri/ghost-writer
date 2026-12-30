import { test, type TestContext } from 'node:test'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createBook, resolveBookLocation, saveChapter } from '../server/core/book-service.ts'
import {
  createCollection,
  addTomeToCollection,
  promoteBookToCollection,
  detachBookFromCollection,
} from '../server/core/collection-service.ts'
import { analyzeBookVectors } from '../server/core/vectors/vector-index-service.ts'
import {
  listKnowledgeFiles,
  readKnowledgeFile,
  readKnowledgeBinaryFile,
  mutateKnowledge,
  saveKnowledgeFile,
  saveKnowledgeBinaryFile,
  searchKnowledgeFiles,
  KnowledgeConflict,
} from '../server/core/knowledge-service.ts'
import { researchLibrary, writeResearch } from '../server/core/research.ts'
import { lookupReferences } from '../server/core/research-lookup.ts'
import { researchCommand } from '../server/research-handler.ts'
import { bibliography } from '../src/lib/research.ts'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'
import { resolveMcpBookScope } from '../server/mcp/scope-guard.ts'
import { createWriterApiDispatcher } from '../server/api-handler.ts'
import { libraryUrl } from '../src/lib/library-target.ts'

async function setup(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-shared-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createCollection(root, { title: 'Cartas' })
  const { bookId: a } = await addTomeToCollection(root, id, { title: 'Mar' })
  const { bookId: b } = await addTomeToCollection(root, id, { title: 'Rio', format: 'interactive' })
  const { id: other } = await createBook(root, { title: 'Outro' })
  const loc = await resolveBookLocation(root, a)
  return { root, a, b, other, loc }
}

async function libraryServer(t: TestContext, root: string) {
  const previous = process.env.GW_BOOKS_DIR
  process.env.GW_BOOKS_DIR = root
  t.after(() => {
    if (previous === undefined) delete process.env.GW_BOOKS_DIR
    else process.env.GW_BOOKS_DIR = previous
  })
  const api = createWriterApiDispatcher({ projectRoot: root, apiBaseUrl: 'http://127.0.0.1' })
  const server = createServer(async (req, res) => {
    if (!(await api.handleRequest(req, res))) res.writeHead(404).end()
  })
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  await new Promise<void>((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', resolve),
  )
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return 'http://127.0.0.1:' + address.port
}

test('HTTP deletes only the selected research revision and scope, including archived records', async (t) => {
  const { root, a, b, loc } = await setup(t)
  const base = await libraryServer(t, root)
  const owner = { collectionId: loc.collectionId! }
  const input = {
    question: 'O mar',
    summary: 'Marés',
    sources: [{ title: 'Tábua de marés' }],
  }
  const local = await writeResearch(root, a, { action: 'save', origin: 'chat', input })
  const shared = await writeResearch(root, owner, { action: 'save', origin: 'author', input })
  const checked = await writeResearch(root, a, {
    action: 'check',
    id: local.id,
    scope: 'book',
    index: 0,
    value: true,
    expectedRevision: local.updatedAt,
  })
  const remove = (
    target: Parameters<typeof libraryUrl>[0],
    item: typeof local,
    revision = item.updatedAt,
  ) =>
    fetch(
      base +
        libraryUrl(target) +
        '/research/' +
        item.id +
        '?' +
        new URLSearchParams({ scope: item.scope, expectedRevision: revision }),
      { method: 'DELETE' },
    )
  assert.equal((await remove(a, shared, '')).status, 400)
  assert.equal((await remove(a, local)).status, 409)
  assert.equal((await remove(b, checked)).status, 409)
  assert.equal((await remove(a, { ...shared, scope: 'book' })).status, 409)
  assert.equal((await researchLibrary(root, a)).items.length, 2)
  const result = await remove(owner, shared)
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { deleted: true, id: shared.id })
  assert.deepEqual((await researchLibrary(root, b)).items, [])
  const remaining = (await researchLibrary(root, a)).items
  assert.deepEqual(remaining, [checked])
  assert.match(bibliography(remaining), /Tábua de marés/)
  const archived = await writeResearch(root, a, {
    action: 'archive',
    id: checked.id,
    scope: 'book',
    value: true,
    expectedRevision: checked.updatedAt,
  })
  assert.equal((await remove(a, archived)).status, 200)
  assert.equal((await remove(a, archived)).status, 409)
  assert.deepEqual((await researchLibrary(root, a)).items, [])
})

test('HTTP moves a book file into the collection and refuses a stale revision', async (t) => {
  const { root, a, b, loc } = await setup(t)
  const base = await libraryServer(t, root)
  const file = await saveKnowledgeFile(root, a, 'atlas/edição 1.md', 'Cais de pedras')
  const move = (expectedRevision: string) =>
    fetch(base + libraryUrl(a) + '/knowledge/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file.path, expectedRevision }),
    })
  assert.equal((await move(new Date(0).toISOString())).status, 409)
  assert.equal((await readKnowledgeFile(root, a, file.path, 'book')).content, 'Cais de pedras')
  const response = await move(file.updatedAt)
  assert.equal(response.status, 200)
  assert.equal((await response.json()).scope, 'collection')
  await assert.rejects(readKnowledgeFile(root, a, file.path, 'book'))
  for (const target of [b, { collectionId: loc.collectionId! }]) {
    const query = new URLSearchParams({ path: file.path, scope: 'collection' })
    const result = await fetch(base + libraryUrl(target) + '/knowledge/file?' + query)
    assert.equal(result.status, 200)
    assert.equal((await result.json()).content, 'Cais de pedras')
  }
})

test('sharing preserves chapter paths, works across book formats and invalidates text indexing', async (t) => {
  const { root, a, b, other, loc } = await setup(t)
  const file = await saveKnowledgeFile(root, a, 'atlas/porto.md', 'Cais de pedras')
  await saveChapter(root, a, 'cap-01', 'História', { knowledgeRefs: [file.path] })
  const before = await analyzeBookVectors(root, b)
  assert.equal((await listKnowledgeFiles(root, b)).files.length, 0)
  const moved = await mutateKnowledge(root, a, {
    action: 'move',
    path: file.path,
    expectedRevision: file.updatedAt,
  })
  assert.equal(moved.file?.scope, 'collection')
  assert.equal((await readKnowledgeFile(root, a, file.path)).scope, 'collection')
  assert.equal((await readKnowledgeFile(root, b, file.path)).content, 'Cais de pedras')
  await assert.rejects(readKnowledgeFile(root, a, file.path, 'book'))
  assert.equal((await analyzeBookVectors(root, b)).staleCount, before.staleCount + 1)
  assert.equal((await searchKnowledgeFiles(root, b, 'pedras'))[0]?.scope, 'collection')
  assert.equal((await listKnowledgeFiles(root, other)).files.length, 0)
  const meta = JSON.parse(await readFile(path.join(loc.bookDir, 'book.json'), 'utf8'))
  assert.deepEqual(meta.chapters.find((ch) => ch.id === 'cap-01').knowledgeRefs, [file.path])
  await assert.rejects(
    mutateKnowledge(root, a, {
      action: 'save',
      path: file.path,
      content: 'stale',
      expectedRevision: file.updatedAt,
    }),
    KnowledgeConflict,
  )
  await saveKnowledgeFile(root, b, file.path, 'Outra versão')
  assert.equal((await readKnowledgeFile(root, b, file.path)).content, 'Outra versão')
  assert.equal(
    (await readKnowledgeFile(root, b, file.path, 'collection')).content,
    'Cais de pedras',
  )
})

test('shared binary documents and legacy paths preserve bytes, even after moving', async (t) => {
  const { root, a, b, loc } = await setup(t)
  const bytes = await readFile(new URL('./fixtures/Contrato.docx', import.meta.url))
  const doc = await saveKnowledgeBinaryFile(root, a, 'original.docx', bytes)
  await mutateKnowledge(root, a, {
    action: 'move',
    path: doc.path,
    expectedRevision: doc.updatedAt,
  })
  assert.deepEqual((await readKnowledgeBinaryFile(root, b, doc.path)).buffer, bytes)
  const pdf = Buffer.from('%PDF-1.4\n%%EOF')
  await saveKnowledgeBinaryFile(root, a, 'pasta/prova.pdf', pdf, 'collection')
  assert.deepEqual((await readKnowledgeBinaryFile(root, b, 'pasta/prova.pdf')).buffer, pdf)
  const name = 'Diário de bordo.md'
  await writeFile(path.join(loc.bookDir, 'conhecimento', name), 'Original')
  const old = (await listKnowledgeFiles(root, a)).files.find((item) => item.path === name)!
  await mutateKnowledge(root, a, { action: 'move', path: name, expectedRevision: old.updatedAt })
  assert.equal((await readKnowledgeFile(root, b, name)).content, 'Original')
})

test('name collisions, stale revisions, standalone scopes and symbolic links fail safely', async (t) => {
  const { root, a, b, other, loc } = await setup(t)
  const file = await saveKnowledgeFile(root, a, 'mapa.md', 'um')
  await saveKnowledgeFile(root, b, 'mapa.md', 'dois', 'collection')
  await assert.rejects(
    mutateKnowledge(root, a, { action: 'move', path: file.path, expectedRevision: file.updatedAt }),
    KnowledgeConflict,
  )
  await assert.rejects(
    mutateKnowledge(root, a, {
      action: 'save',
      scope: 'collection',
      path: file.path,
      content: 'três',
      createOnly: true,
    }),
    KnowledgeConflict,
  )
  await assert.rejects(
    mutateKnowledge(root, a, { action: 'move', path: file.path, expectedRevision: 'stale' }),
    KnowledgeConflict,
  )
  assert.equal((await readKnowledgeFile(root, a, file.path)).content, 'um')
  assert.equal((await readKnowledgeFile(root, b, file.path)).content, 'dois')
  await assert.rejects(saveKnowledgeFile(root, other, 'x.md', 'x', 'collection'))
  assert.equal((await listKnowledgeFiles(root, other)).files.length, 0)
  await assert.rejects(saveKnowledgeFile(root, a, '../escape.md', 'x'))
  const lib = path.join(loc.collectionDir!, 'conhecimento')
  await mkdir(lib, { recursive: true })
  await symlink(root, path.join(lib, 'link'))
  await assert.rejects(saveKnowledgeFile(root, a, 'link/escape.md', 'x', 'collection'))
})

test('a research move preserves checked citations, original chapter ownership and revision guards', async (t) => {
  const { root, a, b, other } = await setup(t)
  await saveChapter(root, a, 'cap-01', 'Abertura')
  const saved = await writeResearch(root, a, {
    action: 'save',
    origin: 'agent',
    input: {
      question: 'Cais',
      summary: 'Santos',
      chapterIds: ['cap-01'],
      sources: [{ title: 'Cartas', doi: '10.1234/abc' }],
    },
  })
  const checked = await writeResearch(root, a, {
    action: 'check',
    scope: 'book',
    id: saved.id,
    index: 0,
    value: true,
    expectedRevision: saved.updatedAt,
  })
  const move = { action: 'move', id: saved.id, expectedRevision: checked.updatedAt }
  await assert.rejects(researchCommand(root, a, { ...move, expectedRevision: saved.updatedAt }))
  const moved = await researchCommand(root, a, move)
  assert.deepEqual(moved, { ...checked, scope: 'collection', updatedAt: moved.updatedAt })
  for (const volume of [a, b]) {
    const { items } = await researchLibrary(root, volume)
    assert.deepEqual(items, [moved])
    assert.match(bibliography(items), /10.1234\/abc/)
  }
  assert.deepEqual((await researchLibrary(root, other)).items, [])
  await assert.rejects(researchCommand(root, a, move))
  const response = async () =>
    Response.json({ message: { items: [{ title: ['Ilha'], DOI: '10.1234/island' }] } })
  await lookupReferences(root, a, 'ilha', response, 'collection')
  assert.equal((await researchLibrary(root, b)).items.length, 2)
})

test('scoped compact MCP can share a material or research only inside the active collection', async (t) => {
  const { root, a, b, other } = await setup(t)
  const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, a), true)
  const client = new Client({ name: 'collection', version: '1' })
  const [l, r] = InMemoryTransport.createLinkedPair()
  await Promise.all([client.connect(l), server.connect(r)])
  t.after(async () => {
    await client.close()
    await server.close()
  })
  const call = (name: string, args: object) =>
    client.callTool({ name: 'gw_action', arguments: { name, args } })
  const file = await saveKnowledgeFile(root, a, 'md.md', 'fonte')
  const spec = { action: 'move', path: file.path, expectedRevision: file.updatedAt }
  assert.ok((await call('gw_mutate_knowledge', { ...spec, bookId: other })).isError)
  const done = await call('gw_mutate_knowledge', spec)
  assert.ok(!done.isError, JSON.stringify(done.content))
  assert.equal((await readKnowledgeFile(root, b, file.path)).content, 'fonte')
  const research = await writeResearch(root, a, {
    action: 'save',
    origin: 'author',
    input: { question: 'Ano', summary: '2025' },
  })
  const receipt = await call('gw_move_research_to_collection', {
    id: research.id,
    expectedRevision: research.updatedAt,
  })
  assert.ok(!receipt.isError, JSON.stringify(receipt.content))
  assert.equal((await researchLibrary(root, b)).items[0].id, research.id)
})

test('collections accept materials and sources before their first volume and keep private items out', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-empty-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createCollection(root, { title: 'Horizonte' })
  const owner = { collectionId: id }
  const file = await saveKnowledgeFile(root, owner, 'mar.md', 'Mapa')
  assert.equal(file.scope, 'collection')
  const input = { question: 'Atlas', summary: 'Locais', sources: [{ title: 'Cartas' }] }
  const record = await writeResearch(root, owner, { action: 'save', origin: 'author', input })
  assert.equal(record.bookId, undefined)
  assert.equal(record.scope, 'collection')
  await assert.rejects(saveKnowledgeFile(root, owner, 'private.md', 'x', 'book'))
  await assert.rejects(
    writeResearch(root, owner, {
      action: 'save',
      origin: 'author',
      input: { ...input, chapterIds: ['cap-01'] },
    }),
  )
  const { bookId } = await addTomeToCollection(root, id, { title: 'Litoral' })
  assert.equal((await readKnowledgeFile(root, bookId, file.path)).content, 'Mapa')
  assert.equal((await researchLibrary(root, bookId)).items[0].id, record.id)
  await saveKnowledgeFile(root, bookId, 'private.md', 'texto')
  await writeResearch(root, bookId, { action: 'save', origin: 'author', input })
  assert.deepEqual((await listKnowledgeFiles(root, owner)).files, [file])
  assert.deepEqual(
    (await researchLibrary(root, owner)).items.map((item) => item.id),
    [record.id],
  )
})

test('dissolving a same-ID collection preserves shared materials, sources and chapter links, aborting name conflicts', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-detach-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Oceano' })
  await promoteBookToCollection(root, id, { title: 'Oceano' })
  const owner = { collectionId: id }
  const file = await saveKnowledgeFile(root, id, 'dados/mar.md', 'reservado')
  await saveChapter(root, id, 'cap-01', 'Mar', { knowledgeRefs: ['dados/cais.md'] })
  await saveKnowledgeFile(root, owner, file.path, 'público')
  await saveKnowledgeFile(root, owner, 'dados/cais.md', 'farol')
  const input = { question: 'Atlas', summary: 'Locais', sources: [{ title: 'Cartas' }] }
  const record = await writeResearch(root, owner, { action: 'save', origin: 'author', input })
  const privateItem = await writeResearch(root, id, { action: 'save', origin: 'author', input })
  await assert.rejects(detachBookFromCollection(root, id, id), /conflito/)
  assert.equal((await readKnowledgeFile(root, id, file.path)).content, 'reservado')
  assert.equal((await readKnowledgeFile(root, owner, file.path)).content, 'público')
  await mutateKnowledge(root, owner, { action: 'delete', path: file.path })
  const result = await detachBookFromCollection(root, id, id)
  assert.ok(result.removedEmptyCollection)
  assert.equal((await readKnowledgeFile(root, id, file.path)).content, 'reservado')
  assert.equal((await readKnowledgeFile(root, id, 'dados/cais.md')).content, 'farol')
  const lib = await researchLibrary(root, id)
  assert.equal(lib.hasCollection, false)
  assert.deepEqual(new Set(lib.items.map((i) => i.id)), new Set([record.id, privateItem.id]))
  assert.ok(lib.items.every((item) => item.scope === 'book' && item.bookId === id))
  await assert.rejects(saveKnowledgeFile(root, owner, 'orphan.md', 'x'))
})
