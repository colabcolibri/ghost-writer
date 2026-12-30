import {
  characterImages,
  characterTarget,
  referenceAsset,
  suggestedPortrait,
} from '../src/lib/character-images.ts'
import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {
  readCharacters,
  saveCharacters,
  updateBookMeta,
  updateBookAgentContext,
  loadBookBundle,
  getBookOverview,
  resolveBookLocation,
  createBook,
  upsertCharacter,
} from '../server/core/book-service.ts'
import {
  createCollection,
  addTomeToCollection,
  upsertCollectionCharacter,
  readCollectionCharacters,
  updateCollectionMeta,
  detachBookFromCollection,
  promoteBookToCollection,
} from '../server/core/collection-service.ts'
import { CatalogConflict, changeCatalog, readCatalog } from '../server/core/entity-catalog.ts'
import { editorialMemory } from '../server/core/editorial-memory.ts'
import { readBookThreads, upsertCanonFact } from '../server/core/threads-service.ts'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'
import { resolveMcpBookScope } from '../server/mcp/scope-guard.ts'

async function library(t: TestContext) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'gw-cards-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}
async function setup(t: TestContext, bookKind: 'fiction' | 'nonfiction' = 'fiction') {
  const root = await library(t)
  const { id } = await createCollection(root, { title: 'Mar', bookKind })
  const { bookId: a } = await addTomeToCollection(root, id, { title: 'Azul' })
  const { bookId: b } = await addTomeToCollection(root, id, {
    title: 'Verde',
    format: 'interactive',
  })
  const { bookDir, collectionDir } = await resolveBookLocation(root, a)
  return { root, id, a, b, bookDir, collectionDir: collectionDir! }
}
const card = { id: 'eva', name: 'Eva', entityKind: 'character' }
test('shared cards retain identity, copy references, resist stale edits and survive detach', async (t) => {
  const { root, id, a, b, bookDir, collectionDir } = await setup(t)
  const image = 'referencias/imagens/eva.png'
  await fs.mkdir(path.dirname(path.join(bookDir, image)), { recursive: true })
  await fs.writeFile(path.join(bookDir, image), 'image')
  await saveCharacters(root, a, [
    { ...card, avatarImage: 'eva.png', introducedInChapterId: 'cap-01' },
  ])
  const [original] = await readCatalog(root, a)
  const move = {
    action: 'share' as const,
    id: card.id,
    collectionId: id,
    expectedRevision: String(original.catalogRevision),
  }
  await assert.rejects(changeCatalog(root, a, { ...move, collectionId: 'other' }))
  await changeCatalog(root, a, move)
  await assert.rejects(changeCatalog(root, a, move), CatalogConflict)
  assert.equal(await fs.readFile(path.join(collectionDir, image), 'utf8'), 'image')
  assert.deepEqual(await readCharacters(root, a), [])
  const [inherited] = await readCatalog(root, b)
  assert.equal(inherited.scope, 'collection')
  assert.equal(inherited.introducedInChapterId, undefined)
  await assert.rejects(upsertCharacter(root, b, inherited))
  const edit = {
    action: 'save' as const,
    scope: 'collection' as const,
    entry: { ...inherited, ...card, name: 'Maria' },
    expectedRevision: String(inherited.catalogRevision),
  }
  await changeCatalog(root, b, edit)
  await assert.rejects(changeCatalog(root, a, edit), CatalogConflict)
  const [revised] = await readCatalog(root, a)
  assert.equal(revised.name, 'Maria')
  assert.equal(revised.introducedInChapterId, 'cap-01')
  await saveCharacters(root, b, [...(await readCatalog(root, b)), { id: 'one', name: 'Local' }])
  assert.deepEqual(
    (await readCharacters(root, b)).map((c) => c.id),
    ['one'],
  )
  await updateCollectionMeta(root, id, { agentContext: { writingVoice: 'Coletiva' } })
  await detachBookFromCollection(root, id, b)
  assert.equal((await readCharacters(root, b)).length, 2)
  assert.equal((await getBookOverview(root, b))?.agentContext.writingVoice, 'Coletiva')
  assert.equal(await fs.readFile(path.join(root, b, image), 'utf8'), 'image')
  assert.equal((await readCollectionCharacters(root, id)).length, 1)
})
test('nonfiction defaults follow collection edits per field without overwriting book settings', async (t) => {
  const { root, id, a, b } = await setup(t, 'nonfiction')
  const first = await updateCollectionMeta(root, id, {
    agentContext: { writingVoice: 'Direta', worldRules: 'Evidência' },
  })
  await updateBookAgentContext(root, a, { writingVoice: 'Só A' })
  const saved = await updateCollectionMeta(root, id, {
    agentContext: { writingVoice: 'Nova' },
    expectedRevision: first.updatedAt,
  })
  await assert.rejects(
    updateCollectionMeta(root, id, { agentContext: {}, expectedRevision: first.updatedAt }),
  )
  assert.equal(saved.agentContext?.worldRules, 'Evidência')
  assert.equal((await editorialMemory(root, { bookId: a })).author.voice, 'Só A')
  assert.equal((await editorialMemory(root, { bookId: b })).author.voice, 'Nova')
  assert.equal((await loadBookBundle(root, b))?.meta.agentContext?.writingVoice, undefined)
  await updateBookAgentContext(root, a, { writingVoice: '' })
  assert.equal((await getBookOverview(root, a))?.agentContext.writingVoice, 'Nova')
  await changeCatalog(
    root,
    { collectionId: id },
    {
      action: 'save',
      scope: 'collection',
      entry: { id: 'idea', name: 'Ideia', entityKind: 'practice' },
    },
  )
  await assert.rejects(
    changeCatalog(root, { collectionId: id }, { action: 'save', scope: 'collection', entry: card }),
  )
  const [item] = await readCatalog(root, b)
  assert.equal(item.entityKind, 'practice')
  await changeCatalog(root, a, {
    action: 'delete',
    scope: 'collection',
    id: 'idea',
    expectedRevision: String(item.catalogRevision),
  })
  assert.deepEqual(await readCatalog(root, b), [])
})
test('catalog rejects ID conflicts, preserves unreadable data and disambiguates different portraits', async (t) => {
  const { root, id, a, collectionDir, bookDir } = await setup(t)
  await saveCharacters(root, a, [card])
  const [original] = await readCatalog(root, a)
  const move = {
    action: 'share' as const,
    id: 'eva',
    collectionId: id,
    expectedRevision: String(original.catalogRevision),
  }
  await upsertCollectionCharacter(root, id, { ...card, name: 'Other' })
  await assert.rejects(changeCatalog(root, a, move), CatalogConflict)
  assert.equal((await readCatalog(root, a))[0].name, card.name)
  const file = path.join(collectionDir, 'characters.json')
  await fs.writeFile(file, 'invalid')
  await assert.rejects(changeCatalog(root, a, move))
  assert.equal(await fs.readFile(file, 'utf8'), 'invalid')
  await fs.writeFile(file, '[]')
  for (const dir of [collectionDir, bookDir]) {
    await fs.mkdir(path.join(dir, 'referencias/imagens'), { recursive: true })
    await fs.writeFile(path.join(dir, 'referencias/imagens/p.png'), dir)
  }
  await saveCharacters(root, a, [{ ...card, avatarImage: 'p.png' }])
  const [updated] = await readCatalog(root, a)
  await changeCatalog(root, a, { ...move, expectedRevision: String(updated.catalogRevision) })
  assert.equal((await readCharacters(root, a)).length, 0)
  const [moved] = await readCollectionCharacters(root, id)
  assert.equal(moved.avatarImage, 'p-2.png')
  assert.equal(
    await fs.readFile(path.join(collectionDir, 'referencias/imagens/p.png'), 'utf8'),
    collectionDir,
  )
  assert.equal(
    await fs.readFile(path.join(collectionDir, 'referencias/imagens/p-2.png'), 'utf8'),
    bookDir,
  )
})
test('local cards using shared images and shared cards with a conflicting local filename detach safely', async (t) => {
  const { root, a, id, collectionDir, bookDir } = await setup(t)
  for (const dir of [collectionDir, bookDir]) {
    await fs.mkdir(path.join(dir, 'referencias/imagens/sub'), { recursive: true })
    await fs.writeFile(path.join(dir, 'referencias/imagens/sub/p.png'), dir)
  }
  await fs.writeFile(path.join(collectionDir, 'referencias/imagens/m.png'), 'm')
  await saveCharacters(root, a, [{ id: 'm', name: 'M', avatarImage: 'm.png' }])
  await upsertCollectionCharacter(root, id, {
    ...card,
    avatarImage: 'sub/p.png',
    referenceImages: ['sub/p.png'],
  })
  const [shared] = await readCatalog(root, a)
  await changeCatalog(root, a, {
    action: 'save',
    scope: 'collection',
    entry: { ...shared, ...card, name: 'Edit' },
    expectedRevision: String(shared.catalogRevision),
  })
  await detachBookFromCollection(root, id, a)
  const file = (name: string) =>
    fs.readFile(path.join(root, a, 'referencias/imagens', name), 'utf8')
  assert.equal(await file('m.png'), 'm')
  assert.equal(await file('sub/p.png'), bookDir)
  assert.equal(await file('sub/p-2.png'), collectionDir)
  const item = (await readCharacters(root, a)).find((c) => c.id === card.id)
  assert.equal(item?.avatarImage, 'sub/p-2.png')
  assert.deepEqual(item?.referenceImages, ['sub/p-2.png'])
})
test('dissolving a same-ID collection preserves inherited cards, continuity and guidelines', async (t) => {
  const root = await library(t)
  const { id } = await createBook(root, { title: 'Farol' })
  await promoteBookToCollection(root, id, { title: 'Farol' })
  await upsertCollectionCharacter(root, id, card)
  await updateCollectionMeta(root, id, { agentContext: { writingVoice: 'Calma' } })
  await upsertCanonFact(root, id, {
    statement: 'O farol sumiu',
    category: 'world_rule',
    scope: 'collection',
  })
  const loose = path.join(root, id, 'referencias/imagens/loose.png')
  await fs.mkdir(path.dirname(loose), { recursive: true })
  await fs.writeFile(loose, 'unassigned image')
  await detachBookFromCollection(root, id, id)
  assert.equal(await fs.readFile(loose, 'utf8'), 'unassigned image')
  assert.equal((await readCharacters(root, id))[0].name, 'Eva')
  assert.equal((await readBookThreads(root, id)).canon[0].statement, 'O farol sumiu')
  assert.equal((await editorialMemory(root, { bookId: id })).author.voice, 'Calma')
})
test('compact MCP shares only within scope and applies collection guidance', async (t) => {
  const { root, id, a, b } = await setup(t)
  await saveCharacters(root, a, [card])
  const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, a), true)
  const client = new Client({ name: 'catalog', version: '1' })
  const [l, r] = InMemoryTransport.createLinkedPair()
  await Promise.all([client.connect(l), server.connect(r)])
  t.after(async () => {
    await client.close()
    await server.close()
  })
  const call = (args: object) =>
    client.callTool({ name: 'gw_action', arguments: { name: 'gw_mutate_collection', args } })
  const [item] = await readCatalog(root, a)
  const args = {
    action: 'share_entity',
    collectionId: id,
    bookId: a,
    entityId: item.id,
    expectedRevision: item.catalogRevision,
  }
  assert.ok((await call({ ...args, collectionId: 'other' })).isError)
  const shared = await call(args)
  assert.ok(!shared.isError, JSON.stringify(shared.content))
  assert.equal((await readCatalog(root, b))[0].name, 'Eva')
  const { updatedAt } = await updateCollectionMeta(root, id, { title: 'Mar' })
  const edit = await call({
    action: 'update',
    collectionId: id,
    expectedRevision: updatedAt,
    agentContext: { writingVoice: 'Poética' },
  })
  assert.ok(!edit.isError, JSON.stringify(edit.content))
  assert.equal((await editorialMemory(root, { bookId: b })).author.voice, 'Poética')
})
test('incomplete interactive metadata opens without rewriting the book and partial saves keep the structure', async (t) => {
  const { root, b } = await setup(t)
  const { bookDir } = await resolveBookLocation(root, b)
  const file = path.join(bookDir, 'book.json')
  const raw = JSON.parse(await fs.readFile(file, 'utf8'))
  delete raw.parts
  delete raw.createdAt
  await fs.writeFile(file, JSON.stringify(raw))
  const bundle = await loadBookBundle(root, b)
  assert.deepEqual(bundle?.meta.parts, [])
  assert.deepEqual((await getBookOverview(root, b))?.parts, [])
  assert.equal(await fs.readFile(file, 'utf8'), JSON.stringify(raw))
  delete raw.chapters
  await fs.writeFile(file, JSON.stringify(raw))
  assert.deepEqual((await loadBookBundle(root, b))?.meta.chapters, [])
  await updateBookMeta(root, b, { id: b, title: 'Novo título' }, 'patch')
  const saved = JSON.parse(await fs.readFile(file, 'utf8'))
  assert.deepEqual(saved.parts, [])
  assert.deepEqual(saved.chapters, [])
  assert.equal(saved.format, 'interactive')
  assert.equal(saved.title, 'Novo título')
})
test('metadata patches cannot wipe existing chapters, book identity or private fields', async (t) => {
  const root = await library(t)
  const { id } = await createBook(root, { title: 'Estrutura' })
  await updateBookAgentContext(root, id, { writingVoice: 'Autoral' })
  const before = (await loadBookBundle(root, id))!.meta
  await updateBookMeta(
    root,
    id,
    { title: 'Revisado', createdAt: 'changed', agentContext: { worldRules: 'Regra' } },
    'patch',
  )
  const after = (await loadBookBundle(root, id))!.meta
  assert.deepEqual(after.parts, before.parts)
  assert.deepEqual(after.chapters, before.chapters)
  assert.equal(after.createdAt, before.createdAt)
  assert.equal(after.agentContext?.writingVoice, 'Autoral')
  assert.equal(after.agentContext?.worldRules, 'Regra')
  await assert.rejects(updateBookMeta(root, id, { parts: null as never }, 'patch'))
  await assert.rejects(updateBookMeta(root, id, { id: 'wrong' }, 'patch'))
})

test('portrait previews require one exact filename, never replace a link and use the owning scope', () => {
  const existing = {
    ...card,
    scope: 'collection' as const,
    aliases: [],
    role: '',
    color: '',
    summary: '',
    traits: '',
    notes: '',
  }
  const target = characterTarget(existing, 'volume', 'serie')
  const candidate = referenceAsset(target, 'avatar-eva.jpg')
  assert.equal(candidate.url, '/api/collections/serie/references/avatar-eva.jpg')
  assert.equal(suggestedPortrait(existing, [candidate]), candidate)
  assert.equal(
    suggestedPortrait(existing, [candidate, referenceAsset(target, 'avatar-eva.png')]),
    undefined,
  )
  const linked = {
    ...existing,
    avatarImage: 'fichas da série/eva 2.jpg',
    referenceImages: ['fichas da série/eva 2.jpg', 'croqui.webp'],
  }
  assert.equal(suggestedPortrait(linked, [candidate]), undefined)
  assert.deepEqual(characterImages(linked), ['fichas da série/eva 2.jpg', 'croqui.webp'])
  assert.equal(
    referenceAsset(target, linked.avatarImage).url,
    '/api/collections/serie/references/fichas%20da%20s%C3%A9rie/eva%202.jpg',
  )
})
test('invalid legacy bulk write cannot corrupt the volume or change shared cards', async (t) => {
  const { root, id, a } = await setup(t)
  await upsertCollectionCharacter(root, id, card)
  await saveCharacters(root, a, [{ id: 'one', name: 'Um' }])
  await assert.rejects(saveCharacters(root, a, [card, card]))
  await assert.rejects(saveCharacters(root, a, [{ name: 'sem id' }]))
  assert.deepEqual(
    (await readCatalog(root, a)).map((c) => c.id),
    ['eva', 'one'],
  )
})
