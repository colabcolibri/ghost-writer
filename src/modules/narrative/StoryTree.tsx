import { useMemo, useState, useRef, useEffect } from 'react'
import { Button, ScrollArea } from '@/components'
import { storyTree, type Edge, type Story } from '../../../narrative/index'
type Row = { id: string; depth: number; via?: Edge; ref?: boolean }
export function StoryTree({
  play,
  reset,
  story,
  edges,
  focus,
  select,
  en,
  matches,
}: {
  play: (path: number[]) => void
  reset: () => void
  story: Story
  edges: Edge[]
  focus: string
  select: (id: string) => void
  en: boolean
  matches?: Set<string>
}) {
  const tree = useMemo(() => storyTree(story, edges), [story, edges])
  const index = new Map(story.scenes.map((s) => [s.id, s]))
  const [closed, fold] = useState(new Set<string>())
  const viewport = useRef<HTMLDivElement>(null)
  const selected = useRef<HTMLDivElement>(null)
  function scroll() {
    const row = selected.current,
      box = viewport.current
    if (row && box) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }
  useEffect(scroll, [focus, matches])
  function locate(id: string) {
    reset()
    select(id)
    const next = new Set(closed)
    let link = tree.parent.get(id)
    while (link) {
      next.delete(link.from)
      link = tree.parent.get(link.from)
    }
    fold(next)
    requestAnimationFrame(scroll)
  }
  const stack: Row[] = tree.roots.map((id) => ({ id, depth: 0 })).reverse()
  const rows: Row[] = []
  while (stack.length) {
    const row = stack.pop()!
    if (!matches || matches.has(row.id)) rows.push(row)
    if (row.ref || (!matches && closed.has(row.id))) continue
    const children = tree.outgoing.get(row.id) ?? []
    for (let i = children.length - 1; i >= 0; i--) {
      const via = children[i]
      stack.push({ id: via.to, depth: row.depth + 1, via, ref: tree.parent.get(via.to) !== via })
    }
  }
  return (
    <div className="flex flex-col min-h-0 min-w-0 gap-2 p-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Button
          variant="outline"
          size="sm"
          disabled={!!matches}
          onClick={() => fold(new Set(index.keys()))}
        >
          {en ? 'Collapse all' : 'Recolher todos'}
        </Button>
        <Button variant="outline" size="sm" disabled={!!matches} onClick={() => fold(new Set())}>
          {en ? 'Expand all' : 'Expandir todos'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => locate(focus)}>
          {en ? 'Locate selection' : 'Localizar seleção'}
        </Button>
        <span>
          {en
            ? '↗ Shared path or cycle · ↩ Return · ? No replay found'
            : '↗ Caminho compartilhado ou ciclo · ↩ Retorno · ? Sem rota reproduzida'}
        </span>
      </div>
      <ScrollArea
        viewportRender={<div ref={viewport} />}
        className="min-h-0 flex-1 rounded-xl border text-sm"
      >
        <div className="relative p-2">
          {!rows.length && (en ? 'No results' : 'Nenhum resultado')}
          {rows.map(({ id, depth, via, ref }) => {
            const scene = index.get(id)
            const open = !closed.has(id)
            return (
              <div
                ref={id === focus && !ref ? selected : undefined}
                key={via ? via.line + ':' + id : id}
                style={{ marginLeft: matches ? 0 : 'min(' + depth * 14 + 'px,35%)' }}
                className="flex items-center border-b border-l last:border-b-0"
              >
                <div className="w-8 shrink-0 text-center">
                  {!ref && tree.outgoing.has(id) && !matches ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-expanded={open}
                      aria-label={
                        (open ? (en ? 'Collapse ' : 'Recolher ') : en ? 'Expand ' : 'Expandir ') +
                        id
                      }
                      onClick={() => {
                        const next = new Set(closed)
                        if (open) next.add(id)
                        else next.delete(id)
                        fold(next)
                      }}
                    >
                      {open ? '−' : '+'}
                    </Button>
                  ) : via?.kind === 'return' ? (
                    '↩'
                  ) : ref ? (
                    '↗'
                  ) : scene?.end ? (
                    '◆'
                  ) : (
                    '·'
                  )}
                </div>
                <button
                  type="button"
                  disabled={!scene}
                  aria-pressed={id === focus}
                  onClick={() => (ref || matches ? locate(id) : select(id))}
                  className="min-w-0 flex-1 rounded-md p-2 text-left break-words hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {via && (
                    <span className="block text-xs opacity-80">
                      {via.label} {!via.path && '?'}
                    </span>
                  )}
                  {scene?.title ?? id}{' '}
                  <small className="opacity-75">
                    {scene && id}
                    {scene?.act && ' · ' + scene.act}
                  </small>
                </button>
                {via?.path && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={
                      (en ? 'Replay branch ' : 'Reproduzir ramo ') +
                      via.from +
                      ' → ' +
                      id +
                      ' · ' +
                      via.label
                    }
                    onClick={() => play(via.path!)}
                  >
                    ▶
                  </Button>
                )}
              </div>
            )
          })}
        </div>{' '}
      </ScrollArea>
    </div>
  )
}
