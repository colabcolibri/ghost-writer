import { inspect } from './inspection.ts'
import { runtime, type Story, type State, type Choice } from './runtime.ts'

type Traversal = {
  choiceMemory?: (state: State) => number[]
  maxDepth?: number
  visit: (index: number, view: ReturnType<ReturnType<typeof runtime>['view']>) => void
  connect: (
    from: number,
    to: number,
    label: string,
    state: State,
    choice: Choice & { index: number },
    next: State,
  ) => void
}
export function explore(book: Story, budget = 3000, seed = 1, traversal?: Traversal) {
  const engine = runtime(book)
  const missing = (s: State) =>
    book.goals.filter((g) => !g.targets.some((t) => s.visited.includes(t))).map((g) => g.id)
  // No predicate reads raw history. Only milestone membership affects future audits.
  const key = (s: State) =>
    JSON.stringify([
      s.at,
      s.arrival,
      s.vars,
      s.stack,
      traversal?.choiceMemory?.(s) ?? s.used.slice().sort(),
      s.fired.slice().sort(),
      missing(s),
      s.seed,
    ])
  const queue: State[] = []
  const seen = new Map<string, number>()
  const predecessors: number[][] = []
  const winning = new Set<number>()
  let truncated = false,
    edges = 0
  function enqueue(state: State, from?: number) {
    const k = key(state)
    let i = seen.get(k)
    if (i === undefined) {
      if (queue.length >= budget || state.path.length >= (traversal?.maxDepth ?? Infinity)) {
        truncated = true
        return
      }
      i = queue.length
      seen.set(k, i)
      queue.push(state)
      predecessors.push([])
    }
    if (from !== undefined) predecessors[i].push(from)
    return i
  }
  enqueue(engine.start(seed))
  const routes: Record<string, number[]> = {}
  const choices = new Set<number>()
  const issues: { at: string; reason: string; path: number[] }[] = []
  function issue(state: State, reason: string) {
    if (!issues.some((i) => i.at === state.at && i.reason === reason))
      issues.push({ at: state.at, reason, path: state.path })
  }
  for (let i = 0; i < queue.length; i++) {
    const state = queue[i]
    if (!Object.hasOwn(routes, state.at)) routes[state.at] = state.path
    const view = engine.view(state)
    traversal?.visit(i, view)
    for (const rule of book.expectations) {
      if (state.at === rule.at && !engine.test(state, rule.when)) issue(state, rule.title)
    }
    if (view.scene.end) {
      winning.add(i)
      const absent = new Set(missing(state))
      for (const goal of book.goals)
        if (engine.test(state, goal.when) && absent.has(goal.id))
          issue(state, 'Marco ausente · ' + goal.id)
      continue
    }
    if (
      state.stack.length >= 64 &&
      view.scene.choices.some(
        (c) => c.call && engine.test(state, c.when) && (!c.once || !state.used.includes(c.line)),
      )
    )
      issue(state, 'Limite de 64 chamadas')
    const available = view.choices.filter((c) => c.enabled)
    if (!available.length) issue(state, 'Sem saída')
    for (const choice of available) {
      if (++edges > budget * 10) {
        truncated = true
        break
      }
      let next: State
      try {
        next = engine.choose(state, choice.index)
      } catch (error) {
        issue(state, 'L' + choice.line + ' · ' + String(error))
        continue
      }
      choices.add(choice.line)
      const target = enqueue(next, i)
      if (target !== undefined) traversal?.connect(i, target, choice.label, state, choice, next)
    }
  }
  if (!truncated) {
    for (const i of winning) for (const prev of predecessors[i]) winning.add(prev)
    queue.forEach((s, i) => {
      if (!winning.has(i)) issue(s, 'Não há caminho até um final')
    })
  }
  const scenarios = book.scenarios.map((t) => {
    try {
      const s = engine.replay(t.path, t.seed)
      const valid = !t.expected || engine.test(s, t.expected)
      return {
        ...t,
        actual: valid ? s.at : s.at + ' · estado divergente',
        ok: s.at === t.to && valid,
      }
    } catch (error) {
      return { ...t, actual: String(error), ok: false }
    }
  })
  return {
    ...inspect(book),
    scenarios,
    seed,
    states: queue.length,
    truncated,
    routes,
    issues,
    choices: choices.size,
    unseen: book.scenes.filter((s) => !Object.hasOwn(routes, s.id)).map((s) => s.id),
    untested: book.scenes.flatMap((s) =>
      s.choices.filter((c) => !choices.has(c.line)).map((c) => c.line),
    ),
    endings: book.scenes.filter((s) => s.end && Object.hasOwn(routes, s.id)).map((s) => s.id),
  }
}
