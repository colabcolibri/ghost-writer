import type { Story } from '../../narrative/runtime.ts'

type Pending = { id: string; source: string; revision: string; summary: string }
type Saved = { source: string; revision: string }

export function proposalStatus(saved: Saved, pending?: Pending | null) {
  if (!pending) return null
  return {
    id: pending.id,
    summary: pending.summary,
    baseRevision: pending.revision,
    stale: pending.revision !== saved.revision,
    alreadySaved: pending.source === saved.source,
  }
}

// A navigation index, never a substitute for reading passages. Keep the active
// scene and its immediate neighbours first when the entire graph will not fit.
export function storyIndex(story: Story, focus = '') {
  const tokens = focus.split(' · ')
  const active = story.scenes.find((s) => tokens.includes(s.id))
  const incoming = active
    ? story.scenes.filter((s) => s.choices.some((c) => c.to === active.id)).map((s) => s.id)
    : []
  const neighbours = new Set([...incoming, ...(active?.choices.map((c) => c.to) ?? [])])
  const ordered = active
    ? [
        active,
        ...story.scenes.filter((s) => s !== active && neighbours.has(s.id)),
        ...story.scenes.filter((s) => s !== active && !neighbours.has(s.id)),
      ]
    : story.scenes
  const scenes = []
  let budget = 6500
  for (const s of ordered) {
    const row = {
      id: s.id,
      title: s.title.slice(0, 80),
      to: s.choices.slice(0, 12).map((c) => c.to),
      ...(s.end ? { end: true } : {}),
      ...(s.choices.length > 12 ? { moreChoices: true } : {}),
    }
    budget -= JSON.stringify(row).length
    if (budget < 0) break
    scenes.push(row)
  }
  return {
    active: active?.id,
    incoming: incoming.slice(0, 20),
    scenes,
    partial:
      scenes.length < story.scenes.length ||
      incoming.length > 20 ||
      scenes.some((s) => s.moreChoices),
    includesProse: false,
  }
}
