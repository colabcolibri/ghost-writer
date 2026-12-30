import { runtime, type Story, type Value } from '../../narrative/runtime.ts'
import { chapterExcerpt } from './chapter-revision.ts'

export function searchNarrative(source: string, query: string, offset: number, limit?: number) {
  const needle = query.toLowerCase(),
    items = []
  let scene: string | undefined,
    count = 0
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    scene = line.trim().match(/^::\s*([\w.-]+)/)?.[1] ?? scene
    const pos = line.toLowerCase().indexOf(needle)
    if (pos < 0 || count++ < offset) continue
    if (items.length < Math.min(limit ?? 10, 20))
      items.push({
        line: index + 1,
        passageId: scene,
        text: line.slice(Math.max(0, pos - 80), pos + needle.length + 80),
      })
  }
  return {
    items,
    total: count,
    nextOffset: offset + items.length < count ? offset + items.length : null,
  }
}

// Keep the full graph and replay contract when a caller does not request a window.
export function plotWindow(
  story: Story,
  passageId: string | undefined,
  offset: number,
  limit?: number,
) {
  const { scenes, ...settings } = story
  const rows = passageId ? scenes.filter((s) => s.id === passageId) : scenes
  const graph = rows
    .slice(offset, limit === undefined ? undefined : offset + limit)
    .map(({ blocks: _, ...node }) => node)
  return {
    ...settings,
    graph,
    total: rows.length,
    nextOffset: offset + graph.length < rows.length ? offset + graph.length : null,
  }
}

export function replayWindow(
  story: Story,
  path: number[],
  seed: number | undefined,
  prior: Record<string, Value> | undefined,
  offset: number,
  limit?: number,
) {
  if (prior && Object.keys(prior).some((id) => !story.legacy?.includes(id)))
    throw Error('Use apenas variáveis de @legacy em prior.')
  const engine = runtime(story)
  const state = engine.replay(path, seed, prior)
  const view = engine.view(state)
  if (!offset && limit === undefined) return { state, view }
  const { content, totalChars, nextOffset } = chapterExcerpt(view.text, offset, limit)
  const { blocks: _, choices: __, ...scene } = view.scene
  return { state, view: { ...view, scene, text: content }, offset, total: totalChars, nextOffset }
}
