import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bookSections, sectionFrom, visibleSection, workArea } from '../src/lib/writer-navigation.ts'
import { vectorPage } from '../server/mcp/tools/vectors.ts'
test('restore only valid book sections, retain scope and map genre-specific views', () => {
  for (const id of bookSections) assert.equal(sectionFrom(id), id)
  assert.equal(sectionFrom('bogus'), 'review')
  assert.equal(visibleSection('series', true, false), 'review')
  assert.equal(visibleSection('characters', true, true), 'vectors')
  assert.equal(visibleSection('vectors', false, true), 'characters')
  assert.equal(workArea('series'), 'revise')
  assert.equal(workArea('agents'), 'organize')
})
test('MCP returns coverage pages without losing lower-ranked concepts or repeating chunks', () => {
  const report = {
    conceptCoverage: Array.from({ length: 121 }, (_, i) => ({ conceptId: String(i) })),
    chunks: [],
  } as unknown as Parameters<typeof vectorPage>[0]
  const first = vectorPage(report)
  assert.equal(first.nextOffset, 120)
  assert.equal(first.coverageTotal, 121)
  assert.equal('chunks' in first, false)
  const last = vectorPage(report, false, first.nextOffset!)
  assert.equal(last.conceptCoverage[0].conceptId, '120')
  assert.equal(last.nextOffset, null)
})
import { entryReviewPrompt } from '../src/lib/entry-review.ts'
test('individual review is read-only, scoped by genre and bounded', () => {
  const target = {
    entity: { id: 'card', name: 'x'.repeat(5000) },
    bookId: 'book',
    chapterIds: ['a', 'a', 'b', 'c', 'd'],
  }
  for (const kind of ['fiction', 'nonfiction'] as const) {
    const prompt = entryReviewPrompt({ ...target, kind }, false)
    assert.ok(prompt.length < 1100)
    assert.match(prompt, /gw_execute/)
    assert.match(prompt, /Sem nota, edições ou delegação/)
    assert.match(prompt, kind === 'fiction' ? /gw_get_characters/ : /gw_get_concepts/)
    assert.ok(prompt.includes('["a","b","c"]'))
  }
})
