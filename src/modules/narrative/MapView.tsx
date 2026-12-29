import { StoryTree } from './StoryTree'
import { PassageTools } from './PassageTools'
import { connections, type Report, type Edge } from '../../../narrative/index'
import { GuidedSelect } from './Help'
import { Diagram } from './Diagram'
import { useState, useMemo } from 'react'
import { Button, Input } from '@/components'
import type { Story } from '../../../narrative/index'

export function MapView({
  tree,
  setTree,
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
  tree: boolean
  setTree: (v: boolean) => void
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
  const [page, show] = useState(0)
  const index = useMemo(() => new Map(story.scenes.map((s) => [s.id, s])), [story])
  const node = index.get(active) ?? story.scenes[0]
  const focus = node.id
  const links = Object.hasOwn(dependencies, query) ? dependencies[query] : undefined
  const hits = new Set([...(links?.read ?? []), ...(links?.write ?? [])])
  const matches = story.scenes.filter((s) =>
    links
      ? hits.has(s.id)
      : !query || JSON.stringify(s).toLowerCase().includes(query.toLowerCase()),
  )
  const size = 20
  function branch(edge: Edge, back = false) {
    const id = back ? edge.from : edge.to
    return (
      <div key={edge.line + ':' + edge.to} className="space-y-1 break-words border-t py-2 text-sm">
        <span>{edge.label}</span>
        <div className="flex flex-wrap gap-1">
          <Button
            className="h-auto max-w-full whitespace-normal text-left"
            variant="outline"
            size="sm"
            disabled={!index.has(id)}
            onClick={() => center(id)}
          >
            {back ? '← ' : edge.kind === 'return' ? '↩ ' : edge.kind === 'call' ? '↪ ' : '→ '}
            {index.get(id)?.title ?? id} · {id}
          </Button>
          {edge.path ? (
            <Button
              variant="ghost"
              size="sm"
              aria-label={
                (en ? 'Play route ' : 'Jogar rota ') +
                edge.from +
                ' → ' +
                edge.to +
                ' · ' +
                edge.label
              }
              onClick={() => play(edge.path!)}
            >
              ▶ {en ? 'Play route' : 'Jogar rota'}
            </Button>
          ) : (
            <small>{en ? 'No replay found' : 'Sem rota reproduzida'}</small>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          aria-pressed={!tree}
          variant={!tree ? 'default' : 'outline'}
          onClick={() => setTree(false)}
        >
          {en ? 'Diagram' : 'Diagrama'}
        </Button>
        <Button
          size="sm"
          aria-pressed={tree}
          variant={tree ? 'default' : 'outline'}
          onClick={() => setTree(true)}
        >
          {en ? 'Story tree' : 'Árvore da história'}
        </Button>
        <span className="text-sm text-muted-foreground">
          {story.scenes.length} {en ? 'passages' : 'passagens'} · {edges.length}{' '}
          {en ? 'links' : 'ligações'} · {en ? 'Seed' : 'Semente'} {report.seed}{' '}
          {report.truncated && (en ? '· Partial search' : '· Busca parcial')}
        </span>
      </div>
      <div className="grid items-end gap-2 md:grid-cols-2">
        <Input
          aria-label={en ? 'Search the map' : 'Buscar no mapa'}
          value={query}
          onChange={(e) => {
            filter(e.target.value)
            show(0)
          }}
          placeholder={en ? 'Find scene, variable or text' : 'Buscar cena, variável ou texto'}
        />
        <GuidedSelect
          help={
            en
              ? 'Find passages that use or change a value.'
              : 'Localize passagens que consultam ou alteram a variável selecionada.'
          }
          ariaLabel={en ? 'Dependencies' : 'Dependências'}
          value={Object.hasOwn(story.initial, query) ? query : '-'}
          options={[
            { value: '-', label: en ? 'Variable dependencies' : 'Dependências de variável' },
            ...Object.keys(story.initial).map((value) => ({ value, label: value })),
          ]}
          onValueChange={(v) => {
            filter(v === '-' ? '' : v)
            show(0)
          }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {links && (
          <div className="w-full break-words text-sm">
            <p>
              {en ? 'Read by' : 'Consultada em'} · {links.read.join(', ') || '—'}
            </p>
            <p>
              {en ? 'Changed by' : 'Alterada em'} · {links.write.join(', ') || '—'}
            </p>
          </div>
        )}
        {!tree &&
          query &&
          matches.slice(page * size, (page + 1) * size).map((s) => (
            <Button
              className="h-auto max-w-full whitespace-normal"
              size="sm"
              key={s.id}
              variant={s.id === focus ? 'default' : 'outline'}
              onClick={() => center(s.id)}
            >
              {s.title} · {s.id}
            </Button>
          ))}
        {!tree && !matches.length && (en ? 'No results' : 'Nenhum resultado')}
        {!tree && query && matches.length > size && (
          <>
            <Button disabled={!page} onClick={() => show(page - 1)}>
              ←
            </Button>
            {page + 1}/{Math.ceil(matches.length / size)}
            <Button disabled={(page + 1) * size >= matches.length} onClick={() => show(page + 1)}>
              →
            </Button>
          </>
        )}
      </div>
      {tree ? (
        <StoryTree
          play={play}
          reset={() => filter('')}
          {...{ story, edges, focus, select: center, en }}
          matches={query ? new Set(matches.map((s) => s.id)) : undefined}
        />
      ) : (
        <Diagram {...{ story, focus, center, routes, bookId, en, edges }} />
      )}
      <section className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto break-words font-serif text-xl">
            {node.title} {node.end && '◆'}
          </h2>
          <Button variant="link" onClick={() => jump(node.line)}>
            {node.id} · L{node.line}
          </Button>
          <Button size="sm" variant="outline" onClick={() => write(focus)}>
            {en ? 'Edit passage' : 'Editar passagem'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => manage(focus)}>
            {en ? 'Review passage' : 'Revisar passagem'}
          </Button>
          {Object.hasOwn(routes, focus) && (
            <Button size="sm" onClick={() => play(routes[focus])}>
              {en ? 'Play to here' : 'Jogar até aqui'}
            </Button>
          )}
        </div>
        <PassageTools map key={focus} {...{ source, edit, id: focus, select: center, en }} />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <h3 className="mb-1 font-medium">
              {en ? 'Incoming' : 'Entradas'} · {incoming.get(focus)?.length ?? 0}
            </h3>
            {incoming.get(focus)?.map((e) => branch(e, true))}
          </div>
          <div className="min-w-0">
            <h3 className="mb-1 font-medium">
              {en ? 'Outgoing' : 'Saídas'} · {outgoing.get(focus)?.length ?? 0}
            </h3>
            {outgoing.get(focus)?.map((e) => branch(e))}
          </div>
        </div>
      </section>
    </div>
  )
}
