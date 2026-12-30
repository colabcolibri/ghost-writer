import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { runtime, compile, explore } from '../narrative/index.ts'
import { example } from '../narrative/example.ts'
import { readNarrative, saveNarrative } from '../server/core/narrative.ts'
import { publish } from '../server/core/narrative-export.ts'

test('shared scenes keep route knowledge separate and choices keep stable indices', () => {
  const game = runtime(compile(example))
  const a = game.replay([0, 0]),
    b = game.replay([2])
  assert.equal(a.at, b.at)
  assert.match(game.view(a).text, /Helena/)
  assert.doesNotMatch(game.view(b).text, /Helena/)
  assert.throws(() => game.choose(b, 0))
  assert.equal(game.choose(b, 1).at, 'nevoa')
  assert.deepEqual(b, game.replay([2]))
  assert.deepEqual(a.fired, ['chuva'])
  assert.equal(game.view(a).choices[0].enabled, true)
  assert.equal(game.view(game.replay([1, 0])).choices[0].enabled, true)
})
test('finds a reproducible missing milestone and reports bounded coverage', () => {
  const story = compile(example),
    audit = explore(story)
  assert.deepEqual(audit.issues, [{ at: 'nevoa', reason: 'Marco ausente · segredo', path: [2, 1] }])
  assert.equal(audit.endings.length, 2)
  assert.equal(explore(story, 2).truncated, true)
})
test('distinguishes histories with equal values but different goals', () => {
  const story = compile(
    '@goal g | b | clue\n:: a\n+ skip -> c\n+ clue -> b\n:: b\n+ finish -> c\n:: c\n@finish',
  )
  assert.equal(explore(story).states, 4)
})
test('events cascade once, dice replay and nested conditions render', () => {
  const game = runtime(
    compile(`@var x = 0
@var y = false
@event first | y | x += 2
@event second | x >= 1 | y = true
:: a
@do x += d6
@if y
@if x >= 3
{{x}}
@end
@end
+ again -> a`),
  )
  const s = game.start(123)
  assert.deepEqual(s.fired, ['second', 'first'])
  assert.equal(game.view(s).text, String(s.vars.x))
  assert.deepEqual(game.choose(s, 0), game.replay([0], 123))
  assert.equal(game.replay([0], 123).fired.length, 2)
})
test('invalid sources fail with a line number', () => {
  for (const src of [
    ':: a\n+ x -> missing',
    ':: a\n@finish\n:: a\n@finish',
    ':: x\n@do v = 2\n@finish',
    ':: a\n{{unk}}\n@finish',
    ':: a\n@finish\n+ x -> a',
    ':: a\n@if true',
    '@var a = false\n:: b\n@do a += 1\n@finish',
    ':: a\n+ x -> a | globalThis.run()',
    '@var a = []\n:: b\n@finish',
  ])
    assert.throws(() => compile(src), /L\d+/)
})
test('dead ends, closed cycles and unlimited counters', () => {
  assert.ok(explore(compile(':: x\n+ loop -> x')).issues.length)
  assert.ok(
    explore(compile('@var p = false\n:: x\n+ loop -> x | p')).issues.some(
      (i) => i.reason === 'Sem saída',
    ),
  )
  assert.ok(explore(compile('@var x = 0\n:: a\n+ loop -> a | | x += 1'), 10).truncated)
})
test('competing writes cannot overwrite another author', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-narr-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const { revision } = await readNarrative(dir)
  const results = await Promise.all(
    ['incomplete', 'different'].map((s) => saveNarrative(dir, dir, s, revision)),
  )
  assert.equal(results.filter(Boolean).length, 1)
  const saved = results.find(Boolean)
  assert.ok(saved)
  assert.deepEqual(await readNarrative(dir), { source: saved.source, revision: saved.revision })
})
test('export isolates manuscript markup and numbers destinations', async () => {
  const source = example.replace('O mar', '</script><img src=x> O mar')
  const html = await publish(source, '<img>')
  assert.equal(html.match(/<\/script>/g)?.length, 1)
  assert.ok(!html.includes('<img'))
  const proof = await publish(source, 'Title', true)
  assert.match(proof, /Ajudar Helena → 2/)
  assert.ok(!proof.includes('<img'))
})
test('one-use choices, references and quoted operators survive execution', () => {
  const story = compile(`@var a = 1
@var b = 2
@var text = ""
@goal g | b | hidden | a < 0
@test route | 12 | 0,1 | b
:: a
* collect -> a | a < $b | a += $b; text = "a;b|c && d"
+ finish -> b | text == "a;b|c && d"
:: b
@finish`)
  const engine = runtime(story)
  assert.deepEqual(
    engine.view(engine.replay([0])).choices.map((c) => c.enabled),
    [false, true],
  )
  assert.equal(explore(story).scenarios[0].ok, true)
  assert.equal(engine.replay([0]).vars.a, 3)
})
test('a one-use loop cannot be repeated and is not merged with entry', () => {
  const book = compile(':: a\n* once -> a')
  assert.equal(explore(book).states, 2)
  assert.throws(() => runtime(book).replay([0, 0]))
})
test('100 passages, 3 acts, 30 values, 5 endings with replay witnesses', async () => {
  const { readFile } = await import('node:fs/promises')
  const story = compile(
    await readFile(new URL('../examples/os-nomes-do-mar.ghost', import.meta.url), 'utf8'),
  )
  const audit = explore(story, 1500)
  assert.equal(story.scenes.length, 100)
  assert.equal(Object.keys(story.initial).length, 30)
  assert.equal(audit.truncated, false)
  assert.deepEqual(audit.unseen, [])
  assert.deepEqual(audit.issues, [])
  assert.equal(audit.endings.length, 5)
  for (const id of audit.endings) {
    const state = runtime(story).replay(audit.routes[id])
    assert.equal(state.at, id)
    if (id === 'nomes') assert.equal(state.vars.marca, 3)
  }
})
test('all presets have playable outcomes', async () => {
  const { templates } = await import('../narrative/presets.ts')
  for (const template of Object.values(templates)) {
    const audit = explore(compile(template))
    assert.equal(audit.truncated, false)
    assert.deepEqual(audit.issues, [])
    assert.ok(audit.endings.length >= 2)
    assert.ok(audit.scenarios.every((s) => s.ok))
  }
})

test('scoped MCP audits and replays only the selected book', async (t) => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js')
  const { createBook } = await import('../server/core/book-service.ts')
  const { createGhostWriterMcpServer } = await import('../server/mcp/create-server.ts')
  const { resolveMcpBookScope } = await import('../server/mcp/scope-guard.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-narr-scope-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Ilha', format: 'interactive' })
  const other = await createBook(root, { title: 'Arquivo' })
  const dir = path.join(root, id)
  await saveNarrative(dir, dir, example, (await readNarrative(dir)).revision)
  const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, id))
  const client = new Client({ name: 'narrative-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const call = (bookId: string, mode: string) =>
      client.callTool({ name: 'gw_narrative', arguments: { bookId, mode, path: [0, 0, 0] } })
    assert.match(JSON.stringify((await call(id, 'audit')).content), /Marco ausente/)
    assert.match(JSON.stringify((await call(id, 'play')).content), /amanhecer/)
    assert.equal((await call(other.id, 'source')).isError, true)
    const { revision } = await readNarrative(dir)
    const propose = (bookId: string) =>
      client.callTool({
        name: 'gw_narrative_propose',
        arguments: { bookId, revision, source: example + '\n', summary: 'Test' },
      })
    assert.equal((await propose(other.id)).isError, true)
    assert.ok(!(await propose(id)).isError)
    assert.equal((await readNarrative(dir)).revision, revision)
  } finally {
    await client.close()
    await server.close()
  }
})
test('numeric failure leaves entry state intact', () => {
  const game = runtime(compile('@var x = 1e308\n:: a\n* go -> a | | x += 1e308'))
  const before = game.start()
  assert.throws(() => game.choose(before, 0), /overflow/)
  assert.deepEqual(before, game.start())
})
test('continuity rules flag concrete routes without leaking editorial facts to the reader', async () => {
  const source = example.replace(
    ':: cais',
    '@expect torre | chave || helena.confianca > 0 | Descoberta antecipada | canon:editorial-private\n:: cais',
  )
  const audit = explore(compile(source))
  assert.deepEqual(audit.issues.find((i) => i.at === 'torre')?.path, [2])
  assert.doesNotMatch(await publish(source, 'Test'), /editorial-private|Descoberta antecipada/)
})

test('nested calls resume without repeating entry, preserving globals and isolating locals', async () => {
  const source = `@var visits = 0
@local x = 1
:: base
@do visits += 1
+ shop -> @call shop | | x = 9
+ done -> end | visits == 2 && x == 9
:: shop
@do x += 2
+ help -> @call help
+ exit -> @return
:: help
+ exit -> @return | | visits += 1; x = 0
:: end
@finish`
  const game = runtime(compile(source))
  const shop = game.replay([0])
  assert.equal(shop.vars.x, 3)
  const help = game.choose(shop, 0)
  assert.equal(help.vars.x, 1)
  const back = game.choose(help, 0)
  assert.equal(back.vars.x, 3)
  const base = game.choose(back, 1)
  assert.equal(base.at, 'base')
  assert.deepEqual(base.vars, { visits: 2, x: 9 })
  assert.equal(shop.stack.length, 1)
  assert.equal(help.stack.length, 2)
  assert.deepEqual(game.choose(base, 1), game.replay([0, 0, 0, 1, 1]))
  assert.match(await publish(source, 'Shop', true), /retorne à última seção/)
})
test('audit distinguishes equal states with different return addresses and guards runaway calls', () => {
  const story = compile(`:: a
+ visit -> @call common
+ elsewhere -> b
:: b
+ visit -> @call common
:: common
+ back -> @return`)
  assert.equal(explore(story).states, 4)
  assert.throws(() => compile(':: a\n+ missing -> @call nowhere'))
  assert.throws(() => runtime(compile(':: a\n+ return -> @return')).replay([0]))
  const loop = explore(compile(':: a\n+ again -> @call a'))
  assert.equal(loop.states, 65)
  assert.ok(loop.issues.some((i) => i.reason.includes('64')))
})
test('sets, recurring triggers and assertions on final state', () => {
  const source = `@set bag = []
@var tick = 0
@every clock | tick < 3 | tick += 1
@test ok | 1 | 0,1 | end | bag == [] && tick == 3
@test bad | 1 | 0,1 | end | bag has "coin"
:: a
+ take -> a | bag lacks "coin" | bag += "coin"; bag += "coin"
+ spend -> end | bag has "coin" | bag -= "coin"
:: end
@finish`
  const story = compile(source)
  const game = runtime(story)
  assert.deepEqual(game.replay([0]).vars.bag, ['coin'])
  assert.deepEqual(game.replay([0, 1]).vars.bag, [])
  assert.deepEqual(
    explore(story).scenarios.map((t) => t.ok),
    [true, false],
  )
  assert.throws(() => compile(source.replace('bag += "coin"', 'bag += 1')))
})
test('portable trace accepts reordered choices and rejects ambiguity and missing routes', () => {
  const game = runtime(compile(example))
  const trace = game.trace([0, 0, 0], 1)
  const extra = example.replace('+ Ajudar Helena', '+ Ir -> nevoa\n+ Ajudar Helena')
  assert.deepEqual(runtime(compile(extra)).migrate(trace, 1, 'amanhecer').path, [1, 0, 0])
  assert.throws(() =>
    runtime(
      compile(example.replace('+ Ajudar Helena', '+ Ajudar Helena -> helena\n+ Ajudar Helena')),
    ).migrate(trace, 1, 'amanhecer'),
  )
  assert.throws(() => game.migrate(trace, 1, 'cais'))
})
test('narrative media stays local and offline and is isolated from editorial notes', async () => {
  const { templates } = await import('../narrative/presets.ts')
  const html = await publish(templates.shop, 'Shop')
  assert.match(html, /data:image\/png;base64,/)
  assert.doesNotMatch(html, /Uma travessia entre duas margens/)
  assert.throws(() => compile('@art ../private.png\n' + example))
  assert.throws(() => compile('@audio track.js\n' + example))
})
test('revisions detect state regressions and simulation runs are reproducible', async () => {
  const { compareRevisions, simulate } = await import('../narrative/regression.ts')
  const changed = compareRevisions(example, example.replace('+= 1', '+= 2'))
  assert.ok(changed.routes.some((r) => r.vars.includes('helena.confianca')))
  const story = compile(example)
  const runs = simulate(story, 5)
  assert.equal(runs.runs.length, 24)
  for (const trial of runs.runs)
    assert.equal(runtime(story).replay(trial.path, trial.seed).at, trial.at)
})
test('a pending proposal cannot replace the book or another proposal', async (t) => {
  const { proposeNarrative, proposalFor, dismissProposal } =
    await import('../server/core/narrative.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-proposal-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { revision } = await readNarrative(root)
  const id = await proposeNarrative(root, root, example, revision, 'sample')
  assert.equal((await readNarrative(root)).source, '')
  await assert.rejects(proposeNarrative(root, root, example, revision, 'other'))
  assert.equal((await proposalFor(root)).id, id)
  assert.equal(await dismissProposal(root, root, 'wrong'), false)
  assert.equal(await dismissProposal(root, root, id), true)
  assert.equal(await proposalFor(root), null)
})
test('nested logical groups, negation, quoted punctuation and bounded parsing', () => {
  const source = `@var x = 1
@var y = false
@var label = "(a || b)!"
:: a
+ yes -> end | !(x < 0 || (y && x != 2)) && label == "(a || b)!"
+ no -> end | !(x == 1 || !y)
:: end
@finish`
  const game = runtime(compile(source))
  assert.deepEqual(
    game.view(game.start()).choices.map((c) => c.enabled),
    [true, false],
  )
  assert.throws(() => compile(source.replace('!(x <', '!((x <')))
  assert.throws(() => compile(source.replace('!(x <', '!'.repeat(100) + '(x <')))
})
test('new game carries only explicitly declared values and keeps replay deterministic', () => {
  const story = compile(`@var clue = false
@var cost = 0
@legacy clue
:: a
+ find -> b | | clue = true; cost += 1
+ remember -> b | clue
:: b
@finish`)
  const engine = runtime(story)
  assert.throws(() => engine.replay([1]))
  const first = engine.replay([0])
  const next = engine.replay([1], 2, first.vars)
  assert.deepEqual(next.vars, { clue: true, cost: 0 })
  assert.throws(() => engine.start(2, { clue: 'yes' }))
})
test('visual choice editing preserves quoted delimiters and neighboring passages', async () => {
  const { formatExit, readExit, sections, replaceRegion } =
    await import('../narrative/authoring.ts')
  const line = '* A -> @call b | item == "a|b" || x | y = "a;b"'
  assert.equal(formatExit(readExit(line)), line)
  const source = ':: a\r\n' + line + '\r\n:: b\r\n@finish'
  assert.equal(sections(source).length, 2)
  assert.equal(replaceRegion(source, 1, 2, ['@finish']), ':: a\r\n@finish\r\n:: b\r\n@finish')
})
test('symbolic checks distinguish impossible conjunctions from possible alternatives', () => {
  const story = compile(`@var x = 1
@var extra = 2
@set bag = []
:: a
+ blocked -> b | x >= 2 && x < 2
+ allowed -> b | x > 2 && x < 2 || x == 1 | x += $extra
+ impossible -> b | bag has "a" && bag lacks "a"
:: b
@finish`)
  const r = explore(story)
  assert.deepEqual(r.contradictions, ['a · L5', 'a · L7'])
  assert.deepEqual(r.dependencies.extra, { read: ['a'], write: [] })
  assert.deepEqual(r.dependencies.x, { read: ['a'], write: ['a'] })
})
test('nested variations preserve prose blocks and their original spans', async () => {
  const { proseGroups } = await import('../narrative/authoring.ts')
  const groups = proseGroups(['A', 'B', '@if x', 'C', '@if y', 'D', '@end', '@end', '+ exit -> b'])
  assert.deepEqual(
    groups.map((g) => g.kind),
    ['text', 'if', 'text', 'if', 'text', 'end', 'end'],
  )
  assert.equal(groups[0].end, 2)
  assert.equal(groups[0].text, 'A\nB')
})
test('hosted export isolates story data and requires the reader configuration', async () => {
  const { narrativeReaderEntries } = await import('../server/core/reader-exporter.ts')
  const files = narrativeReaderEntries('private-scene')
  assert.deepEqual(
    files.filter((f) => String(f.data).includes('private-scene')).map((f) => f.path),
    ['data/story.html'],
  )
  assert.match(
    String(files.find((f) => f.path === 'server.mjs')?.data),
    /Configure READER_ACCESS_CODE/,
  )
})
test('art and audio are embedded only when requested and missing assets fail export', async (t) => {
  const { writeFile, mkdir } = await import('node:fs/promises')
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-art-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await mkdir(path.join(dir, 'assets'))
  await writeFile(path.join(dir, 'assets', 'audio.mp3'), 'audio')
  await writeFile(path.join(dir, 'assets', 'picture.webp'), 'image')
  const html = await publish(
    '@audio audio.mp3\n:: intro\n@art picture.webp\n@finish',
    'Story',
    false,
    dir,
  )
  assert.match(html, /data:audio\/mpeg;base64,YXVkaW8=/)
  assert.match(html, /data:image\/webp;base64,aW1hZ2U=/)
  await assert.rejects(publish('@art missing.png\n' + example, 'Offline', false, dir))
})

test('effect lists accept mixed separators and preserve JSON strings, arrays and choice notes', () => {
  const script = String.raw`@var ouviu_jonas = false
@var nivel = 2
@var depois = 0
@var resposta = ""
@set diario = []
@set aliados = []
@event escuta | ouviu_jonas | nivel += 1, depois = $nivel
@every volta | ouviu_jonas | nivel += 2, aliados += "Jonas, Âmbar"
:: inicio
@do aliados = ["A", "B, C"], diario = ["x;y", "um, dois"]; nivel += 1
+ Ouvir, esperar -> patio | !ouviu_jonas || nivel > 2 | ouviu_jonas = true, diario += "escuta_sem_forcar"; resposta = "ele disse \"sim, talvez\"; a | b, nivel = 9" | "Ouça, espere; {{nivel}}"
:: patio
@finish`
  const story = compile(script)
  const game = runtime(story)
  const state = game.replay([0])
  assert.deepEqual(state.vars, {
    ouviu_jonas: true,
    nivel: 6,
    depois: 4,
    resposta: 'ele disse "sim, talvez"; a | b, nivel = 9',
    diario: ['x;y', 'um, dois', 'escuta_sem_forcar'],
    aliados: ['A', 'B, C', 'Jonas, Âmbar'],
  })
  assert.equal(game.view(state).arrival, 'Ouça, espere; 6')
  const canonical = script.replace('true, diario', 'true; diario')
  assert.deepEqual(compile(canonical), story)
})

test('malformed compound effects fail on their own line before a story can run', () => {
  const prefix = '@var x = 0\n@set diario = []\n:: inicio\n@do '
  for (const effects of [
    'x = 1,',
    ', x = 1',
    'x = 1,, x += 2',
    'x = 1,; x += 2',
    'x = 1,0',
    'x = 1, diario += false',
    'x = 1, desconhecida = 2',
    'diario = ["um", "dois", x += 1',
  ]) assert.throws(() => compile(prefix + effects + '\n@finish'), /^Error: L4 · /)
})
