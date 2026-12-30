import { storyTree, type Story, type Edge } from '../../../narrative/index.ts'

export type Point = { x: number; y: number }
export type Layout = Record<string, Point>
export const width = 210,
  height = 116
const gap = 80,
  step = height + 30

// Place siblings next to each other in choice order. Cross-links never widen the tree.
export function arrange(story: Story, edges: Edge[]) {
  const { roots, parent, outgoing } = storyTree(story, edges)
  const layers: string[][] = []
  let depth = 0
  for (const root of roots) {
    const queue = [root]
    for (let i = 0; i < queue.length; ) {
      const layer = queue.slice(i)
      i = queue.length
      layers[depth++] = layer
      for (const id of layer)
        for (const e of outgoing.get(id) ?? []) if (parent.get(e.to) === e) queue.push(e.to)
    }
  }
  const widest = Math.max(...layers.map((l) => l.length))
  return Object.fromEntries(
    layers.flatMap((layer, i) =>
      layer.map((id, j) => [
        id,
        { x: 40 + i * (width + gap), y: 40 + (j + (widest - layer.length) / 2) * step },
      ]),
    ),
  )
}

export function neighborhood(focus: string, edges: Edge[]) {
  const before = new Set<string>(),
    after = new Set<string>()
  for (const e of edges) {
    if (e.from === focus && e.to !== focus && e.to !== '@return') after.add(e.to)
    if (e.to === focus && e.from !== focus) before.add(e.from)
  }
  for (const id of after) before.delete(id)
  const columns = [...(before.size ? [[...before]] : []), [focus], [...after]]
  const rows = Math.max(...columns.map((c) => c.length))
  return Object.fromEntries(
    columns.flatMap((column, i) =>
      column.map((id, j) => [
        id,
        { x: 40 + i * (width + gap), y: 40 + (j + (rows - column.length) / 2) * step },
      ]),
    ),
  )
}

export function connector(a: Point, b: Point) {
  const x = a.x + width,
    y = a.y + height / 2,
    ty = b.y + height / 2
  if (b.x > x) {
    const mid = (x + b.x) / 2
    return `M${x} ${y} C${mid} ${y} ${mid} ${ty} ${b.x - 3} ${ty}`
  }
  // Return along the gutter above the nodes, including self-loops.
  const rail = Math.min(a.y, b.y) - 16
  return `M${x} ${y} Q${x + 24} ${y} ${x + 24} ${y - 20} V${rail + 10} Q${x + 24} ${rail} ${x + 14} ${rail} H${b.x - 14} Q${b.x - 24} ${rail} ${b.x - 24} ${rail + 10} V${ty - 20} Q${b.x - 24} ${ty} ${b.x - 3} ${ty}`
}

export function loadLayout(key: string): Layout {
  try {
    const obj: Layout = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(
      Object.entries(obj).filter(
        ([, p]) =>
          !!p &&
          typeof p === 'object' &&
          'x' in p &&
          'y' in p &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.y),
      ),
    )
  } catch {
    return {}
  }
}
