import {
  GitFork,
  Network,
  ListTree,
  Maximize2,
  Minimize2,
  ArrowLeft,
  Search,
  X,
  SlidersHorizontal,
} from 'lucide-react'
import { StoryTree } from './StoryTree'
import { MapInspector } from './MapInspector'
import { connections, type Report } from '../../../narrative/index'
import { Help } from './Help'
import { Diagram } from './Diagram'
import { useState, useMemo, useEffect } from 'react'
import { Button, Input, ScrollArea, AppSelect } from '@/components'
import type { Story } from '../../../narrative/index'

export type MapMode = 'local' | 'diagram' | 'tree'
export function MapView({
  mode,
  setMode,
  report,
  bookId,
  story,
  en,
  jump,
  play,
  active,
  select: center,
  write,
  source,
  edit,
  manage,
}: {
  mode: MapMode
  setMode: (v: MapMode) => void
  report: Report
  bookId: string
  story: Story
  en: boolean
  jump: (line: number) => void
  play: (path: number[]) => void
  active: string
  select: (id: string) => void
  write: (id: string) => void
  source: string
  edit: (text: string) => void
  manage: (id: string) => void
}) {
  const { edges, routes, dependencies } = report

  const { incoming, outgoing } = useMemo(() => connections(edges), [edges])
  const [query, filter] = useState('')
  const [act, group] = useState('-')
  const [variable, depend] = useState('-')
  const [filters, toggle] = useState(false)
  const [expanded, expand] = useState(false)
  const [history, remember] = useState<string[]>([])
  const index = useMemo(() => new Map(story.scenes.map((s) => [s.id, s])), [story])
  const node = index.get(active) ?? story.scenes[0]
  const focus = node.id
  const endings = story.scenes.filter((s) => s.end).length
  const acts = Array.from(new Set(story.scenes.flatMap((s) => (s.act ? [s.act] : []))))
  const links = Object.hasOwn(dependencies, variable) ? dependencies[variable] : undefined
  const searching = !!query.trim() || variable !== '-' || act !== '-'
  const matches = useMemo(() => {
    if (!searching) return undefined
    const norm = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    const q = norm(query.trim())
    const hits = new Set([...(links?.read ?? []), ...(links?.write ?? [])])
    return new Set(
      story.scenes
        .filter(
          (s) =>
            (act === '-' || s.act === act) &&
            (variable === '-' || hits.has(s.id)) &&
            (!q ||
              norm(
                [
                  s.id,
                  s.act,
                  s.title,
                  ...s.blocks.map((b) => b.text),
                  ...s.choices.map((c) => c.label),
                  JSON.stringify(s.effects),
                  JSON.stringify(s.choices),
                  ...s.blocks.map((b) => JSON.stringify(b.guards)),
                ].join(' '),
              ).includes(q)),
        )
        .map((s) => s.id),
    )
  }, [query, act, variable, links, story, searching])
  function reset() {
    group('-')
    depend('-')
    filter('')
  }
  function visit(id: string) {
    if (act !== '-' && index.get(id)?.act !== act) group('-')
    if (focus !== id) remember((h) => [...h.slice(-49), focus])
    center(id)
  }
  let previous = history.length - 1
  while (previous >= 0 && (!index.has(history[previous]) || history[previous] === focus)) previous--
  useEffect(() => {
    if (!expanded) return
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) expand(false)
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [expanded])
  return (
    <div className={expanded ? 'fixed inset-0 z-40 bg-background p-3 flex flex-col' : 'min-w-0'}>
      <div
        className={
          '@container flex flex-col min-h-0 overflow-hidden rounded-xl border bg-card ' +
          (expanded ? 'flex-1' : '')
        }
      >
        <div className="flex flex-wrap gap-2 items-center border-b p-2">
          <div className="flex items-center rounded-lg bg-muted p-1">
            {(
              [
                ['local', GitFork, en ? 'Paths' : 'Caminhos'],
                ['diagram', Network, en ? 'Diagram' : 'Diagrama'],
                ['tree', ListTree, en ? 'Story tree' : 'Árvore'],
              ] as const
            ).map(([id, Icon, label]) => (
              <Button
                key={id}
                size="sm"
                variant={mode === id ? 'default' : 'ghost'}
                className="gap-1 px-2 text-xs"
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
              >
                <Icon />
                {label}
              </Button>
            ))}
          </div>
          <div className="relative min-w-36 flex-1">
            <Search className="absolute left-2 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8 pr-8"
              aria-label={en ? 'Search the map' : 'Buscar no mapa'}
              value={query}
              onChange={(e) => filter(e.target.value)}
              placeholder={en ? 'Scene or text' : 'Cena ou texto'}
            />
            {searching && (
              <Button
                className="absolute right-0 top-0"
                variant="ghost"
                size="icon"
                aria-label={en ? 'Reset' : 'Limpar busca e filtros'}
                onClick={reset}
              >
                <X />
              </Button>
            )}
          </div>
          <Button
            variant={filters ? 'secondary' : 'outline'}
            size="sm"
            aria-expanded={filters}
            onClick={() => toggle(!filters)}
          >
            <SlidersHorizontal />
            {en ? 'Filters' : 'Filtros'}
            {act !== '-' || variable !== '-' ? ' •' : ''}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-pressed={expanded}
            aria-label={en ? 'Expand map' : 'Ampliar mapa'}
            onClick={() => expand(!expanded)}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </div>
        {filters && (
          <div className="grid gap-2 p-2 border-b @md:grid-cols-2">
            <AppSelect
              ariaLabel={en ? 'Act' : 'Ato'}
              value={act}
              options={[
                { value: '-', label: en ? 'All acts' : 'Todos os atos' },
                ...acts.map((value) => ({ value, label: value })),
              ]}
              onValueChange={(value) => {
                group(value)
                const first = story.scenes.find((s) => s.act === value)
                if (first && node.act !== value) {
                  remember((h) => [...h.slice(-49), focus])
                  center(first.id)
                }
              }}
            />
            <AppSelect
              ariaLabel={en ? 'Dependencies' : 'Dependências'}
              value={variable}
              options={[
                { value: '-', label: en ? 'All variables' : 'Todas as variáveis' },
                ...Object.keys(story.initial).map((value) => ({ value, label: value })),
              ]}
              onValueChange={depend}
            />
          </div>
        )}
        {matches && mode !== 'tree' && (
          <ScrollArea className="max-h-32 border-b">
            <div className="p-2 text-sm">
              <strong>
                {matches.size} {en ? 'results' : 'resultados'}
              </strong>
              {[...matches].map((id) => (
                <Button
                  key={id}
                  variant={id === focus ? 'secondary' : 'ghost'}
                  className="flex w-full justify-start text-left whitespace-normal h-auto"
                  size="sm"
                  onClick={() => visit(id)}
                >
                  {index.get(id)?.title}{' '}
                  {links?.read.includes(id) && (en ? '· reads' : '· consulta')}{' '}
                  {links?.write.includes(id) && (en ? '· writes' : '· altera')}
                </Button>
              ))}
            </div>
          </ScrollArea>
        )}
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-1.5 text-xs text-muted-foreground">
          <Button
            size="sm"
            variant="ghost"
            disabled={previous < 0}
            onClick={() => {
              const id = history[previous]
              if (act !== '-' && index.get(id)?.act !== act) group('-')
              center(id)
              remember(history.slice(0, previous))
            }}
          >
            <ArrowLeft />
            {en ? 'Back' : 'Voltar'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => visit(story.scenes[0].id)}>
            {en ? 'Start' : 'Início'}
          </Button>
          <span className="ml-auto">
            {story.scenes.length} {en ? 'scenes' : 'cenas'} · {edges.length}{' '}
            {en ? 'links' : 'ligações'} · {endings}{' '}
            {endings === 1 ? (en ? 'ending' : 'final') : en ? 'endings' : 'finais'}
          </span>
          <Help
            label={en ? 'Map' : 'Mapa'}
            text={
              (en
                ? 'Read left to right. Drag the background to pan. In Diagram, drag scenes to rearrange. Dashes indicate calls, dots indicate returns. ? means no replay was found. Seed '
                : 'Leia da esquerda para a direita. Arraste o fundo para navegar. Em Diagrama, arraste as cenas para organizar. Traços indicam chamadas, pontos indicam retornos. ? indica cena sem rota reproduzida. Semente ') +
              report.seed +
              (report.truncated ? (en ? ' · Partial search' : ' · Busca parcial') : '')
            }
          />
        </div>
        <div
          className={
            'grid min-h-0 @3xl:grid-cols-[minmax(0,1fr)_18rem] ' +
            (mode === 'local' ? '@max-xl:grid-rows-1 @max-xl:h-[65dvh] ' : '') +
            (expanded
              ? 'flex-1 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] @3xl:grid-rows-1'
              : 'grid-rows-[clamp(25rem,63dvh,48rem)_24rem] @3xl:grid-rows-[clamp(30rem,66dvh,55rem)]')
          }
        >
          {mode === 'tree' ? (
            <StoryTree {...{ play, reset, story, edges, focus, select: visit, en, matches }} />
          ) : (
            <Diagram
              {...{ story, focus, center: visit, routes, bookId, en, edges, matches }}
              act={act}
              local={mode === 'local'}
            />
          )}
          <MapInspector
            {...{
              node,
              index,
              routes,
              source,
              en,
              visit,
              write,
              manage,
              play,
              jump,
              edit,
              incoming,
              outgoing,
            }}
          />
        </div>
      </div>
    </div>
  )
}
