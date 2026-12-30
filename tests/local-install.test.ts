import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { serverSources } from '../scripts/server-sources.mjs'

test('installed server includes shared history, book and collection modules without the UI', async () => {
  const sources = await serverSources(path.resolve(import.meta.dirname, '..'))
  for (const name of ['conversation-events', 'book-structure', 'editorial-context', 'library-target']) {
    assert.ok(sources.includes(path.join('src', 'lib', name + '.ts')), name)
  }
  assert.equal(new Set(sources).size, sources.length)
  assert.ok(sources.every(file => !file.endsWith('.tsx')))
})
