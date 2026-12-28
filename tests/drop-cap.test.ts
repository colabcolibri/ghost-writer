import test from 'node:test'
import assert from 'node:assert/strict'
import { inferChapterPresetId, resolveDropCap } from '../src/lib/editorial-sections.ts'

test('automatic initials follow the book setting only for chapter openings', () => {
  assert.equal(resolveDropCap({}, true), true)
  assert.equal(resolveDropCap({ kind: 'chapter' }, false), false)
  assert.equal(resolveDropCap({ kind: 'chapter', dropCap: false }, true), false)
  assert.equal(resolveDropCap({ kind: 'chapter', dropCap: true }, false), true)
  for (const kind of ['frontmatter', 'backmatter', 'promo'] as const) {
    assert.equal(resolveDropCap({ kind }, true), false)
    assert.equal(resolveDropCap({ kind, dropCap: true }, false), true)
  }
  for (const kind of ['cover', 'catalog', 'toc'] as const) {
    assert.equal(resolveDropCap({ kind, dropCap: true }, true), false)
  }
  assert.equal(resolveDropCap({ preset: 'folha-rosto' }, true), false)
  assert.equal(inferChapterPresetId({ preset: 'epigrafe' }), 'epigrafe')
})
