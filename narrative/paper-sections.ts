import type { PaperSection } from './paper.ts'

// Partition by what is printed, then split groups until every corresponding
// choice leads to the same group. This also handles cycles and delayed effects.
export function compactSections(states: PaperSection[]) {
  const values = new Map<string | undefined, number>()
  function token(value?: string) {
    if (!values.has(value)) values.set(value, values.size)
    return values.get(value)!
  }
  function partition(signature: (state: PaperSection) => string) {
    const representatives = new Map<string, number>()
    return states.map((state) => {
      const key = signature(state)
      if (!representatives.has(key)) representatives.set(key, state.number)
      return representatives.get(key)!
    })
  }
  let groups = partition((s) =>
    [token(s.id), token(s.text), token(s.arrival), ...s.links.map((l) => token(l.label))].join(','),
  )
  while (true) {
    const next = partition((s) => [groups[s.number], ...s.links.map((l) => groups[l.to])].join(','))
    if (next.every((g, i) => g === groups[i])) break
    groups = next
  }
  return states
    .filter((s) => groups[s.number] === s.number)
    .map((s) => ({
      ...s,
      links: s.links.map((l) => ({ ...l, to: groups[l.to] })),
    }))
}
