import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createBook, saveCharacters } from '../server/core/book-service.ts'
import { composeTurn, turnContext } from '../server/core/coauthor-harness.ts'
import { createGhostWriterMcpServer, getMcpDocsSnapshot } from '../server/mcp/create-server.ts'
import { resolveMcpBookScope } from '../server/mcp/scope-guard.ts'
import { readNarrative, proposalFor, saveNarrative } from '../server/core/narrative.ts'
import { compile, explore } from '../narrative/index.ts'
const story = await readFile(
  new URL('../examples/a-frequencia-das-aguas.ghost', import.meta.url),
  'utf8',
)
async function fixture(t: TestContext, kind: 'fiction' | 'nonfiction' = 'fiction') {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-coauthor-game-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Ilha', format: 'interactive', bookKind: kind })
  const dir = path.join(root, id)
  async function save(source: string) {
    return saveNarrative(dir, dir, source, (await readNarrative(dir)).revision)
  }
  async function connect(compact: boolean) {
    const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, id), compact)
    const client = new Client({ name: 'test-gamebook', version: '1' })
    const [a, b] = InMemoryTransport.createLinkedPair()
    await Promise.all([server.connect(a), client.connect(b)])
    t.after(async () => {
      await client.close()
      await server.close()
    })
    const call = (name: string, args: Record<string, unknown>) =>
      client.callTool({ name, arguments: args })
    async function load(name: string, args: Record<string, unknown>) {
      const result = await call(name, args)
      assert.ok(!result.isError, JSON.stringify(result.content))
      return JSON.parse((result.content as { text: string }[])[0].text)
    }
    return { client, call, load }
  }
  return { root, id, dir, save, connect }
}
test('coauthor follows the saved format and preserves explicit skills, privacy and draft errors', async (t) => {
  const { root, id, save } = await fixture(t, 'nonfiction')
  const context = {
    bookId: id,
    activeView: 'narrative',
    activeViewLabel: 'Livro-jogo · Escrita · cozinha',
  }
  const request = 'Revise o diálogo'
  const turn = () => turnContext(root, request, context)
  assert.equal((await turn()).gamebook.empty, true)
  await save(story)
  const data = await turn()
  assert.equal(data.guide.id, 'gamebook')
  assert.equal(data.gamebook.kind, 'nonfiction')
  assert.equal(data.gamebook.passages, 10)
  assert.equal(data.gamebook.endings, 4)
  assert.match(data.gamebook.focus, /cozinha/)
  const prompt = composeTurn(
    { prompt: request, context, hasSession: true, attachments: [], pendingSubtasks: [] },
    data,
    true,
  )
  assert.match(prompt, /gw_narrative_propose/)
  assert.doesNotMatch(prompt, /gw_propose_edit|gw_mutate_chapter|boca cheia de grampos/)
  assert.equal(
    (await turnContext(root, request, context, 'author-voice')).guide.id,
    (await turnContext(root, '/skill author-voice', context)).guide.id,
  )
  assert.deepEqual(await turnContext(root, request, { threadId: 'paused' }), {})
  await save(':: broken\n+ here -> missing')
  assert.ok((await turn()).gamebook.compileError)
  const linear = await createBook(root, { title: 'Linear' })
  assert.equal(
    (await turnContext(root, request, { ...context, bookId: linear.id })).gamebook,
    undefined,
  )
})
test('real guide and long story compile, with a reproducible route per ending', async (t) => {
  const { root, connect } = await fixture(t)
  const docs = await getMcpDocsSnapshot(root)
  assert.ok(
    docs.tools
      .filter((x) => x.name.startsWith('gw_narrative'))
      .every((x) => x.category.includes('Livro-jogo')),
  )
  const manual = docs.resources.find((r) => r.uri === 'gw://guide/gamebook')!.content
  const sample = manual.split('```text\n')[1].split('```')[0]
  for (const source of [story, sample]) {
    const report = explore(compile(source))
    assert.ok(!report.truncated)
    assert.deepEqual(report.issues, [])
    assert.deepEqual(report.unseen, [])
    assert.deepEqual(report.untested, [])
    assert.ok(report.scenarios.every((s) => s.ok))
    assert.deepEqual(new Set(report.scenarios.map((s) => s.actual)), new Set(report.endings))
  }
  const { client, load } = await connect(true)
  assert.equal((await client.readResource({ uri: 'gw://guide/gamebook' })).contents[0].text, manual)
  assert.equal((await load('gw_read_skill', { skillId: 'gamebook' })).slug, 'gamebook')
  const ref = await load('gw_action', {
    name: 'gw_read_skill_reference',
    args: { skillId: 'gamebook', fileName: 'manual.md' },
  })
  assert.ok(JSON.stringify(ref).includes('Ghost Script'))
})
test('compact mode discovers, composes, replays, and stages only within the selected book', async (t) => {
  const { id, root, save, dir, connect } = await fixture(t)
  await save(story)
  const other = await createBook(root, { title: 'Outro', format: 'interactive' })
  const { load, call } = await connect(true)
  const read = (args: Record<string, unknown>) => load('gw_action', { name: 'gw_narrative', args })
  const catalog = await load('gw_discover', { query: 'livro-jogo' })
  assert.equal(catalog.items.find((x) => x.name === 'gw_narrative').composable, true)
  assert.equal(catalog.items.find((x) => x.name === 'gw_narrative_propose').composable, false)
  await saveCharacters(root, id, [{ id: 'lia', name: 'Lia' }])
  const batch = await load('gw_execute', {
    reads: [
      { name: 'gw_narrative', args: { mode: 'overview', limit: 2 } },
      { name: 'gw_get_threads', args: { section: 'canon' } },
      { name: 'gw_get_book_overview' },
      { name: 'gw_get_characters' },
    ],
  })
  assert.equal(batch.result[0].nextOffset, 2)
  assert.equal(batch.result[2].format, 'interactive')
  assert.equal(batch.result[3].items[0].name, 'Lia')
  const { revision } = batch.result[0]
  const a = await read({ mode: 'play', path: [0, 0, 0, 0] })
  const b = await read({ mode: 'play', path: [1, 0, 1] })
  assert.equal(a.state.at, b.state.at)
  assert.notEqual(a.view.text, b.view.text)
  assert.equal(a.view.choices[0].enabled, true)
  assert.equal(b.view.choices[0].enabled, false)
  assert.equal((await read({ mode: 'search', query: 'dinossauro' })).items[0].passageId, 'fita')
  assert.equal((await read({ mode: 'paper' })).sections, 38)
  const input = {
    summary: 'Ajustar abertura',
    revision,
    edits: [
      { find: 'boca cheia de grampos', replace: 'boca cheia de alfinetes' },
      { find: 'uma casa de ração', replace: 'uma farmácia' },
    ],
  }
  const op = (args: Record<string, unknown>) => ({ name: 'gw_narrative_propose', args })
  for (const args of [
    { ...input, bookId: other.id },
    { ...input, edits: [{ find: 'Bento', replace: 'x' }] },
    { ...input, revision: 'a'.repeat(64) },
    { ...input, source: story },
    { ...input, source: ':: bad', edits: undefined },
    { ...input, edits: [input.edits[0], input.edits[0]] },
  ]) {
    assert.ok((await call('gw_action', op(args))).isError)
  }
  assert.ok((await call('gw_execute', { reads: [op(input)] })).isError)
  assert.ok(
    (
      await call('gw_execute', {
        reads: [{ name: 'gw_narrative', args: { bookId: other.id, mode: 'source' } }],
      })
    ).isError,
  )
  assert.equal((await load('gw_action', op({ ...input, dryRun: true }))).staged, false)
  assert.equal(await proposalFor(dir), null)
  const staged = await load('gw_action', op(input))
  assert.equal(staged.staged, true)
  assert.equal(
    (await proposalFor(dir)).source,
    story
      .replace('boca cheia de grampos', 'boca cheia de alfinetes')
      .replace('uma casa de ração', 'uma farmácia'),
  )
  assert.equal((await readNarrative(dir)).source, story)
  assert.ok((await call('gw_action', op(input))).isError)
  assert.equal((await turnContext(root, 'oi', { bookId: id })).gamebook.pending, true)
})
test('classic mode pages long scenes and handles empty or broken source', async (t) => {
  const { id, save, connect } = await fixture(t)
  const { load } = await connect(false)
  const read = (args: Record<string, unknown>) => load('gw_narrative', { bookId: id, ...args })
  assert.ok((await read({ mode: 'overview' })).empty)
  await save(story)
  for (const mode of ['passage', 'source']) {
    let offset = 0,
      text = ''
    do {
      const result = await read({ mode, passageId: 'estudio', offset, limit: 800 })
      text += result.source
      offset = result.nextOffset
    } while (offset !== null)
    assert.equal(
      text,
      mode === 'passage'
        ? story.slice(story.indexOf(':: estudio'), story.indexOf(':: oficina') - 1)
        : story,
    )
  }
  await save(':: incompleta\n')
  assert.match((await read({ mode: 'passage', passageId: 'incompleta' })).source, /incompleta/)
})

test('nonfiction gamebooks combine concepts and passages without mixing casts', async (t) => {
  const { root, id, connect, save } = await fixture(t, 'nonfiction')
  await save(story)
  await saveCharacters(root, id, [{ id: 'amostra', name: 'Amostra', entityKind: 'concept' }])
  const { load, call } = await connect(true)
  const { result } = await load('gw_execute', {
    reads: [
      { name: 'gw_narrative', args: { mode: 'passage', passageId: 'cozinha', limit: 200 } },
      { name: 'gw_get_concepts' },
    ],
  })
  assert.equal(result[1].items[0].name, 'Amostra')
  assert.equal(result[0].passageId, 'cozinha')
  assert.ok((await call('gw_execute', { reads: [{ name: 'gw_get_characters' }] })).isError)
})

test('coauthor can page through return paths and review metadata for a saved scene', async (t) => {
  const { id, connect, save, dir } = await fixture(t)
  const { templates } = await import('../narrative/presets.ts')
  const { reviewBoard, updateReview } = await import('../server/core/narrative-board.ts')
  const file = await save(templates.shop)
  const board = await reviewBoard(dir, compile(templates.shop))
  await updateReview(dir, dir, {
    id: 'loja',
    version: board.version,
    revision: file!.revision,
    stage: 'review',
    note: 'Preço',
  })
  const { load } = await connect(false)
  const read = (mode: string, limit: number) =>
    load('gw_narrative', { bookId: id, mode, limit, passageId: 'loja' })
  const reviews = await read('review', 1)
  assert.equal(reviews.items[0].note, 'Preço')
  assert.equal((await read('routes', 1)).nextOffset, 1)
  const routes = await read('routes', 10)
  assert.equal(routes.items.filter((i: { kind: string }) => i.kind === 'return').length, 2)
})
