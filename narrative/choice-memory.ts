import type { State, Story } from './runtime.ts'

// Used choices matter only while their scene can still be revisited. A return
// can resume any active caller, so include the entire stack in the roots.
export function choiceMemory(story: Story) {
  const incoming = new Map(story.scenes.map((s) => [s.id, new Set<string>()]))
  const owners = new Map<number, string>()
  for (const scene of story.scenes) {
    for (const choice of scene.choices) {
      incoming.get(choice.to)?.add(scene.id)
      if (choice.once || choice.effectsOnce) owners.set(choice.line, scene.id)
    }
  }
  const cache = new Map<string, Set<string>>()
  function predecessors(id: string) {
    const cached = cache.get(id)
    if (cached) return cached
    if (cache.size >= 256) return undefined // Preserve all other choices conservatively.
    const sources = new Set([id])
    for (const at of sources) {
      for (const prev of incoming.get(at) ?? []) sources.add(prev)
    }
    cache.set(id, sources)
    return sources
  }
  return (state: State) =>
    state.used
      .filter((line) => {
        const sources = predecessors(owners.get(line)!)
        return (
          !sources || sources.has(state.at) || state.stack.some((frame) => sources.has(frame.at))
        )
      })
      .sort((a, b) => a - b)
}
