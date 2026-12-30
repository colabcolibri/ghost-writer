import { explore } from './analysis.ts'
import type { Story } from './runtime.ts'

export const stages = ['draft', 'review', 'approved'] as const
export type Stage = (typeof stages)[number]
export type Review = { stage: Stage; note: string; updatedAt: string; stale: boolean }
export type Board = { version: string; items: Record<string, Review> }
export type Snapshot = { revision: string; time: string; size: number }

export type Edge = {
  from: string
  to: string
  line: number
  index: number
  label: string
  note?: string
  kind: 'call' | 'return' | 'choice'
  path?: number[]
}
export type Report = ReturnType<typeof inspectRoutes>

// Preserve one real witness per choice and destination, including each observed return address.
export function inspectRoutes(story: Story, seed = 1, budget = 3000) {
  const found = new Map<string, Edge>()
  const report = explore(story, budget, seed, {
    visit() {},
    connect(_i, _j, _label, state, choice, next) {
      const key = choice.line + ':' + next.at
      if (!found.has(key))
        found.set(key, {
          from: state.at,
          to: next.at,
          index: choice.index,
          line: choice.line,
          label: choice.label,
          note: choice.note,
          kind: choice.to === '@return' ? 'return' : choice.call ? 'call' : 'choice',
          path: next.path,
        })
    },
  })
  const edges = [...found.values()]
  const lines = new Set(edges.map((e) => e.line))
  for (const s of story.scenes)
    s.choices.forEach((c, index) => {
      if (!lines.has(c.line))
        edges.push({
          from: s.id,
          to: c.to,
          line: c.line,
          index,
          label: c.label,
          note: c.note,
          kind: c.call ? 'call' : c.to === '@return' ? 'return' : 'choice',
        })
    })
  return { ...report, edges }
}

export function connections(edges: Edge[]) {
  const incoming = new Map<string, Edge[]>(),
    outgoing = new Map<string, Edge[]>()
  function append(map: Map<string, Edge[]>, key: string, e: Edge) {
    const list = map.get(key)
    if (list) list.push(e)
    else map.set(key, [e])
  }
  for (const edge of edges) {
    append(outgoing, edge.from, edge)
    append(incoming, edge.to, edge)
  }
  for (const list of outgoing.values()) list.sort((a, b) => a.index - b.index)
  return { incoming, outgoing }
}

// One expandable parent per passage. Keep every other edge as a cross-reference.
export function storyTree(story: Story, edges: Edge[]) {
  const { outgoing } = connections(edges)
  const parent = new Map<string, Edge>()
  const roots: string[] = []
  const visited = new Set<string>()
  for (const s of story.scenes) {
    if (visited.has(s.id)) continue
    roots.push(s.id)
    const queue = [s.id]
    visited.add(s.id)
    for (const id of queue) {
      const candidates = [...(outgoing.get(id) ?? [])].sort(
        (a, b) => Number(!!b.path) - Number(!!a.path),
      )
      for (const edge of candidates) {
        if (edge.to === '@return' || visited.has(edge.to)) continue
        visited.add(edge.to)
        parent.set(edge.to, edge)
        queue.push(edge.to)
      }
    }
  }
  return { roots, parent, outgoing }
}
export function words(scene: Story['scenes'][number]) {
  return scene.blocks.reduce((n, b) => n + (b.text.match(/\S+/g)?.length ?? 0), 0)
}
