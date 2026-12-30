import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  compile,
  runtime,
  explore,
  addMilestone,
  readExit,
  formatExit,
  linkPassage,
  addChoiceRule,
} from '../narrative/index.ts'
const story = `@var pontos = 0
:: hall
+ Reler -> @call aula | | pontos += 1 | "Nota | extra" | effects-once
* Conversar -> @call aula | | | | mark-used
* Segredo -> @call aula
+ Sair -> fim | pontos >= 1
:: aula
+ Voltar -> @return
:: fim
@finish`
test('returning keeps, marks or hides choices, with independent effects and stable replay', () => {
  const game = runtime(compile(story))
  const path = [0, 0, 0, 0, 1, 0, 2, 0]
  const state = game.replay(path)
  assert.equal(state.vars.pontos, 1)
  assert.deepEqual(
    game.view(state).choices.map((c) => [c.enabled, c.marked]),
    [
      [true, false],
      [false, true],
      [false, false],
      [true, false],
    ],
  )
  assert.throws(() => game.choose(state, 1))
  assert.equal(game.view(game.start()).choices[1].enabled, true)
  assert.equal(game.view(game.start()).choices[3].enabled, false)
  assert.deepEqual(game.migrate(game.trace(path, 1), 1, 'hall'), state)
  assert.equal(game.replay([0, 0, 0]).arrival, 'Nota | extra')
  assert.equal(game.choose(state, 3).at, 'fim')
  assert.equal(explore(compile(story)).truncated, false)
  assert.throws(() => compile(story.replace('mark-used', 'effects-once')))
  assert.throws(() => compile(story.replace('effects-once', 'unknown')))
})
test('choice controls preserve notes, conditions and effect policy', () => {
  for (const line of story.split('\n').filter((l) => /^[+*]/.test(l)))
    assert.equal(formatExit(readExit(line)), line)
  const updated = addChoiceRule(story, 3, { mode: 'all', id: 'pontos', operator: '>=', raw: '0' })
  assert.equal(compile(updated).scenes[0].choices[0].effectsOnce, true)
  const linked = linkPassage(story, 'hall', 'fim', 'Basta', undefined, {
    once: true,
    markUsed: true,
  })
  assert.equal(compile(linked).scenes[0].choices.at(-1)?.markUsed, true)
})
test('editing a milestone preserves its identity, test and prose', () => {
  const next = addMilestone(
    story.replace(':: hall', '@goal visita | aula | Visitar | pontos >= 1\n:: hall'),
    'Aprender',
    ['aula', 'fim'],
    'visita',
  )
  assert.equal(
    next,
    story.replace(':: hall', '@goal visita | aula,fim | Aprender | pontos >= 1\n:: hall'),
  )
})
test('continuity rules can be added, changed and removed without touching the story', async () => {
  const { changeCheck, readCheck } = await import('../narrative/authoring.ts')
  const check = {
    target: 'aula',
    guard: 'pontos == 0 || pontos == 1',
    reason: 'Conferir pontos',
    reference: 'character:ana',
  }
  const first = changeCheck(story, check)
  const line = compile(first).expectations[0].line
  assert.deepEqual(readCheck(first, line), check)
  const updated = changeCheck(first, { ...check, guard: 'pontos >= 2' }, line)
  assert.ok(explore(compile(updated)).issues.some((i) => i.reason === check.reason))
  assert.equal(changeCheck(updated, null, line), story)
  assert.throws(() => changeCheck(first, null, 3))
  assert.throws(() => changeCheck(first, { ...check, reason: 'injetar\n@finish' }))
})
