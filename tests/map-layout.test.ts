import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  arrange,
  connector,
  height,
  neighborhood,
  width,
} from '../src/modules/narrative/map-layout.ts'
import type { Story, Edge } from '../narrative/index.ts'

const story = { scenes: ['start', 'a', 'b', 'end', 'alone'].map((id) => ({ id })) } as Story
const edges: Edge[] = [
  'start b',
  'start a',
  'start a',
  'a end',
  'b end',
  'end start',
  'a a',
  'a @return',
].map((pair, index) => {
  const [from, to] = pair.split(' ')
  return {
    from,
    to,
    label: pair,
    line: index + 1,
    index,
    kind: to === '@return' ? 'return' : 'choice',
  }
})

test('layout keeps choice order, convergence, cycles and isolated passages without overlaps', () => {
  const layout = arrange(story, edges)
  assert.equal(Object.keys(layout).length, 5)
  assert.ok(layout.b.y < layout.a.y)
  assert.ok(layout.end.x > layout.a.x)
  for (const a of Object.values(layout))
    for (const b of Object.values(layout)) {
      if (a !== b) assert.ok(Math.abs(a.x - b.x) >= width || Math.abs(a.y - b.y) >= height)
      assert.doesNotMatch(connector(a, b), /NaN|undefined/)
    }
})
test('local view groups repeated destinations and excludes unresolved returns', () => {
  const view = neighborhood('a', edges)
  assert.deepEqual(Object.keys(view), ['start', 'a', 'end'])
  assert.ok(view.start.x < view.a.x && view.a.x < view.end.x)
  assert.equal(Object.keys(neighborhood('alone', edges)).length, 1)
  assert.equal(
    Object.keys(neighborhood('a', [...edges, { ...edges[0], from: 'a', to: 'start' }])).length,
    3,
  )
})
