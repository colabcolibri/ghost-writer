import { useState, useMemo } from 'react'
import { Button, Input, Textarea } from '@/components'
import { runtime, type Story, type State } from '../../../narrative/index'

export function Lab({
  write,
  dirty,
  ask,
  story,
  route,
  initialSeed,
  en,
  record,
}: {
  write: (id: string) => void
  dirty: boolean
  ask: (prompt: string) => void
  story: Story
  route: number[]
  initialSeed: number
  en: boolean
  record: (line: string) => void
}) {
  const engine = useMemo(() => runtime(story), [story])
  const [seed, setSeed] = useState(initialSeed)
  const [state, set] = useState(() => engine.replay(route, initialSeed))
  const [stack, history] = useState<State[]>([])
  const [error, fail] = useState('')
  const [patch, inspect] = useState<string>()
  const [custom, mark] = useState(false)
  const [baseline, compare] = useState<State>()
  const v = engine.view(state)
  const trace = useMemo(() => {
    if (custom) return []
    return engine.itinerary(state.path, seed)
  }, [custom, engine, state.path, seed])
  function restart(nextSeed: number) {
    try {
      if (!Number.isInteger(nextSeed) || nextSeed < 0 || nextSeed > 4294967295)
        throw Error(
          en
            ? 'Seed must be an integer from 0 to 4294967295'
            : 'A semente deve ser um inteiro entre 0 e 4294967295',
        )
      set(engine.start(nextSeed))
      setSeed(nextSeed)
      fail('')
      history([])
      mark(false)
      inspect(undefined)
    } catch (e) {
      fail(String(e))
    }
  }
  function step(index: number) {
    try {
      const next = engine.choose(state, index)
      history([...stack, state])
      set(next)
      inspect(undefined)
      fail('')
    } catch (e) {
      fail(String(e))
    }
  }
  function undo() {
    set(stack.at(-1) ?? engine.replay(state.path.slice(0, -1), seed))
    history(stack.slice(0, -1))
    inspect(undefined)
    fail('')
  }
  function apply() {
    try {
      const vars = JSON.parse(patch ?? '')
      if (
        !vars ||
        typeof vars !== 'object' ||
        Array.isArray(vars) ||
        Object.keys(vars).length !== Object.keys(state.vars).length ||
        Object.entries(state.vars).some(
          ([k, v]) =>
            !Object.hasOwn(vars, k) ||
            typeof vars[k] !== typeof v ||
            (Array.isArray(v) &&
              (!Array.isArray(vars[k]) ||
                vars[k].some((x: unknown) => typeof x !== 'string') ||
                new Set(vars[k]).size !== vars[k].length)) ||
            (typeof v === 'number' && !Number.isFinite(vars[k])),
        )
      )
        throw Error(en ? 'Keep the same fields and types' : 'Preserve os campos e tipos')
      set({ ...state, vars })
      mark(true)
      inspect(undefined)
      fail('')
    } catch (e) {
      fail(String(e))
    }
  }
  const delta =
    baseline &&
    Object.keys(state.vars).filter(
      (k) => JSON.stringify(baseline.vars[k]) !== JSON.stringify(state.vars[k]),
    )
  return (
    <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          {!custom && (
            <details className="min-w-0 flex-1 text-sm">
              <summary className="cursor-pointer">
                {en ? 'Route' : 'Percurso'} · {state.path.length} {en ? 'choices' : 'escolhas'}
              </summary>
              <ol className="max-h-48 overflow-auto">
                {trace.map((id, i) => (
                  <li key={i}>
                    <button
                      className="text-left underline"
                      disabled={custom}
                      onClick={() => {
                        set(engine.replay(state.path.slice(0, i), seed))
                        history([])
                        inspect(undefined)
                        fail('')
                      }}
                    >
                      {i + 1} · {id}{' '}
                      {i < state.path.length &&
                        '→ ' + story.scenes.find((s) => s.id === id)?.choices[state.path[i]]?.label}
                    </button>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <Button size="sm" variant="outline" onClick={() => write(state.at)}>
            {en ? 'Edit passage' : 'Editar passagem'}
          </Button>
        </div>
        <h2 className="font-serif text-2xl">{v.scene.title}</h2>
        <Button
          size="sm"
          variant="outline"
          disabled={dirty || custom || state.path.length > 3000}
          onClick={() =>
            ask(
              (en
                ? 'Replay this route in gw_narrative. Check transitions and what each character can know, citing IDs. Report only.'
                : 'Reproduza esta rota em gw_narrative. Revise as transições e o que cada personagem pode saber. Cite os IDs. Apenas diagnóstico.') +
                '\n' +
                JSON.stringify({ mode: 'play', path: state.path, seed }),
            )
          }
        >
          {en ? 'Review route with coauthor' : 'Revisar rota com o coautor'}
        </Button>
        {(dirty || custom || state.path.length > 3000) && (
          <p className="text-xs text-muted-foreground">
            {en
              ? 'Use a saved route without manual changes, up to 3,000 choices.'
              : 'Use uma obra salva e uma rota de até 3.000 escolhas, sem alteração manual de variáveis.'}
          </p>
        )}
        <article className="whitespace-pre-wrap font-serif text-lg leading-relaxed">
          {v.text}
        </article>
        {v.choices.map((c) => (
          <div key={c.index}>
            <Button
              className="h-auto max-w-full whitespace-normal text-left"
              variant="outline"
              disabled={!c.enabled}
              onClick={() => step(c.index)}
            >
              {c.label}
            </Button>
            {!c.enabled && (
              <p className="text-muted-foreground text-sm">
                {state.used.includes(c.line)
                  ? en
                    ? 'Already used'
                    : 'Já utilizada'
                  : c.to === '@return' && !state.stack.length
                    ? en
                      ? 'No caller'
                      : 'Sem origem para retorno'
                    : c.call && state.stack.length >= 64
                      ? en
                        ? 'Call limit reached'
                        : 'Limite de chamadas atingido'
                      : c.when
                          .map((group) =>
                            group
                              .map(
                                (t) =>
                                  t.id +
                                  ' (' +
                                  state.vars[t.id] +
                                  ') ' +
                                  t.op +
                                  ' ' +
                                  (t.ref ?? JSON.stringify(t.value)),
                              )
                              .join(' && '),
                          )
                          .join(' || ')}
              </p>
            )}
          </div>
        ))}
        {v.scene.end ? (
          <p>{en ? 'End' : 'Fim'}</p>
        ) : (
          !v.choices.some((c) => c.enabled) && <p>{en ? 'Dead end' : 'Sem saída'}</p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={!state.path.length} onClick={undo}>
            {en ? 'Undo' : 'Voltar'}
          </Button>
          <Button variant="outline" onClick={() => restart(seed)}>
            {en ? 'Restart' : 'Recomeçar'}
          </Button>
          <Button
            variant="outline"
            disabled={custom}
            onClick={() => {
              try {
                record(
                  '@test t' +
                    Date.now() +
                    ' | ' +
                    (seed >>> 0) +
                    ' | ' +
                    state.path.join(',') +
                    ' | ' +
                    state.at +
                    ' | ' +
                    Object.entries(state.vars)
                      .map(([id, value]) => id + ' == ' + JSON.stringify(value))
                      .join(' && '),
                )
              } catch (e) {
                fail(String(e))
              }
            }}
          >
            {en ? 'Record test' : 'Criar teste'}
          </Button>
        </div>
        {custom && (
          <p>
            {en
              ? 'Modified state. Restart to record.'
              : 'Estado alterado. Reinicie para gravar um teste.'}
          </p>
        )}
      </div>
      <aside className="space-y-3 rounded-lg border p-4 text-sm">
        <label>
          {en ? 'Seed · restart' : 'Semente · reinicia'}
          <Input
            type="number"
            min={0}
            max={4294967295}
            value={seed}
            onChange={(e) => restart(e.target.valueAsNumber)}
          />
        </label>
        <Button variant="outline" onClick={() => compare(state)}>
          {en ? 'Compare from here' : 'Comparar a partir daqui'}
        </Button>
        {baseline && (
          <div>
            {baseline.at} → {state.at}
            {delta?.map((k) => (
              <p key={k}>
                {k} · {String(baseline.vars[k])} → {String(state.vars[k])}
              </p>
            ))}
          </div>
        )}
        {patch === undefined ? (
          <Button variant="ghost" onClick={() => inspect(JSON.stringify(state.vars, null, 2))}>
            {en ? 'Edit values' : 'Editar variáveis'}
          </Button>
        ) : (
          <>
            <Textarea
              aria-label={en ? 'Values' : 'Valores'}
              className="min-h-36 font-mono"
              value={patch}
              onChange={(e) => inspect(e.target.value)}
            />
            <Button onClick={apply}>{en ? 'Apply' : 'Aplicar'}</Button>
          </>
        )}
        <pre className="whitespace-pre-wrap break-all">{JSON.stringify(state, null, 2)}</pre>
      </aside>
    </div>
  )
}
