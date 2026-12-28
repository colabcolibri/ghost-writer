import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {
  upsertByokProvider,
  upsertByokModelProfile,
  writePersistedAgentPrefs,
  readPersistedAgentPrefs,
} from '@ghost/engine'
import { createBook, saveChapter } from '../server/core/book-service.ts'
import { editorialReview } from '../server/core/editorial-review.ts'
import { planReview } from '../server/core/review-planner.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'

async function setup(t: import('node:test').TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-triage-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Test' })
  await saveChapter(root, id, 'cap-01', 'A'.repeat(20000) + 'PRIVATE-MIDDLE' + 'B'.repeat(20000))
  await saveChapter(root, id, 'cap-02', 'Later', { title: 'B' })
  const { snapshot } = await editorialReview(root, { bookId: id })
  const signal = new AbortController().signal
  return { root, id, signal, snapshot }
}
const answer = (choice = 'voice', confidence = 0.89) => ({
  mode: 'generative-emulated' as const,
  model: 'test',
  durationMs: 1,
  usage: {},
  providerId: 'test',
  transport: 'cli' as const,
  answers: {
    lens: { name: 'lens', type: 'choice' as const, selectedOption: choice, confidence },
    item: { name: 'item', type: 'choice' as const, selectedOption: '1', confidence },
  },
})

test('native decision profile uses the Core transport once with an isolated home and bounded input', async (t) => {
  const { root, id, signal, snapshot } = await setup(t)
  const orig = process.env.GW_HOME_DIR
  process.env.GW_HOME_DIR = path.join(root, '.gw')
  t.after(() => {
    if (orig === undefined) delete process.env.GW_HOME_DIR
    else process.env.GW_HOME_DIR = orig
  })
  const { provider } = await upsertByokProvider({
    name: 'Stub',
    protocol: 'openai-responses',
    baseUrl: 'https://example.invalid/v1',
    apiKey: 'stub-key',
  })
  const { model } = await upsertByokModelProfile({
    credentialId: provider.id,
    modelId: 'test',
    label: 'Test',
    protocol: 'openai-decisions',
    supportsTools: false,
    supportsTemperature: false,
  })
  await writePersistedAgentPrefs({ roleOverrides: { decider: { providerId: model.profileId } } })
  assert.equal((await readPersistedAgentPrefs()).roleOverrides?.decider?.providerId, model.profileId)
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      answers: [
        { name: 'lens', choice: 'continuity', confidence: 0.9 },
        { name: 'item', choice: '1', confidence: 0.9 },
      ],
      usage: { input_tokens: 135 },
    }),
  )
  const plan = await planReview(root, id, { snapshot }, signal)
  assert.equal(plan.source, 'decisions-api')
  assert.equal(fetchMock.mock.callCount(), 1)
  const [url, opts] = fetchMock.mock.calls[0].arguments
  assert.match(String(url), /\/decisions$/)
  assert.ok(JSON.parse(opts.body).input.length <= 4000)
  assert.doesNotMatch(opts.body, /PRIVATE-MIDDLE/)
  assert.equal(plan.inputTokens, 135)
  assert.equal(plan.outputTokens, 0)
  assert.deepEqual(plan.targets, ['cap-02'])
  await writePersistedAgentPrefs({ roleOverrides: { decider: null } })
  assert.equal((await readPersistedAgentPrefs()).roleOverrides?.decider, undefined)
})

test('invalid, weak, unavailable and cancelled evaluations never execute arbitrary choices', async (t) => {
  const { root, id, signal, snapshot } = await setup(t)
  const run = (evaluate: Parameters<typeof planReview>[4]) =>
    planReview(root, id, { snapshot }, signal, evaluate)
  assert.equal((await run(async () => answer('escape'))).reason, 'uncertain')
  assert.equal((await run(async () => answer('voice', 0.15))).reason, 'uncertain')
  assert.equal((await run(async () => answer('none'))).lens, null)
  assert.equal(
    (
      await run(async () => {
        throw Error('offline')
      })
    ).reason,
    'unavailable',
  )
  await assert.rejects(planReview(root, id, { snapshot, input: 'untrusted' }, signal))
  await assert.rejects(planReview(root, id, { snapshot }, AbortSignal.abort()))
})

test('only one request runs and edits invalidate the in-flight answer', async (t) => {
  const { root, id, signal, snapshot } = await setup(t)
  const started = Promise.withResolvers<void>(),
    finish = Promise.withResolvers<void>()
  const pending = planReview(root, id, { snapshot }, signal, async () => {
    started.resolve()
    await finish.promise
    return answer()
  })
  await started.promise
  try {
    assert.equal((await planReview(root, id, { snapshot }, signal, async () => answer())).reason, 'busy')
    await saveChapter(root, id, 'cap-01', 'changed')
  } finally {
    finish.resolve()
  }
  assert.equal((await pending).reason, 'changed')
  assert.equal(
    (await planReview(root, id, { snapshot }, signal, async () => answer())).reason,
    'changed',
  )
})

test('collection comparison keeps the two selected volumes in order', async (t) => {
  const { root, signal } = await setup(t)
  const { id } = await createCollection(root, { title: 'Series' })
  const { bookId } = await addTomeToCollection(root, id, { title: 'One' })
  const second = await addTomeToCollection(root, id, { title: 'Two' })
  await saveChapter(root, bookId, 'cap-01', 'X'.repeat(2000) + 'first')
  await saveChapter(root, second.bookId, 'cap-01', 'second')
  const query = { scope: 'collection' as const, compare: [bookId, second.bookId] }
  const { snapshot } = await editorialReview(root, { bookId, ...query })
  const result = await planReview(root, bookId, { snapshot, ...query }, signal, async ({ spec }) => {
    assert.equal(spec.questions.length, 1)
    assert.match(spec.input, /first/)
    assert.doesNotMatch(spec.input, /X{321}/)
    return answer()
  })
  assert.equal(result.source, 'generative-emulated')
  assert.deepEqual(result.targets, query.compare)
})

test('six million manuscript characters stay out of decision input and stale scope is refused', async (t) => {
  const { root, id, signal } = await setup(t)
  const { resolveBookLocation } = await import('../server/core/book-service.ts')
  const { readFile, writeFile } = await import('node:fs/promises')
  const { bookDir } = await resolveBookLocation(root, id)
  const file = path.join(bookDir, 'book.json')
  const meta = JSON.parse(await readFile(file, 'utf8'))
  const template = meta.chapters.find((c) => c.id === 'cap-01')
  const body = 'a passage '.repeat(6000)
  meta.chapters = Array.from({ length: 100 }, (_, i) => ({
    ...template,
    id: 'unit-' + i,
    file: 'chapters/u' + i + '.md',
    title: 'Unit ' + i,
    order: i,
  }))
  for (const chapter of meta.chapters) await writeFile(path.join(bookDir, chapter.file), body)
  await writeFile(file, JSON.stringify(meta))
  const report = await editorialReview(root, { bookId: id })
  assert.equal(report.count, 100)
  assert.equal(report.words, 1200000)
  const { snapshot } = report
  const result = await planReview(
    root,
    id,
    { snapshot, focusId: 'unit-4' },
    signal,
    async ({ spec }) => {
      assert.equal(spec.questions.length, 1)
      assert.doesNotMatch(spec.input, /a passage|Unit 3/)
      return answer()
    },
  )
  assert.equal(result.source, 'generative-emulated')
  assert.ok(result.inputChars > 0 && result.inputChars <= 4000)
  assert.deepEqual(result.targets, ['unit-4'])
  await assert.rejects(
    planReview(root, id, { snapshot, focusId: 'unit-51' }, signal, async () => answer()),
  )
  console.log({
    manuscriptChars: body.length * meta.chapters.length,
    decisionEvidenceChars: result.inputChars,
  })
})
