import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createBook, saveChapter, resolveBookLocation } from '../server/core/book-service.ts'
import { editorialReview } from '../server/core/editorial-review.ts'
import { auditPolicy } from '../server/core/audit-policy.ts'
import { genreGuide } from '../server/mcp/resources.ts'
import { recordAuditRun, readThreadsFile } from '../server/core/threads-service.ts'
import { planReview } from '../server/core/review-planner.ts'
import { buildFullAuditPrompt, getAuditPassLabel, structuralPasses } from '../src/lib/audit-prompts.ts'
test('genre guides, profiles and prompts isolate criteria, old IDs stay readable', () => {
  for (const kind of ['fiction', 'nonfiction'] as const) {
    const text =
      genreGuide(kind) + buildFullAuditPrompt({ bookId: 'a', title: 'A', bookKind: kind }, 'pt-BR')
    assert.match(text, kind === 'fiction' ? /characters/ : /evidence/)
    assert.doesNotMatch(
      text,
      kind === 'fiction' ? /learning_order/ : /characters|timeline|loose_threads/,
    )
  }
  const ids = structuralPasses('nonfiction', ['academic', 'technical']).map((p) => p.id)
  assert.equal(ids.length, new Set(ids).size)
  assert.ok(ids.includes('sources') && !ids.includes('practice'))
  assert.match(getAuditPassLabel('characters', 'pt-BR', 'nonfiction'), /Casos/)
})
test('real files enforce genre and quote, preserve old runs, constrain triage', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-genres-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id: bookId } = await createBook(root, { title: 'Guide', bookKind: 'nonfiction' })
  await saveChapter(root, bookId, 'cap-01', 'A real excerpt.')
  const { bookDir } = await resolveBookLocation(root, bookId)
  const audits = Array.from({ length: 41 }, (_, i) => ({
    passId: 'characters',
    id: String(i),
    ranAt: '2025',
  }))
  await writeFile(path.join(bookDir, 'threads.json'), JSON.stringify({ audits }))
  const r = await editorialReview(root, { bookId })
  assert.equal(r.latest, null)
  assert.equal(r.legacyRuns, 41)
  const plan = await planReview(
    root,
    bookId,
    { snapshot: r.snapshot },
    new AbortController().signal,
    async ({ spec }) => {
      assert.match(JSON.stringify(spec), /argument/)
      assert.doesNotMatch(JSON.stringify(spec), /characters/)
      throw Error('offline')
    },
  )
  assert.equal(plan.lens, 'argument')
  await assert.rejects(recordAuditRun(root, bookId, { passId: 'characters' }))
  const policy = await auditPolicy(root, bookId, 'full')
  const loc = [{ chapterId: 'cap-01', quote: 'real excerpt' }]
  await policy.verify('argument', loc)
  await assert.rejects(policy.verify('voice', loc))
  await assert.rejects(policy.verify('argument', [{ ...loc[0], quote: 'incorrect' }]))
  await recordAuditRun(root, bookId, { passId: 'argument', sourceRevision: r.sourceRevision })
  assert.equal((await editorialReview(root, { bookId })).outdated, false)
  await saveChapter(root, bookId, 'cap-01', 'A changed excerpt.')
  assert.equal((await editorialReview(root, { bookId })).outdated, true)
  assert.deepEqual((await readThreadsFile(bookDir)).audits?.slice(1), audits)
  assert.equal((await editorialReview(root, { bookId })).latest?.passId, 'argument')
})

test('catalog writes respect book kind and disabled types even with legacy cards', async (t) => {
  const { assertCatalogTarget } = await import('../server/core/catalog-policy.ts')
  const { resolveNonfictionTaxonomy } = await import('../src/lib/nonfiction-taxonomy.ts')
  const { updateNonfictionTaxonomy } = await import('../server/core/book-service.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-catalog-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Guide', bookKind: 'nonfiction' })
  const taxonomy = {
    entityTypes: [
      { id: 'concept', label: 'Term' },
      { id: 'case_study', label: 'Case', enabled: false },
    ],
  }
  await updateNonfictionTaxonomy(root, id, taxonomy)
  assert.deepEqual(
    resolveNonfictionTaxonomy(taxonomy, [{ entityKind: 'case_study' }]).entityTypes.map((t) => t.id),
    ['concept'],
  )
  await assertCatalogTarget(root, id, 'concept', [{ entityKind: 'concept' }])
  await assert.rejects(assertCatalogTarget(root, id, 'character'))
  await assert.rejects(assertCatalogTarget(root, id, 'concept', [{ entityKind: 'case_study' }]))
  const fiction = await createBook(root, { title: 'Novel' })
  await assertCatalogTarget(root, fiction.id, 'character')
  await assert.rejects(assertCatalogTarget(root, fiction.id, 'concept'))
})
