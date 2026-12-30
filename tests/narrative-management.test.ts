import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile, symlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  compile,
  inspectRoutes,
  storyTree,
  runtime,
  setPlot,
  addMilestone,
  removeMilestone,
  newPassage,
  linkPassage,
  deletePassage,
  insertTest,
} from '../narrative/index.ts'
import { templates } from '../narrative/presets.ts'
import { readNarrative, saveNarrative } from '../server/core/narrative.ts'
import { reviewBoard, updateReview } from '../server/core/narrative-board.ts'
import { versions, historicalSource } from '../server/core/narrative-history.ts'

async function fixture(t: TestContext) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-mgmt-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  async function save(source: string) {
    const result = await saveNarrative(dir, dir, source, (await readNarrative(dir)).revision)
    assert.ok(result)
    return result
  }
  return { dir, save }
}
test('real return witnesses include each caller and revisited scenes', () => {
  const story = compile(templates.shop)
  const report = inspectRoutes(story, 27)
  const engine = runtime(story)
  assert.deepEqual(
    report.edges
      .filter((e) => e.kind === 'return')
      .map((e) => e.to)
      .sort(),
    ['cais', 'ponte'],
  )
  for (const edge of report.edges) {
    assert.ok(edge.path)
    assert.equal(engine.replay(edge.path, 27).at, edge.to)
    assert.equal(engine.replay(edge.path.slice(0, -1), 27).at, edge.from)
    assert.equal(edge.path.at(-1), edge.index)
  }
  assert.deepEqual(engine.itinerary([0, 0, 1, 2], 27), ['cais', 'loja', 'loja', 'cais', 'barco'])
})
test('tree covers 100 passages once and keeps cycle links, disconnected passages and unobserved choices', async () => {
  const source = await readFile(
    new URL('../examples/os-nomes-do-mar.ghost', import.meta.url),
    'utf8',
  )
  const story = compile(source + '\n:: extra\n+ loop -> extra')
  const report = inspectRoutes(story)
  const tree = storyTree(story, report.edges)
  assert.equal(tree.parent.size + tree.roots.length, 101)
  assert.ok(tree.roots.includes('extra'))
  assert.equal(tree.outgoing.get('extra')?.[0].path, undefined)
  assert.equal([...tree.outgoing.values()].flat().length, report.edges.length)
  for (const scene of story.scenes) {
    let id = scene.id
    for (let i = 0; tree.parent.has(id); i++) {
      assert.ok(i < 101)
      id = tree.parent.get(id)!.from
    }
    assert.ok(tree.roots.includes(id))
  }
  assert.ok(inspectRoutes(story, 1, 2).truncated)
})
test('authoring links, duplicates, protects references and records assertions after variable declarations', () => {
  const copy = newPassage(templates.shop, 'Cópia', 'loja')
  assert.equal(compile(copy.source).scenes.at(-1)?.choices.length, 2)
  const next = newPassage(copy.source, 'Cópia')
  assert.notEqual(copy.id, next.id)
  const linked = linkPassage(next.source, 'barco', next.id, 'Descer')
  const story = compile(linked)
  assert.equal(runtime(story).replay([0, 0, 1, 2, 0]).at, next.id)
  assert.throws(() => deletePassage(linked, next.id))
  assert.throws(() => deletePassage(linked, 'cais'))
  assert.throws(() => deletePassage('@goal g | b | X\n:: a\n@finish\n:: b\n@finish', 'b'))
  assert.equal(compile(deletePassage(linked, copy.id)).scenes.length, 6)
  const withTest = insertTest(
    templates.shop,
    '@test bilhete | 1 | 0,0,1,2 | barco | bilhete == true && moedas == 1',
  )
  assert.ok(inspectRoutes(compile(withTest)).scenarios.every((t) => t.ok))
})
test('review compares source and board under lock, persists notes, invalidates scene and global rule edits', async (t) => {
  const { dir, save } = await fixture(t)
  const { revision } = await save(templates.shop)
  const board = await reviewBoard(dir, compile(templates.shop))
  const input = {
    revision,
    version: board.version,
    stage: 'approved',
    note: 'Verificar custo',
    id: 'loja',
  }
  const outcomes = await Promise.all([updateReview(dir, dir, input), updateReview(dir, dir, input)])
  assert.equal(outcomes.filter(Boolean).length, 1)
  const saved = await reviewBoard(dir, compile('@plot novo\n' + templates.shop))
  assert.equal(saved.items.loja.stale, false)
  assert.equal(saved.items.loja.note, input.note)
  for (const source of [
    templates.shop.replace('São duas', 'Custam duas'),
    templates.shop.replace('moedas = 3', 'moedas = 4'),
  ]) {
    await save(source)
    assert.ok((await reviewBoard(dir, compile(source))).items.loja.stale)
    assert.equal(await updateReview(dir, dir, { ...input, version: saved.version }), null)
  }
  await assert.rejects(updateReview(dir, dir, { ...input, note: 'x'.repeat(4001) }))
})
test('history stores replaced text, including invalid drafts, rejects tampering and stale writes', async (t) => {
  const { dir, save } = await fixture(t)
  const first = await save(':: broken')
  const second = await save(templates.classic)
  assert.equal(await saveNarrative(dir, dir, 'bad', first.revision), null)
  assert.equal((await versions(dir)).length, 1)
  assert.equal(await historicalSource(dir, first.revision), first.source)
  await save(first.source)
  assert.equal(await historicalSource(dir, second.revision), templates.classic)
  await assert.rejects(historicalSource(dir, '../../file'))
  const base = path.join(dir, '.narrative-versions')
  await writeFile(
    path.join(base, first.revision + '.gz'),
    await readFile(path.join(base, second.revision + '.gz')),
  )
  await assert.rejects(historicalSource(dir, first.revision), /corrompida/)
})
test('history rejects symlinked storage without replacing source', async (t) => {
  const { dir, save } = await fixture(t)
  await save(templates.shop)
  await symlink(dir, path.join(dir, '.narrative-versions'))
  await assert.rejects(save('broken'))
  assert.equal((await readNarrative(dir)).source, templates.shop)
})

test('guided variables and choice rules preserve guard grouping, inventory literals, types and prior effects', async () => {
  const { addVariable, addChoiceRule } = await import('../narrative/index.ts')
  let source = addVariable(templates.classic, 'moedas', 2)
  source = addVariable(source, 'bolsa', [])
  source = addVariable(source, 'livre', false)
  const append = (id: string, mode: 'all' | 'any' | 'effect', operator: string, raw: string) => {
    source = addChoiceRule(source, compile(source).scenes[0].choices[0].line, {
      id,
      mode,
      operator,
      raw,
    })
  }
  append('moedas', 'all', '>=', '2')
  append('livre', 'any', '==', 'true')
  append('bolsa', 'all', 'lacks', 'a | b; "c"')
  append('moedas', 'effect', '-=', '2')
  append('bolsa', 'effect', '+=', 'a | b; "c"')
  const engine = runtime(compile(source))
  const state = engine.replay([0, 0])
  assert.equal(state.vars.moedas, 0)
  assert.deepEqual(state.vars.bolsa, ['a | b; "c"'])
  assert.equal(engine.view(state).choices[0].enabled, false)
  assert.throws(() => append('livre', 'effect', '+=', '1'))
  assert.throws(() => append('moedas', 'all', '>=', 'bad'))
  assert.throws(() => addVariable(source, 'moedas', 1))
})

test('the audit retains valid siblings after an arithmetic failure and paper refuses the incomplete route', async () => {
  const story = compile(
    '@var p = 1e308\n:: a\n+ Overflow -> b | | p += 1e308\n+ Continue -> b\n:: b\n@finish',
  )
  const report = inspectRoutes(story)
  assert.deepEqual(report.routes.b, [1])
  assert.deepEqual(report.untested, [3])
  assert.match(report.issues[0].reason, /overflow/)
  const { paperEdition } = await import('../narrative/index.ts')
  assert.throws(() => paperEdition(story), /overflow/)
})
test('concurrent draft recovery isolates books, retains legacy drafts and protects newer tab edits', async () => {
  const { draftsFor, removeIfUnchanged } = await import('../src/modules/narrative/drafts.ts')
  const data: Record<string, string> = {}
  const storage = Object.assign(data, {
    getItem: (key: string) => data[key],
    removeItem: (key: string) => delete data[key],
  }) as unknown as Storage
  data.a = JSON.stringify({ source: 'legacy' })
  data['a:1'] = JSON.stringify({ source: 'first', time: 4 })
  data['a:2'] = JSON.stringify({ source: 'second', time: 5 })
  data['a:3'] = '{'
  data.ab = data.a
  const { drafts, damaged } = draftsFor(storage, 'a', 'saved')
  assert.ok(damaged)
  assert.deepEqual(
    drafts.map((d) => d.source),
    ['second', 'first', 'legacy'],
  )
  data['a:2'] = JSON.stringify({ source: 'changed', time: 6 })
  for (const d of drafts) removeIfUnchanged(storage, d)
  assert.deepEqual(
    draftsFor(storage, 'a', 'saved').drafts.map((d) => d.source),
    ['changed'],
  )
})

test('visual plot edits preserve scene text, other rules and the paths used to check milestones', () => {
  const base =
    '@lang en\r\n@plot Old\r\n@var key = false\r\n' + templates.classic.replaceAll('\n', '\r\n')
  const planned = setPlot(base, 'Um plano\nAto dois')
  const story = compile(planned)
  assert.deepEqual(story.plot, ['Um plano', 'Ato dois'])
  assert.equal(planned.slice(planned.indexOf('::')), base.slice(base.indexOf('::')))
  assert.equal(story.lang, 'en')
  assert.deepEqual(story.initial, { key: false })
  assert.ok(!planned.includes('Old'))
  assert.ok(!planned.replaceAll('\r\n', '').includes('\n'))
  const withOne = addMilestone(planned, 'Ver a mala', ['mala'])
  const withTwo = addMilestone(withOne, 'Chegar a algum final', ['viagem', 'espera'])
  const report = inspectRoutes(compile(withTwo), 1)
  assert.ok(report.issues.some((i) => i.reason === 'Marco ausente · m1'))
  assert.ok(!report.issues.some((i) => i.reason === 'Marco ausente · m2'))
  assert.equal(removeMilestone(withTwo, 'm2'), withOne)
  assert.throws(() => addMilestone(planned, 'Title', ['unknown']))
  assert.throws(() => addMilestone(planned, 'Title | key', ['mala']))
  assert.throws(() => addMilestone(planned, 'Title', []))
  assert.throws(() => removeMilestone(planned, 'missing'))
})

test('accepting a proposal archives the original and never consumes a different proposal', async (t) => {
  const { proposeNarrative, proposalFor, acceptProposal } =
    await import('../server/core/narrative.ts')
  const { dir, save } = await fixture(t)
  const base = await save('original')
  const id = await proposeNarrative(dir, dir, 'next', base.revision, 'edit')
  assert.equal(await acceptProposal(dir, dir, 'wrong', base.revision), null)
  assert.equal((await readNarrative(dir)).source, 'original')
  assert.equal((await acceptProposal(dir, dir, id, base.revision))?.source, 'next')
  assert.equal(await proposalFor(dir), null)
  assert.equal(await historicalSource(dir, base.revision), 'original')
  const next = await readNarrative(dir)
  const other = await proposeNarrative(dir, dir, 'later', next.revision, 'edit')
  const changed = await save('local')
  for (const rev of [next.revision, changed.revision])
    assert.equal(await acceptProposal(dir, dir, other, rev), null)
  assert.equal((await proposalFor(dir)).id, other)
  assert.equal((await readNarrative(dir)).source, 'local')
  const applied = await save('later')
  assert.ok(await acceptProposal(dir, dir, other, applied.revision))
  assert.equal(await proposalFor(dir), null)
})

test('recovery resumes only this tab and the current base, keeping proposals separate', async () => {
  const { resumableDraft } = await import('../src/modules/narrative/drafts.ts')
  const copy = { key: 'tab', revision: 'r', time: 1, source: 'text' }
  const copies = [{ ...copy, key: 'other' }, copy]
  assert.equal(resumableDraft(copies, 'tab', 'r'), copy)
  assert.equal(resumableDraft(copies, null, 'r'), undefined)
  assert.equal(resumableDraft(copies, 'tab', 'new'), undefined)
  assert.equal(resumableDraft(copies, 'tab', 'r', 'text'), undefined)
  assert.equal(
    resumableDraft([{ ...copy, proposalId: 'id' }], 'tab', 'r', 'text')?.proposalId,
    'id',
  )
})

test('accepting author edits archives the base and resolves only the matching proposal', async (t) => {
  const { proposeNarrative, proposalFor, acceptProposal } =
    await import('../server/core/narrative.ts')
  const { dir, save } = await fixture(t)
  const base = await save('original')
  const id = await proposeNarrative(dir, dir, 'suggestion', base.revision, 'edit')
  assert.equal(await acceptProposal(dir, dir, id, 'stale', 'author edit'), null)
  assert.equal((await proposalFor(dir)).id, id)
  assert.equal(
    (await acceptProposal(dir, dir, id, base.revision, 'author edit'))?.source,
    'author edit',
  )
  assert.equal(await historicalSource(dir, base.revision), 'original')
  assert.equal(await proposalFor(dir), null)
})
