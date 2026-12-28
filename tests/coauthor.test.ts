import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createBook, saveChapter } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'
import { locateMemory, readPreferences, savePreference } from '../server/core/author-memory.ts'
import { editorialMemory } from '../server/core/editorial-memory.ts'
import { editorialReview } from '../server/core/editorial-review.ts'
import { composeTurn, turnContext } from '../server/core/coauthor-harness.ts'
import { editSkill, skillDetails } from '../server/core/coauthor-skills.ts'

async function setup(t: import('node:test').TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'coauthor-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createCollection(root, { title: 'Cartas' })
  const a = await addTomeToCollection(root, id, { title: 'One' })
  const b = await addTomeToCollection(root, id, { title: 'Two' })
  return { root, bookId: a.bookId, other: b.bookId }
}

test('library, collection, book, part and chapter notes use server-derived scopes and stale edits fail', async (t) => {
  const { root, bookId, other } = await setup(t)
  const context = { bookId, chapterId: 'cap-01' }
  const rows = await readPreferences(root, await locateMemory(root, context))
  assert.deepEqual(
    rows.map((x) => x.scope),
    ['library', 'collection', 'book', 'part', 'chapter'],
  )
  for (const row of rows) await savePreference(root, { ...context, ...row, text: 'Only ' + row.scope })
  await assert.rejects(savePreference(root, { ...context, ...rows[0], text: 'lost' }))
  const inspect = async (id: string) =>
    (await editorialMemory(root, { ...context, bookId: id, query: '' })).preferences.map((p) => p.text)
  assert.equal((await inspect(bookId)).length, 5)
  assert.deepEqual(await inspect(other), ['Only library', 'Only collection'])
  const { id } = await createBook(root, { title: 'Elsewhere' })
  assert.deepEqual(await inspect(id), ['Only library'])
  const active = await turnContext(root, 'revise o capítulo', context)
  assert.equal(active.guide?.id, 'editorial_review')
  const manual = await turnContext(root, 'revise o capítulo', context, 'series-continuity')
  assert.equal(manual.guide?.id, 'series-continuity')
  const direct = composeTurn(
    { prompt: 'revise', context, hasSession: false, attachments: [], pendingSubtasks: [] },
    manual,
    false,
  )
  assert.ok(direct.includes('Use direct MCP tools'))
  assert.ok(!direct.includes('Prefer gw_execute'))
  assert.ok(!JSON.stringify(manual).includes('Revisão Editorial & Costura'))
  assert.deepEqual(await turnContext(root, 'revise o capítulo', { threadId: 'paused' }), {})
  const rendered = composeTurn(
    {
      prompt: 'revise',
      context,
      hasSession: true,
      attachments: [],
      pendingSubtasks: [
        { id: 'one', role: 'reader', title: 'proof', status: 'done', result: 'W'.repeat(10000) },
      ],
    },
    active,
    true,
  )
  assert.match(rendered, /gw_execute/)
  assert.match(rendered, /Only chapter/)
  assert.doesNotMatch(rendered, /W{1201}/)
  assert.equal((await turnContext(root, 'oi', context)).guide, undefined)
})

test('custom skill, built-in override and restore use one catalog and one bounded skill per message', async (t) => {
  const { root, bookId } = await setup(t)
  const initial = await skillDetails(root)
  const base = initial.find((s) => s.id === 'editorial_review')!
  const save = {
    action: 'save',
    name: 'Poesia',
    description: 'Revisar versos e métrica',
    body: 'Preservar a métrica.',
  }
  const change = { ...save, id: base.id, version: base.version }
  const next = await editSkill(root, change)
  assert.equal(next.length, initial.length)
  const changed = next.find((s) => s.id === base.id)!
  assert.equal(changed.custom, true)
  await assert.rejects(editSkill(root, change))
  const run = () => turnContext(root, '/skill editorial-review veja', { bookId })
  assert.equal((await run()).guide?.instructions, save.body)
  await editSkill(root, { action: 'reset', id: base.id, version: changed.version })
  assert.equal((await run()).guide?.instructions, base.body)
  await editSkill(root, change)
  const created = (await editSkill(root, { ...save, body: 'X'.repeat(8000) })).find((s) => !s.builtin)!
  const long = await turnContext(root, '/skill ' + created.slug + ' read', { bookId })
  assert.equal(long.guide?.loadWith, 'gw_read_skill')
  assert.ok(!JSON.stringify(long).includes('X'.repeat(100)))
  await editSkill(root, { action: 'reset', id: created.id, version: created.version })
  await assert.rejects(turnContext(root, '/skill ' + created.slug, { bookId }))
})

test('exact repeated paragraphs are detected across chapters and volumes, never exposed in review summaries', async (t) => {
  const { root, bookId, other } = await setup(t)
  const paragraph = 'Uma longa passagem que merece uma segunda leitura. '.repeat(5)
  await saveChapter(root, bookId, 'cap-01', paragraph)
  await saveChapter(root, bookId, 'cap-02', 'Abertura\n\n' + paragraph.toUpperCase(), { title: 'Outro' })
  await saveChapter(root, other, 'cap-01', paragraph)
  const report = await editorialReview(root, { bookId })
  assert.deepEqual(report.rows[1].repeatedParagraphs, [{ id: 'cap-01', count: 1 }])
  assert.doesNotMatch(JSON.stringify(report), /longa passagem|"keys"/i)
  const series = () => editorialReview(root, { bookId, scope: 'collection' })
  assert.deepEqual((await series()).rows[1].repeatedParagraphs, [{ id: bookId, count: 1 }])
  await saveChapter(root, other, 'cap-01', 'New.')
  assert.deepEqual((await series()).rows[1].repeatedParagraphs, [])
})
