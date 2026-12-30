import { Button, Input } from '@/components'
import { Regression } from './Regression'
import type { Report, Story } from '../../../narrative/index'

type Props = {
  story: Story
  report: Report
  en: boolean
  seed: number
  base: string
  source: string
  play: (path: number[]) => void
  write: (id: string) => void
  map: (id: string) => void
  jump: (line: number) => void
  setSeed: (seed: number) => void
}
export function RouteAudit({
  story,
  report,
  en,
  seed,
  base,
  source,
  play,
  write,
  map,
  jump,
  setSeed,
}: Props) {
  const scenes = new Map(story.scenes.map((s) => [s.id, s]))
  const choices = new Map(
    story.scenes.flatMap((s) => s.choices.map((c) => [c.line, { s, c }] as const)),
  )
  const blank = story.scenes.filter((s) => !s.blocks.some((b) => b.text.trim()))
  const metrics = [
    [
      en ? 'Scenes reached' : 'Cenas alcançadas',
      Object.keys(report.routes).length,
      story.scenes.length,
    ],
    [
      en ? 'Choices tested' : 'Escolhas testadas',
      report.choices,
      report.choices + report.untested.length,
    ],
    [
      en ? 'Endings reached' : 'Finais alcançados',
      report.endings.length,
      story.scenes.filter((s) => s.end).length,
    ],
  ] as const
  const failed = report.scenarios.filter((s) => !s.ok)
  const count =
    blank.length +
    report.unseen.length +
    report.untested.length +
    report.issues.length +
    report.contradictions.length +
    failed.length
  return (
    <div className="space-y-5">
      <div className="grid gap-3 @xl:grid-cols-3">
        {metrics.map(([label, n, total]) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="my-1 text-2xl font-semibold tabular-nums">
              {n}
              <span className="text-base text-muted-foreground"> / {total}</span>
            </p>
            {!!total && (
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: (100 * n) / total + '%' }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      <section className="rounded-xl border overflow-hidden text-sm [overflow-wrap:anywhere]">
        <div className="bg-muted/40 p-4 space-y-1">
          <h3 className="font-semibold text-base">
            {count
              ? en
                ? 'Check these items'
                : 'Pontos para conferir'
              : en
                ? 'No issues found on tested routes'
                : 'Nenhum alerta nas rotas testadas'}
          </h3>
          <p className="text-muted-foreground">
            {report.truncated
              ? en
                ? 'Partial search. Untested paths may still be reachable.'
                : 'Busca parcial. Um caminho sem teste ainda pode ser acessível.'
              : en
                ? 'Search completed for this seed.'
                : 'Busca concluída para esta semente.'}{' '}
            {report.states} {en ? 'states explored.' : 'estados explorados.'}
          </p>
        </div>
        {blank.map((s) => (
          <div key={s.id} className="border-t flex gap-2 flex-wrap items-center p-3">
            <span className="mr-auto">
              {en ? 'No text' : 'Sem texto'} · {s.title}
            </span>
            <Button variant="outline" size="sm" onClick={() => write(s.id)}>
              {en ? 'Write scene' : 'Escrever cena'}
            </Button>
          </div>
        ))}
        {report.issues.map((i, k) => (
          <div key={k} className="border-t flex gap-2 flex-wrap items-center p-3">
            <span className="mr-auto">
              {scenes.get(i.at)?.title ?? i.at} · {i.reason}
            </span>
            <Button variant="outline" size="sm" onClick={() => play(i.path)}>
              {en ? 'Replay' : 'Reproduzir'}
            </Button>
            <Button size="sm" onClick={() => write(i.at)}>
              {en ? 'Edit scene' : 'Editar cena'}
            </Button>
          </div>
        ))}
        {report.contradictions.map((c) => (
          <p key={c} className="border-t p-3 text-destructive">
            {en ? 'Contradictory condition' : 'Condição contraditória'} · {c}
          </p>
        ))}
        {report.unseen.length > 0 && (
          <details className="border-t p-4">
            <summary className="font-medium cursor-pointer">
              {en ? 'Scenes not reached' : 'Cenas não alcançadas'} · {report.unseen.length}
            </summary>
            {report.unseen.map((id) => (
              <Button
                variant="link"
                key={id}
                className="w-full h-auto whitespace-normal text-left justify-start"
                onClick={() => map(id)}
              >
                {scenes.get(id)?.title ?? id} → {en ? 'Map' : 'Mapa'}
              </Button>
            ))}
          </details>
        )}
        {report.untested.length > 0 && (
          <details className="border-t p-4">
            <summary className="font-medium cursor-pointer">
              {en ? 'Untested choices' : 'Escolhas sem teste'} · {report.untested.length}
            </summary>
            {report.untested.map((line) => {
              const entry = choices.get(line)
              return (
                <div key={line} className="flex items-center gap-2 py-2">
                  {entry && (
                    <button
                      type="button"
                      className="mr-auto text-left hover:underline cursor-pointer"
                      onClick={() => write(entry.s.id)}
                    >
                      {entry.s.title} → {entry.c.label}
                    </button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => jump(line)}>
                    L{line}
                  </Button>
                </div>
              )
            })}
          </details>
        )}
        {report.scenarios.map((s) => (
          <p key={s.id} className="border-t p-3">
            {s.ok ? '✓' : '×'} {s.id} · {s.actual} → {s.to}
          </p>
        ))}
      </section>
      {!!report.endings.length && (
        <section className="rounded-xl border bg-card">
          <div className="p-4">
            <h3 className="font-serif text-xl font-semibold">
              {en ? 'Test the endings' : 'Teste os finais'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {en
                ? 'Open a tested route and step back to try another choice.'
                : 'Abra uma rota testada. No leitor, use Voltar para experimentar outra escolha.'}
            </p>
          </div>
          <ol className="divide-y border-t">
            {report.endings.map((id) => {
              const path = report.routes[id]
              return (
                <li key={id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <div className="min-w-32 flex-1">
                    <p className="font-medium text-sm">{scenes.get(id)?.title || id}</p>
                    <p className="text-xs text-muted-foreground">
                      {path.length === 0
                        ? en
                          ? 'Opening scene'
                          : 'Cena de abertura'
                        : path.length === 1
                          ? en
                            ? '1 choice'
                            : '1 escolha'
                          : path.length + (en ? ' choices' : ' escolhas')}
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => write(id)}>
                    {en ? 'Edit scene' : 'Editar cena'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => play(path)}>
                    {en ? 'Play to here' : 'Jogar até aqui'}
                  </Button>
                </li>
              )
            })}
          </ol>
        </section>
      )}
      <details className="rounded-xl border p-4 space-y-3">
        <summary className="cursor-pointer font-medium">
          {en ? 'Simulation and replay' : 'Simulação e comparação de versões'}
        </summary>
        <p className="text-sm text-muted-foreground">
          {en
            ? 'Use the same seed to repeat random events.'
            : 'Use a mesma semente para reproduzir sorteios. Mude o número para explorar outros resultados.'}
        </p>
        <form
          className="flex gap-2 flex-wrap"
          onSubmit={(e) => {
            e.preventDefault()
            setSeed(Number(new FormData(e.currentTarget).get('seed')))
          }}
        >
          <Input
            className="max-w-40"
            name="seed"
            aria-label={en ? 'Seed' : 'Semente'}
            type="number"
            min={0}
            max={4294967295}
            defaultValue={seed}
            required
          />
          <Button type="submit">{en ? 'Run with seed' : 'Testar com semente'}</Button>
        </form>
        <Regression
          {...{ base, source, en, seed }}
          run={(path, n) => {
            setSeed(n)
            play(path)
          }}
        />
      </details>
    </div>
  )
}
