import { Play } from 'lucide-react'
import { Button, ScrollArea } from '@/components'
import { AddChoice, PassageTools } from './PassageTools'
import type { Edge, Scene, Report, connections } from '../../../narrative/index'

type Props = ReturnType<typeof connections> & {
  node: Scene
  index: Map<string, Scene>
  routes: Report['routes']
  source: string
  en: boolean
  visit: (id: string) => void
  write: (id: string) => void
  manage: (id: string) => void
  play: (path: number[]) => void
  jump: (line: number) => void
  edit: (text: string) => void
}
export function MapInspector({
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
}: Props) {
  const focus = node.id
  function branch(edge: Edge, back: boolean) {
    const id = back ? edge.from : edge.to
    const scene = index.get(id)
    return (
      <div
        key={edge.line + ':' + edge.to}
        className="flex items-center gap-1 border-b py-1 last:border-none"
      >
        <button
          className="min-w-0 flex-1 text-left p-2 rounded-lg hover:bg-muted cursor-pointer [overflow-wrap:anywhere] disabled:cursor-default"
          type="button"
          disabled={!scene}
          onClick={() => visit(id)}
        >
          <span className="block text-sm font-medium">
            {!back && (
              <span className="mr-1.5 text-xs text-muted-foreground">#{edge.index + 1}</span>
            )}
            {edge.label}
          </span>
          <span className="block text-xs mt-1 text-muted-foreground">
            {back ? '← ' : edge.kind === 'return' ? '↩ ' : edge.kind === 'call' ? '↪ ' : '→ '}
            {scene?.title ?? id}
          </span>
          {!edge.path && (
            <span className="text-xs text-muted-foreground">
              {en ? 'No replay found' : 'Sem rota reproduzida'}
            </span>
          )}
        </button>
        {edge.path && (
          <Button
            size="icon"
            variant="ghost"
            title={en ? 'Play route' : 'Jogar rota'}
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
            <Play />
          </Button>
        )}
      </div>
    )
  }
  function section(back: boolean) {
    const list = (back ? incoming : outgoing).get(focus) ?? []
    return (
      <details open={!back || !node.choices.length} className="border-t py-2">
        <summary className="cursor-pointer text-sm font-semibold py-1">
          {back ? (en ? 'Incoming' : 'Entradas') : en ? 'Outgoing' : 'Saídas'} · {list.length}
        </summary>
        {list.map((edge) => branch(edge, back))}
        {!list.length && (
          <p className="text-sm text-muted-foreground">
            {back
              ? en
                ? 'No incoming links'
                : 'Sem entradas'
              : en
                ? 'End of this path'
                : 'Fim deste caminho'}
          </p>
        )}
      </details>
    )
  }
  return (
    <ScrollArea key={focus} className="min-h-0 border-t @3xl:border-l @3xl:border-t-0">
      <section className="p-4 space-y-3 [overflow-wrap:anywhere]">
        <div className="text-xs text-muted-foreground">
          {node.act || (en ? 'Selected scene' : 'Cena selecionada')}
        </div>
        <h2 className="font-serif text-xl leading-tight font-semibold">{node.title}</h2>
        <p className="line-clamp-3 text-sm text-muted-foreground">
          {node.blocks
            .map((b) => b.text)
            .join(' ')
            .trim() || (en ? 'This scene needs text.' : 'Esta cena ainda não tem texto.')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => write(focus)}>
            {en ? 'Edit scene' : 'Editar cena'}
          </Button>
          {Object.hasOwn(routes, focus) && (
            <Button size="sm" variant="outline" onClick={() => play(routes[focus])}>
              <Play />
              {en ? 'Play to here' : 'Jogar até aqui'}
            </Button>
          )}
        </div>
        <div>
          <div className="mb-3">
            <AddChoice key={focus} {...{ source, edit, id: focus, select: visit, en }} />
          </div>
          {section(false)}
          {section(true)}
        </div>
        <details className="border-t pt-3 text-sm">
          <summary className="cursor-pointer font-medium mb-2">
            {en ? 'Manage scene' : 'Gerenciar cena'}
          </summary>
          <Button size="sm" variant="outline" className="mb-2" onClick={() => manage(focus)}>
            {en ? 'Review scene' : 'Revisar cena'}
          </Button>
          <button
            type="button"
            className="text-xs text-muted-foreground underline underline-offset-2 cursor-pointer"
            onClick={() => jump(node.line)}
          >
            {en ? 'Open script' : 'Ver código'} · {node.id} · L{node.line}
          </button>
          <PassageTools {...{ source, edit, id: focus, select: visit, en }} />
        </details>
      </section>
    </ScrollArea>
  )
}
