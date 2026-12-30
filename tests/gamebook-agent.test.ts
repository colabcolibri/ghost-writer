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
  for (const name of [
    'gw_narrative_propose',
    'gw_narrative_save',
    'gw_narrative_review',
    'gw_narrative_export',
  ]) {
    assert.ok(prompt.includes(name))
  }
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
  const print = await read({ mode: 'paper' })
  assert.equal(print.sections, 22)
  assert.ok(print.variants.some((v) => v.id === a.state.at && v.count > 1))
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

const blue = await readFile(new URL('../examples/o-banco-azul.ghost', import.meta.url), 'utf8')
const editNote = {
  summary: 'Ajustar aprendizado',
  edits: [
    {
      find: '**Descrever deixa espaço para uma resposta.**',
      replace: '**Escute** antes de concluir.',
    },
  ],
}

test('compact edits a single arrival, checks the exact candidate and preserves the previous book', async (t) => {
  const { root, dir, save, connect } = await fixture(t)
  const other = await createBook(root, { title: 'Outro', format: 'interactive' })
  const { revision } = (await save(blue))!
  const { load, call } = await connect(true)
  const read = (mode: string, extra = {}) =>
    load('gw_action', { name: 'gw_narrative', args: { mode, ...extra } })
  const catalog = await load('gw_discover', { query: 'livro-jogo' })
  for (const name of ['gw_narrative_save', 'gw_narrative_review']) {
    assert.equal(catalog.items.find((x) => x.name === name).composable, false)
    assert.ok((await call('gw_execute', { reads: [{ name }] })).isError)
  }
  const input = { revision, ...editNote }
  const { candidateRevision } = await load('gw_action', {
    name: 'gw_narrative_propose',
    args: { ...input, dryRun: true },
  })
  const commit = (extra = {}) => ({
    name: 'gw_narrative_save',
    args: { ...input, candidateRevision, ...extra },
  })
  for (const extra of [
    { bookId: other.id },
    { candidateRevision: '0'.repeat(64) },
    { dryRun: true },
    { edits: [{ find: '**Descrever', replace: '**Narrar' }] },
  ])
    assert.ok((await call('gw_action', commit(extra))).isError)
  assert.equal((await readNarrative(dir)).source, blue)
  const updated = await load('gw_action', commit())
  assert.equal(updated.saved, true)
  assert.equal(updated.revision, candidateRevision)
  assert.equal(
    (await readNarrative(dir)).source,
    blue.replace(editNote.edits[0].find, editNote.edits[0].replace),
  )
  assert.ok((await call('gw_action', commit())).isError)
  assert.equal(
    (await read('play', { path: [0] })).view.arrival,
    '**Escute** antes de concluir. Marina contou o que viu. A explicação ainda cabe ao pai.',
  )
  assert.match((await read('play', { path: [1] })).view.arrival, /Uma pergunta/)
  assert.match(
    (await read('routes', { passageId: 'porta' })).items.find((e) => e.index === 0).note,
    /Escute/,
  )
  assert.equal((await read('history')).items[0].revision, revision)
  const timeline = (await read('history')).git.items
  const previous = await read('source', {historyCommit:timeline[1].hash})
  assert.equal(previous.source,blue)
  assert.equal(previous.revision,revision)
  assert.equal(previous.savedRevision,candidateRevision)
  const old = await read('source', { historyRevision: revision })
  assert.equal(old.source, blue)
  assert.equal(old.savedRevision, candidateRevision)
  assert.match(
    (await read('play', { historyRevision: revision, path: [0] })).view.arrival,
    /Descrever/,
  )
  assert.ok(
    (
      await call('gw_action', {
        name: 'gw_narrative',
        args: { mode: 'source', historyRevision: '../book.json' },
      })
    ).isError,
  )
})
test('classic inspects pending edits without applying them and blocks direct saves with failing tests', async (t) => {
  const { id: bookId, save, dir, connect } = await fixture(t)
  const { revision } = (await save(blue))!
  const { load, call } = await connect(false)
  const read = (mode: string, extra = {}) => load('gw_narrative', { bookId, mode, ...extra })
  const input = { bookId, revision, ...editNote }
  const failing = { ...input, edits: [{ find: '0,0 | praca', replace: '0,0 | varanda' }] }
  const check = await load('gw_narrative_propose', { ...failing, dryRun: true })
  assert.deepEqual(check.failed, ['pergunta'])
  assert.ok(
    (await call('gw_narrative_save', { ...failing, candidateRevision: check.candidateRevision }))
      .isError,
  )
  assert.equal((await read('proposal')).proposal, null)
  const { id: proposalId, candidateRevision } = await load('gw_narrative_propose', input)
  assert.equal((await read('proposal')).proposal.id, proposalId)
  assert.equal((await read('proposal')).proposal.stale, false)
  assert.equal((await read('audit', { proposalId })).revision, candidateRevision)
  assert.match((await read('play', { proposalId, path: [0] })).view.arrival, /Escute/)
  assert.ok((await call('gw_narrative_save', { ...input, candidateRevision })).isError)
  assert.equal((await readNarrative(dir)).source, blue)
  await save(blue + '\n')
  assert.equal((await read('proposal')).proposal.stale, true)
  assert.ok(
    (
      await call('gw_narrative', {
        bookId,
        mode: 'source',
        proposalId: '80000000-0000-4000-8000-000000000000',
      })
    ).isError,
  )
})
test('private review requires both versions and cannot approve a scene or leak into the story', async (t) => {
  const { id: bookId, save, connect, dir, root } = await fixture(t)
  await save(blue)
  const other = await createBook(root, { title: 'Outra', format: 'interactive' })
  const { load, call } = await connect(true)
  const read = () =>
    load('gw_action', { name: 'gw_narrative', args: { mode: 'review', passageId: 'porta' } })
  const { revision, version } = await read()
  const op = (extra = {}) => ({
    name: 'gw_narrative_review',
    args: {
      bookId,
      revision,
      version,
      id: 'porta',
      stage: 'review',
      note: 'Conferir a fala.',
      ...extra,
    },
  })
  for (const extra of [
    { bookId: other.id },
    { stage: 'approved' },
    { id: 'missing' },
    { note: 'a'.repeat(4001) },
  ])
    assert.ok((await call('gw_action', op(extra))).isError)
  const saved = await load('gw_action', op())
  assert.notEqual(saved.version, version)
  assert.equal((await read()).items[0].note, 'Conferir a fala.')
  assert.equal((await readNarrative(dir)).source, blue)
  assert.ok((await call('gw_action', op({ note: '' }))).isError)
  await save(blue.replace('Às quatro', 'Às cinco'))
  assert.ok((await call('gw_action', op({ version: saved.version }))).isError)
  assert.equal((await read()).items[0].stale, true)
})

test('agent checks the studio editions and only exports a local file on demand', async (t) => {
  const { id: bookId, save, connect, root } = await fixture(t)
  const prev = process.env.GW_DATA_DIR
  process.env.GW_DATA_DIR = root
  t.after(() => {
    if (prev === undefined) delete process.env.GW_DATA_DIR
    else process.env.GW_DATA_DIR = prev
  })
  const { revision } = (await save(blue))!
  const { load, call } = await connect(false)
  const tool = 'gw_narrative_export'
  const args = { bookId, revision, format: 'pdf', limit: 1 }
  const preview = await load(tool, args)
  assert.ok(preview.pages > 0)
  assert.equal(preview.index[0].id, 'porta')
  assert.equal(preview.nextOffset, 1)
  assert.equal(preview.exported, false)
  assert.equal(preview.filePath, undefined)
  await assert.rejects(readFile(path.join(root, 'exports')), { code: 'ENOENT' })
  for (const format of ['html', 'proof', 'zip', 'hosted', 'pdf']) {
    const result = await load(tool, { ...args, format, dryRun: false })
    assert.equal(result.exported, true)
    assert.ok(result.filePath.startsWith(path.join(root, 'exports') + path.sep))
    const data = await readFile(result.filePath)
    assert.equal(data.length, result.bytes)
    if (format === 'pdf') assert.equal(data.subarray(0, 4).toString(), '%PDF')
    else if (format === 'zip' || format === 'hosted')
      assert.equal(data.subarray(0, 2).toString(), 'PK')
    else assert.match(data.toString(), /<!doctype html>/i)
  }
  assert.ok((await call(tool, { ...args, revision: 'a'.repeat(64), dryRun: false })).isError)
})

test('agent pages rendered prose and graph without truncating Unicode or changing inherited state', async (t) => {
  const { id: bookId, save, connect } = await fixture(t)
  const prose = '🪶 Olá, {{nome}}! ' + 'Mais uma linha. '.repeat(400)
  await save(
    '@var nome = "Ana"\n@legacy nome\n@theme night\n:: inicio\n' +
      prose +
      '\n+ Sair -> fim\n:: fim\nTchau.\n@finish',
  )
  const { load, call } = await connect(false)
  const read = (mode: string, extra = {}) => load('gw_narrative', { bookId, mode, ...extra })
  const first = await read('plot', { limit: 1 })
  assert.equal(first.theme, 'night')
  assert.deepEqual(first.legacy, ['nome'])
  assert.equal(first.nextOffset, 1)
  assert.equal((await read('plot', { offset: first.nextOffset })).graph[0].id, 'fim')
  let text = '',
    offset = 0
  do {
    const result = await read('play', { prior: { nome: 'Rosa' }, offset, limit: offset ? 850 : 1 })
    assert.equal(result.view.scene.blocks, undefined)
    assert.equal(result.view.choices[0].to, 'fim')
    if (!offset) assert.equal(result.view.text, '🪶')
    text += result.view.text
    offset = result.nextOffset
  } while (offset !== null)
  assert.equal(text, prose.trim().replace('{{nome}}', 'Rosa'))
  assert.ok(
    (await call('gw_narrative', { bookId, mode: 'play', prior: { inexistente: true } })).isError,
  )
})

test('two agents cannot both replace an empty gamebook based on the same revision', async (t) => {
  const { id: bookId, connect, dir } = await fixture(t)
  const { load, call } = await connect(false)
  const { revision } = await load('gw_narrative', { bookId, mode: 'overview' })
  const inputs = await Promise.all(
    [blue, story].map(async (source) => {
      const args = { bookId, revision, source, summary: 'Primeira versão' }
      const { candidateRevision } = await load('gw_narrative_propose', { ...args, dryRun: true })
      return { ...args, candidateRevision }
    }),
  )
  const results = await Promise.all(inputs.map((args) => call('gw_narrative_save', args)))
  assert.equal(results.filter((r) => !r.isError).length, 1)
  assert.match(JSON.stringify(results.find((r) => r.isError)?.content), /revision_conflict/)
  assert.equal(
    (await readNarrative(dir)).revision,
    inputs[results.findIndex((r) => !r.isError)].candidateRevision,
  )
})

test('compact dry-run accepts a boolean and a journal update on line 87 without writing', async (t) => {
  const { dir, connect } = await fixture(t)
  const { load } = await connect(true)
  const before = await readNarrative(dir)
  const source = [
    '@lang pt-BR',
    '@theme paper',
    '@var ouviu_jonas = false',
    '@set diario = []',
    '@test escutar | 1 | 0 | patio | ouviu_jonas && diario has "escuta_sem_forcar"',
    ':: inicio',
    ...Array(80).fill(''),
    '+ Escutar -> patio | | ouviu_jonas = true, diario += "escuta_sem_forcar"',
    ':: patio',
    '@finish',
  ].join('\n')
  const result = await load('gw_action', {
    name: 'gw_narrative_propose',
    args: { revision: before.revision, source, summary: 'Testar a escuta', dryRun: true },
  })
  assert.equal(result.staged, false)
  assert.deepEqual(result.failed, [])
  assert.equal(result.tests.length, 1)
  assert.ok(result.tests[0].ok)
  assert.match(result.candidateRevision, /^[a-f0-9]{64}$/)
  assert.equal(await proposalFor(dir), null)
  assert.deepEqual(await readNarrative(dir), before)
})

test('interactive focus indexes neighbouring scenes without injecting the manuscript', async (t) => {
  const { root, id, save } = await fixture(t)
  await save(story)
  const { gamebook } = await turnContext(root, 'revise', {
    bookId: id,
    activeViewLabel: 'Livro-jogo · Escrita · cozinha',
  })
  assert.equal(gamebook.index.active, 'cozinha')
  assert.deepEqual(gamebook.index.incoming, ['oficina', 'barco'])
  assert.deepEqual(gamebook.index.scenes[0].to, ['fita', 'cabine'])
  assert.equal(gamebook.index.includesProse, false)
  assert.equal(gamebook.index.partial, false)
})

test('reuse the exact validated candidate across compact calls, scoped to book and base', async (t) => {
  const { dir, save, connect } = await fixture(t)
  const { revision } = (await save(blue))!
  const { load, call } = await connect(true)
  const run = (name: string, args: object) => load('gw_action', { name, args })
  const summary = 'Ajuste'
  const check = await run('gw_narrative_propose', {
    revision,
    summary,
    source: story,
    dryRun: true,
  })
  assert.equal(check.reusable, true)
  assert.equal(check.saved, false)
  assert.equal(check.manuscriptStatus, 'validated')
  assert.ok(check.removedTests.includes('pergunta'))
  assert.ok(check.removedScenes.includes('porta'))
  const args = { revision, summary, candidateRevision: check.candidateRevision }
  const other = await fixture(t)
  await other.save(blue)
  assert.ok(
    (await (await other.connect(true)).call('gw_action', { name: 'gw_narrative_save', args }))
      .isError,
  )
  const saved = await run('gw_narrative_save', args)
  assert.equal(saved.manuscriptStatus, 'saved')
  assert.equal((await readNarrative(dir)).source, story)
  assert.ok((await call('gw_action', { name: 'gw_narrative_save', args })).isError)
  const base = { revision: saved.revision, summary }
  const retry = await run('gw_narrative_propose', { ...base, source: blue, dryRun: true })
  const staged = await run('gw_narrative_propose', {
    ...base,
    candidateRevision: retry.candidateRevision,
  })
  assert.equal(staged.manuscriptStatus, 'proposed')
  const overview = await run('gw_narrative', { mode: 'overview' })
  assert.equal(overview.pending, true)
  assert.equal(overview.proposal.id, staged.id)
  assert.equal(overview.proposal.alreadySaved, false)
  assert.equal(overview.passages, overview.scenes.length)
})

test('chat receipts distinguish simulation, submission and save from tool completion', async () => {
  const { manuscriptResult } = await import('../src/modules/agent/manuscript-result.ts')
  const tool = {
    id: 'a',
    name: 'gw_action',
    detail: 'gw_narrative_propose',
    status: 'done' as const,
  }
  assert.equal(manuscriptResult([{ ...tool, detail: 'gw_narrative_review' }], false), '')
  assert.match(manuscriptResult([tool], false), /sem confirmação/)
  const receipt = (status: string) => ({
    ...tool,
    output: '{ "manuscriptStatus": "' + status + '", "summary": "…',
  })
  assert.match(manuscriptResult([receipt('validated')], false), /Simulação/)
  assert.match(manuscriptResult([receipt('proposed')], false), /Proposta/)
  assert.equal(
    manuscriptResult(
      [receipt('validated'), { ...receipt('saved'), detail: 'gw_narrative_save' }],
      false,
    ),
    'Manuscrito salvo',
  )
})

test('interactive compact exposes guarded direct edits and accepts the same candidate via gw_action', async (t) => {
  const { id, dir, save, connect } = await fixture(t)
  const { revision } = (await save(blue))!
  const { client, load, call } = await connect(true)
  const names = (await client.listTools()).tools.map((tool) => tool.name)
  assert.ok(names.length <= 12)
  for (const shared of ['gw_read_skill', 'gw_search_knowledge', 'gw_get_book_overview'])
    assert.ok(names.includes(shared))
  assert.ok(names.includes('gw_narrative_save'))
  assert.ok(!names.includes('gw_mutate_chapter'))
  const name = 'gw_narrative_propose'
  assert.equal((await load('gw_describe', { name })).invoke, name)
  assert.equal((await load('gw_describe', { name: 'gw_read_skill_reference' })).invoke, 'gw_action')
  const base = { bookId: id, revision, summary: 'Reescrever' }
  const args = { ...base, source: story, dryRun: true }
  assert.ok((await call(name, { ...args, bookId: 'outra-obra' })).isError)
  const check = await load(name, args)
  assert.equal(check.saved, false)
  assert.equal(check.candidateRevision, (await load('gw_action', { name, args })).candidateRevision)
  assert.equal((await readNarrative(dir)).source, blue)
  const saved = await load('gw_narrative_save', {
    ...base,
    candidateRevision: check.candidateRevision,
  })
  assert.equal(saved.saved, true)
  assert.equal((await readNarrative(dir)).revision, saved.revision)
})
