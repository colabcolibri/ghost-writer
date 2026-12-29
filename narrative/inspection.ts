import type { Guard, Story, Test, Effect } from './runtime.ts'

// A report is definitive only when every OR branch has a contradiction.
// References with dynamic values are deliberately left to runtime exploration.
export function impossible(guard: Guard) {
  return (
    guard.length > 0 &&
    guard.every((group) => {
      const byId = new Map<string, Test[]>()
      for (const t of group) {
        if (t.ref) continue
        if (!byId.has(t.id)) byId.set(t.id, [])
        byId.get(t.id)!.push(t)
      }
      for (const terms of byId.values()) {
        let low = -Infinity,
          high = Infinity,
          openLow = false,
          openHigh = false
        const equals = new Set<string>(),
          excluded = new Set<string>(),
          required = new Set<string>(),
          absent = new Set<string>()
        for (const { op, value } of terms) {
          const raw = JSON.stringify(value)
          if (op === '==') equals.add(raw)
          if (op === '!=') excluded.add(raw)
          if (op === 'has') required.add(raw)
          if (op === 'lacks') absent.add(raw)
          if (typeof value !== 'number') continue
          if (['>', '>=', '=='].includes(op) && value >= low) {
            openLow = op === '>' || (value === low && openLow)
            low = value
          }
          if (['<', '<=', '=='].includes(op) && value <= high) {
            openHigh = op === '<' || (value === high && openHigh)
            high = value
          }
        }
        if (
          low > high ||
          (low === high && (openLow || openHigh || excluded.has(JSON.stringify(low))))
        )
          return true
        if (equals.size > 1 || Array.from(equals).some((v) => excluded.has(v))) return true
        if (Array.from(required).some((v) => absent.has(v))) return true
        if (excluded.has('true') && excluded.has('false')) return true
      }
      return false
    })
  )
}

export function inspect(story: Story) {
  const dependencies = new Map<string, { read: Set<string>; write: Set<string> }>()
  for (const id of Object.keys(story.initial))
    dependencies.set(id, { read: new Set(), write: new Set() })
  const contradictions: string[] = []
  function check(label: string, at: string, guard: Guard) {
    if (impossible(guard)) contradictions.push(label)
    for (const group of guard)
      for (const test of group) {
        dependencies.get(test.id)?.read.add(at)
        if (test.ref) dependencies.get(test.ref)?.read.add(at)
      }
  }
  function update(at: string, effects: Effect[]) {
    for (const e of effects) {
      dependencies.get(e.id)?.write.add(at)
      if (e.op !== '=') dependencies.get(e.id)?.read.add(at)
      if (e.ref) dependencies.get(e.ref)?.read.add(at)
    }
  }
  function text(at: string, line: string) {
    for (const m of line.matchAll(/{{([\w.-]+)}}/g)) dependencies.get(m[1])?.read.add(at)
  }
  for (const s of story.scenes) {
    update(s.id, s.effects)
    for (const b of s.blocks) {
      text(s.id, b.text)
      for (const guard of b.guards) check(s.id, s.id, guard)
    }
    for (const c of s.choices) {
      text(s.id, c.label)
      check(s.id + ' · L' + c.line, s.id, c.when)
      update(s.id, c.effects)
    }
  }
  for (const e of story.events) {
    const label = '@event ' + e.id
    check(label, label, e.when)
    update(label, e.effects)
  }
  for (const rule of story.expectations) check(rule.title, rule.at, rule.when)
  for (const goal of story.goals) check(goal.title, '@goal ' + goal.id, goal.when)
  return {
    contradictions: [...new Set(contradictions)],
    dependencies: Object.fromEntries(
      Array.from(dependencies, ([id, info]) => [
        id,
        { read: [...info.read], write: [...info.write] },
      ]),
    ),
  }
}
