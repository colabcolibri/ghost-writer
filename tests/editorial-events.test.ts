import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { resolveBookLocation } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'
import { readNarrative, saveNarrative } from '../server/core/narrative.ts'
import { turnContext } from '../server/core/coauthor-harness.ts'
import { editorialMemory } from '../server/core/editorial-memory.ts'
import {
  editorialState,
  saveEditorialState,
  upsertThread,
  upsertCanonFact,
} from '../server/core/threads-service.ts'
import { validateLinks } from '../src/lib/event-links.ts'

test('shared causes and confirmed facts survive volume changes and a new conversation', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-events-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createCollection(root, { title: 'Cartas' })
  const { bookId: a } = await addTomeToCollection(root, id, { title: 'A origem' })
  const { bookId: b } = await addTomeToCollection(root, id, {
    title: 'A volta',
    format: 'interactive',
  })
  const { bookDir, gitRoot } = await resolveBookLocation(root, b)
  const source =
    ':: cais | Cais\nUma carta.\n+ Ler -> carta\n:: carta | O envelope\nUma assinatura.\n@finish'
  await saveNarrative(bookDir, gitRoot, source, (await readNarrative(bookDir)).revision)
  const thread = { id: 'promessa', scope: 'collection' as const, title: 'A promessa' }
  await upsertThread(root, a, {
    ...thread,
    status: 'resolved',
    beats: [
      {
        id: 'one',
        bookId: a,
        chapterId: 'cap-01',
        kind: 'planted',
        summary: 'Lia esconde a bússola.',
      },
    ],
  })
  const data = await editorialState(root, b)
  assert.deepEqual(
    data.scenes?.map((x) => x.id),
    ['cais', 'carta'],
  )
  data.threads[0].beats.push({
    id: 'two',
    bookId: b,
    chapterId: 'carta',
    kind: 'resolved',
    summary: 'Rui se perde.',
    causeId: 'one',
  })
  assert.ok(await saveEditorialState(root, b, data))
  await upsertThread(root, b, { ...thread, title: 'O segredo' })
  await upsertCanonFact(root, a, {
    scope: 'collection',
    statement: 'A agulha está quebrada',
    relatedThreadIds: ['promessa'],
  })
  await upsertCanonFact(root, a, {
    scope: 'collection',
    id: 'draft',
    statement: 'Rascunho bússola',
    status: 'draft',
  })
  await upsertCanonFact(root, a, {
    scope: 'collection',
    id: 'old',
    statement: 'Revogado bússola',
    status: 'superseded',
  })
  await upsertCanonFact(root, a, { scope: 'book', statement: 'Privado bússola' })
  const response = await turnContext(root, 'Revise o diálogo', {
    bookId: b,
    activeView: 'narrative',
    activeViewLabel: 'Livro-jogo · Escrita · carta',
  })
  const notes = JSON.stringify(response.notes)
  assert.match(notes, /bússola.*→.*Rui/)
  assert.match(notes, /agulha/)
  assert.match(notes, /resolved/)
  assert.doesNotMatch(notes, /Privado|Revogado|Rascunho/)
  const search = await turnContext(root, 'bússola', { bookId: b })
  assert.ok(search.retrieval?.items.some((x) => x.kind === 'event' && x.scope === 'collection'))
  assert.doesNotMatch(JSON.stringify(search), /Privado|Revogado|Rascunho/)
  const reverse = await editorialMemory(root, { bookId: a, chapterId: 'cap-01', query: 'revise' })
  assert.match(JSON.stringify(reverse.scopes), /Rui/)
  await assert.rejects(editorialMemory(root, { bookId: b, passageId: 'unknown', query: '' }))
  const state = await editorialState(root, b)
  state.threads[0].beats[0].causeId = 'two'
  await assert.rejects(saveEditorialState(root, b, state), /cause/)
  assert.equal((await editorialState(root, b)).revision, state.revision)
})
test('causes must refer to an earlier distinct event in the same thread', () => {
  const e = { id: 'a', chapterId: 'a', summary: 'a' }
  assert.throws(() => validateLinks([e, e]))
  assert.throws(() => validateLinks([{ ...e, causeId: 'a' }]))
  assert.throws(() => validateLinks([{ ...e, causeId: 'outside' }]))
})

test('route evidence requires one playable path through cause then effect', async () => {
  const { compile, inspectRoutes } = await import('../narrative/index.ts')
  const { eventRoutes } = await import('../narrative/event-routes.ts')
  const story = compile(
    ':: inicio | Início\nUma carta.\n+ Ler -> carta\n+ Sair -> fim\n:: carta | O envelope\nUma assinatura.\n@finish\n:: fim | Fim\nSilêncio.\n@finish',
  )
  const witness = eventRoutes(story, inspectRoutes(story))
  assert.deepEqual(witness('inicio', 'carta'), [0])
  assert.equal(witness('carta', 'fim'), undefined)
  assert.equal(witness('carta', 'inicio'), undefined)
})

test('compact MCP can record causal beats and read them back by passage', async (t) => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js')
  const { createGhostWriterMcpServer } = await import('../server/mcp/create-server.ts')
  const { resolveMcpBookScope } = await import('../server/mcp/scope-guard.ts')
  const { createBook } = await import('../server/core/book-service.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-mcp-events-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Ilha', format: 'interactive' })
  const { bookDir, gitRoot } = await resolveBookLocation(root, id)
  await saveNarrative(
    bookDir,
    gitRoot,
    ':: inicio | Início\nUma carta.\n+ Ler -> carta\n:: carta | O envelope\nUma assinatura.\n@finish',
    (await readNarrative(bookDir)).revision,
  )
  const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, id), true)
  const client = new Client({ name: 'events', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([client.connect(a), server.connect(b)])
  t.after(async () => {
    await client.close()
    await server.close()
  })
  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name: 'gw_action', arguments: { name, args } })
    assert.ok(!result.isError, JSON.stringify(result.content))
    return JSON.stringify(result.content)
  }
  await call('gw_mutate_thread', {
    target: 'thread',
    title: 'Um sinal',
    id: 'sinal',
    beats: [
      { id: 'one', chapterId: 'inicio', summary: 'Uma pista', kind: 'planted' },
      { id: 'two', causeId: 'one', chapterId: 'carta', kind: 'resolved', summary: 'A revelação' },
    ],
  })
  await call('gw_mutate_thread', { target: 'thread', id: 'sinal', title: 'Um sinal novo' })
  assert.match(
    await call('gw_editorial_memory', { passageId: 'carta', query: 'revise' }),
    /Uma pista.*→.*A revelação/,
  )
})
