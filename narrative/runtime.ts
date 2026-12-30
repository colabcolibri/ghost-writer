export type Value = boolean | number | string | string[]
export type Test = { ref?: string; id: string; op: string; value: Value }
export type Guard = Test[][]
export type Effect = { ref?: string; id: string; op: string; value: Value; die?: number }
export type Choice = {
  note?: string
  call?: boolean
  once: boolean
  markUsed?: boolean
  effectsOnce?: boolean
  label: string
  to: string
  when: Guard
  effects: Effect[]
  line: number
}
export type Scene = {
  act?: string
  art?: string
  id: string
  title: string
  line: number
  blocks: { text: string; guards: Guard[] }[]
  effects: Effect[]
  choices: Choice[]
  end: boolean
}
export type Story = {
  legacy?: string[]
  lang?: 'en' | 'pt-BR'
  art?: string
  audio?: string
  theme?: 'paper' | 'night' | 'snow'
  accepts?: string[]
  expectations: { at: string; when: Guard; title: string; ref?: string; line: number }[]
  stats: { id: string; label: string }[]
  scenarios: { id: string; seed: number; path: number[]; to: string; expected?: Guard }[]
  version: 1
  locals?: string[]
  initial: Record<string, Value>
  scenes: Scene[]
  plot: string[]
  goals: { id: string; targets: string[]; title: string; when: Guard }[]
  events: { repeat?: boolean; id: string; when: Guard; effects: Effect[] }[]
}
export type State = {
  arrival?: string
  at: string
  stack: { at: string; locals: Record<string, Value> }[]
  vars: Record<string, Value>
  visited: string[]
  used: number[]
  fired: string[]
  seed: number
  path: number[]
}

// Pure execution module. Also embedded verbatim (types erased) in the standalone reader.
export function runtime(story: Story) {
  if (story.version !== 1 || !story.scenes.length) throw Error('Unsupported or empty story')
  const scenes = new Map(story.scenes.map((s) => [s.id, s]))
  function test(state: State, guard: Guard) {
    return guard.some((group) =>
      group.every(({ id, op, value, ref }) => {
        if (ref) value = state.vars[ref]
        const actual = state.vars[id]
        if (Array.isArray(actual)) {
          if (op === 'has' || op === 'lacks')
            return actual.includes(String(value)) === (op === 'has')
          return (JSON.stringify(actual) === JSON.stringify(value)) === (op === '==')
        }
        switch (op) {
          case '==':
            return actual === value
          case '!=':
            return actual !== value
          case '>':
            return actual > value
          case '<':
            return actual < value
          case '>=':
            return actual >= value
          case '<=':
            return actual <= value
          default:
            throw Error(op)
        }
      }),
    )
  }
  function apply(s: State, effects: Effect[]) {
    for (const e of effects) {
      let v = e.ref ? s.vars[e.ref] : e.value
      if (e.die) {
        s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
        v = 1 + Math.floor((s.seed / 4294967296) * e.die)
      }
      const before = s.vars[e.id]
      if (Array.isArray(before) && e.op !== '=') {
        s.vars[e.id] =
          e.op === '+=' ? [...new Set([...before, String(v)])] : before.filter((x) => x !== v)
        continue
      }
      if (e.op !== '=') v = Number(s.vars[e.id]) + (e.op === '+=' ? 1 : -1) * Number(v)
      if (typeof v === 'number' && !Number.isFinite(v)) throw Error(e.id + ' overflow')
      s.vars[e.id] = v
    }
  }
  function enter(s: State, resume = false) {
    const scene = scenes.get(s.at)!
    if (!s.visited.includes(s.at)) s.visited.push(s.at)
    if (!resume) apply(s, scene.effects)
    const repeated = new Set<string>()
    let changed
    do {
      changed = false
      for (const event of story.events) {
        if (
          !(event.repeat ? repeated.has(event.id) : s.fired.includes(event.id)) &&
          test(s, event.when)
        ) {
          if (event.repeat) repeated.add(event.id)
          else s.fired.push(event.id)
          apply(s, event.effects)
          changed = true
        }
      }
    } while (changed)
    return s
  }
  function carry(vars: Record<string, Value> = {}) {
    const values: Record<string, Value> = {}
    for (const id of story.legacy ?? []) {
      if (!Object.hasOwn(vars, id)) continue
      const value = vars[id]
      if (
        typeof value !== typeof story.initial[id] ||
        (Array.isArray(story.initial[id]) &&
          (!Array.isArray(value) || !value.every((v) => typeof v === 'string'))) ||
        (typeof value === 'number' && !Number.isFinite(value))
      )
        throw Error('Valor de legado inválido')
      values[id] = value
    }
    return values
  }
  function start(seed = 1, prior: Record<string, Value> = {}) {
    return enter({
      at: story.scenes[0].id,
      vars: { ...story.initial, ...carry(prior) },
      seed: seed >>> 0,
      path: [],
      stack: [],
      used: [],
      visited: [],
      fired: [],
    })
  }
  function enabled(s: State, c: Choice) {
    if (c.to === '@return' && !s.stack.length) return false
    if (c.call && s.stack.length >= 64) return false
    return (!c.once || !s.used.includes(c.line)) && test(s, c.when)
  }
  function view(s: State) {
    const scene = scenes.get(s.at)!
    const format = (text: string) => text.replace(/{{([\w.-]+)}}/g, (_, id) => String(s.vars[id]))
    return {
      scene,
      arrival: s.arrival ? format(s.arrival) : undefined,
      text: scene.blocks
        .filter((b) => b.guards.every((g) => test(s, g)))
        .map((b) => format(b.text))
        .join('\n')
        .trim(),
      choices: scene.choices.map((c, index) => ({
        ...c,
        label: format(c.label),
        index,
        enabled: enabled(s, c),
        marked: !!c.markUsed && s.used.includes(c.line),
      })),
    }
  }
  function advance(s: State, index: number) {
    const c = scenes.get(s.at)!.choices[index]
    if (!Number.isInteger(index) || !c || !enabled(s, c))
      throw Error('Invalid choice ' + s.at + ' #' + index)
    const applyEffects = !c.effectsOnce || !s.used.includes(c.line)
    if (c.once || (c.effectsOnce && applyEffects)) s.used.push(c.line)
    s.arrival = c.note
    s.path.push(index)
    if (applyEffects) apply(s, c.effects)
    if (c.to === '@return') {
      const frame = s.stack.pop()!
      s.at = frame.at
      Object.assign(s.vars, frame.locals)
      return enter(s, true)
    }
    if (c.call) {
      const locals: Record<string, Value> = {}
      for (const id of story.locals ?? []) {
        locals[id] = s.vars[id]
        s.vars[id] = story.initial[id]
      }
      s.stack.push({ at: s.at, locals })
    }
    s.at = c.to
    return enter(s)
  }
  function choose(s: State, index: number) {
    const next: State = {
      ...s,
      stack: [...s.stack],
      used: [...s.used],
      vars: { ...s.vars },
      visited: [...s.visited],
      fired: [...s.fired],
      path: [...s.path],
    }
    return advance(next, index)
  }
  function replay(path: number[], seed = 1, prior?: Record<string, Value>) {
    if (!Array.isArray(path)) throw Error('Invalid save')
    const state = start(seed, prior)
    for (const index of path) advance(state, index)
    return state
  }
  function signature(from: string, c: Choice) {
    return JSON.stringify([from, c.label, c.to, !!c.call])
  }
  function itinerary(path: number[], seed: number) {
    const s = start(seed)
    const result = [s.at]
    for (const i of path) {
      advance(s, i)
      result.push(s.at)
    }
    return result
  }
  function trace(path: number[], seed: number, prior?: Record<string, Value>) {
    const s = start(seed, prior)
    return path.map((i) => {
      const c = scenes.get(s.at)!.choices[i]
      const token = signature(s.at, c)
      advance(s, i)
      return token
    })
  }
  function migrate(tokens: string[], seed: number, at: string, prior?: Record<string, Value>) {
    if (!Array.isArray(tokens)) throw Error('Partida sem histórico compatível')
    const s = start(seed, prior)
    for (const token of tokens) {
      const choices = scenes.get(s.at)!.choices
      const matches = choices.filter((c) => signature(s.at, c) === token)
      if (matches.length !== 1) throw Error('Rota alterada ou ambígua em ' + s.at)
      advance(s, choices.indexOf(matches[0]))
    }
    if (s.at !== at) throw Error('O destino mudou')
    return s
  }
  return { carry, start, choose, view, replay, test, trace, migrate, itinerary }
}
