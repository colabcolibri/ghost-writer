import { runtime, type Story } from './runtime.ts'
import { compile } from './compiler.ts'
import { explore } from './analysis.ts'

export function sceneContent({ line: _, choices, blocks, ...rest }: Story['scenes'][number]) {
  const normalized = blocks.slice()
  while (normalized.length && !normalized.at(-1)!.text.trim() && !normalized.at(-1)!.guards.length)
    normalized.pop()
  return JSON.stringify({
    ...rest,
    blocks: normalized,
    choices: choices.map(({ line: __, ...c }) => c),
  })
}

export function compareRevisions(previous: string, source: string, seed = 1) {
  const before = compile(previous),
    after = compile(source)
  const a = runtime(before),
    b = runtime(after)
  const old = explore(before, 1500, seed)
  const original = new Map(before.scenes.map((s) => [s.id, s]))
  const replacement = new Map(after.scenes.map((s) => [s.id, s]))
  const changes = Array.from(new Set([...original.keys(), ...replacement.keys()])).filter((id) => {
    const x = original.get(id),
      y = replacement.get(id)
    return !x || !y || sceneContent(x) !== sceneContent(y)
  })
  const routes = Object.entries(old.routes).flatMap(([id, path]) => {
    try {
      const prev = a.replay(path, seed)
      const next = b.migrate(a.trace(path, seed), seed, id)
      const vars = Array.from(
        new Set([...Object.keys(prev.vars), ...Object.keys(next.vars)]),
      ).filter((key) => JSON.stringify(prev.vars[key]) !== JSON.stringify(next.vars[key]))
      return vars.length ? [{ id, vars, broken: false }] : []
    } catch {
      return [{ id, vars: [] as string[], broken: true }]
    }
  })
  return { changes, routes, truncated: old.truncated }
}

export function simulate(story: Story, seed: number, count = 24, steps = 250) {
  const game = runtime(story)
  const hits = new Set<string>()
  const covered = new Set<number>()
  const runs = []
  for (let i = 0; i < count; i++) {
    const currentSeed = (seed + Math.imul(i, 2654435761)) >>> 0
    let entropy = currentSeed
    let state = game.start(currentSeed)
    const profile = ['first', 'last', 'random', 'explore'][i % 4]
    while (state.path.length < steps) {
      hits.add(state.at)
      const options = game.view(state).choices.filter((c) => c.enabled)
      if (!options.length) break
      entropy = (Math.imul(entropy, 1664525) + 1013904223) >>> 0
      const choice =
        profile === 'first'
          ? options[0]
          : profile === 'last'
            ? options.at(-1)!
            : ((profile === 'explore' ? options.find((c) => !covered.has(c.line)) : undefined) ??
              options[Math.floor((entropy / 4294967296) * options.length)])
      covered.add(choice.line)
      state = game.choose(state, choice.index)
    }
    hits.add(state.at)
    const view = game.view(state)
    runs.push({
      seed: currentSeed,
      profile,
      path: state.path,
      at: state.at,
      result: view.scene.end ? 'end' : view.choices.some((c) => c.enabled) ? 'limit' : 'blocked',
    })
  }
  return { scenes: hits.size, choices: covered.size, runs }
}
