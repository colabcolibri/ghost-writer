import { GuidedSelect } from './Help'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, ScrollArea } from '@/components'
import { connections, type Edge, type Story } from '../../../narrative/index'

type Point = { x: number; y: number }
type Layout = Record<string, Point>
function arrange(story: Story, edges: Edge[]) {
  const { outgoing } = connections(edges)
  const nodes = new Map(story.scenes.map((s) => [s.id, s]))
  const queue = [story.scenes[0].id]
  const levels = new Map([[queue[0], 0]])
  for (const key of queue) {
    for (const c of outgoing.get(key) ?? []) {
      if (!nodes.has(c.to) || levels.has(c.to)) continue
      levels.set(c.to, levels.get(key)! + 1)
      queue.push(c.to)
    }
  }
  // Push converging forward edges below all callers, leaving back edges for loops.
  const rank = new Map(queue.map((id, i) => [id, i]))
  for (const key of queue) {
    for (const c of outgoing.get(key) ?? []) {
      if ((rank.get(c.to) ?? -1) > rank.get(key)!)
        levels.set(c.to, Math.max(levels.get(c.to)!, levels.get(key)! + 1))
    }
  }
  const widths = new Map<number, number>()
  for (const s of story.scenes) {
    const row = levels.get(s.id) ?? -1
    widths.set(row, (widths.get(row) ?? 0) + 1)
  }
  const widest = Math.max(...widths.values())
  const counts = new Map<number, number>()
  return Object.fromEntries(
    story.scenes.map((s) => {
      const level = levels.get(s.id) ?? -1
      const column = counts.get(level) ?? 0
      counts.set(level, column + 1)
      return [
        s.id,
        {
          x: 32 + column * 222 + (widest - widths.get(level)!) * 111,
          y: 30 + (level + (widths.has(-1) ? 1 : 0)) * 117,
        },
      ]
    }),
  )
}
export function Diagram({
  edges,
  story,
  focus,
  center,
  routes,
  bookId,
  en,
}: {
  edges: Edge[]
  story: Story
  focus: string
  center: (s: string) => void
  routes: Record<string, number[]>
  bookId: string
  en: boolean
}) {
  const key = 'gw:layout:' + bookId
  const initial = useMemo(() => arrange(story, edges), [story, edges])
  const [saved, move] = useState<Layout>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}
    } catch {
      return {}
    }
  })
  const [zoom, scale] = useState(1)
  const [act, group] = useState('-')
  const [error, warn] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; start: Point; left: number; top: number } | null>(null)
  const position = (id: string) => (Object.hasOwn(saved, id) ? saved[id] : initial[id])
  const acts = Array.from(new Set(story.scenes.flatMap((s) => (s.act ? [s.act] : []))))
  const filtered = story.scenes.filter((s) => act === '-' || s.act === act)
  const ids = new Set(filtered.map((s) => s.id))
  const w = Math.max(600, ...filtered.map((s) => position(s.id).x + 256))
  const h = Math.max(310, ...filtered.map((s) => position(s.id).y + 138))
  function locate(id: string) {
    const { x, y } = position(id)
    const box = container.current
    if (box)
      box.scrollTo({
        left: Math.max(0, (x + 90) * zoom - box.clientWidth / 2),
        top: Math.max(0, (y + 32) * zoom - box.clientHeight / 2),
      })
  }
  useEffect(() => {
    if (!ids.has(focus)) group('-')
    locate(focus)
  }, [focus, zoom, act, initial])
  function persist(layout: Layout) {
    try {
      localStorage.setItem(key, JSON.stringify(layout))
    } catch {
      warn(true)
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {acts.length > 0 && (
          <GuidedSelect
            help={
              en
                ? 'Limit the diagram to one act.'
                : 'Mostra apenas as passagens de um ato. Use Iniciar ato na escrita para dividir o mapa.'
            }
            ariaLabel={en ? 'Act' : 'Ato'}
            options={[
              { value: '-', label: en ? 'All acts' : 'Todos os atos' },
              ...acts.map((value) => ({ value, label: value })),
            ]}
            value={act}
            onValueChange={(value) => {
              group(value)
              if (value !== '-') center(story.scenes.find((n) => n.act === value)!.id)
            }}
          />
        )}
        <Button size="sm" variant="outline" onClick={() => scale(Math.max(0.35, zoom - 0.15))}>
          −
        </Button>
        <span>{Math.round(zoom * 100)}%</span>
        <Button size="sm" variant="outline" onClick={() => scale(Math.min(2, zoom + 0.15))}>
          +
        </Button>
        <Button size="sm" variant="ghost" onClick={() => locate(focus)}>
          {en ? 'Center' : 'Centralizar'}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            move({})
            persist({})
            requestAnimationFrame(() => {
              const pos = initial[focus]
              container.current?.scrollTo(pos.x * zoom, pos.y * zoom)
            })
          }}
        >
          {en ? 'Auto layout' : 'Organizar mapa'}
        </Button>
      </div>
      {error && <p>{en ? 'Layout not saved' : 'Posições não salvas'}</p>}
      <ScrollArea
        orientation="both"
        viewportRender={<div ref={container} />}
        className="h-96 rounded-xl border bg-muted/30"
      >
        <div className="relative mx-auto" style={{ width: w * zoom, height: h * zoom }}>
          <div
            className="absolute origin-top-left"
            style={{ width: w, height: h, transform: 'scale(' + zoom + ')' }}
          >
            <svg
              aria-hidden="true"
              className="absolute inset-0 text-muted-foreground"
              width={w}
              height={h}
            >
              <defs>
                <marker
                  id="routeArrow"
                  markerWidth="7"
                  markerHeight="7"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <path fill="currentColor" d="M0 0 L6 3 L0 6Z" />
                </marker>
              </defs>
              {edges
                .filter((c) => ids.has(c.to) && ids.has(c.from))
                .map((c) => {
                  const a = position(c.from),
                    b = position(c.to)
                  const x = a.x + 90,
                    y = a.y + 60,
                    tx = b.x + 90,
                    ty = b.y
                  const d =
                    ty > y
                      ? 'M' +
                        x +
                        ' ' +
                        y +
                        ' C' +
                        x +
                        ' ' +
                        (y + 40) +
                        ' ' +
                        tx +
                        ' ' +
                        (ty - 40) +
                        ' ' +
                        tx +
                        ' ' +
                        ty
                      : 'M' +
                        (a.x + 180) +
                        ' ' +
                        (a.y + 30) +
                        ' C' +
                        (a.x + 242) +
                        ' ' +
                        (a.y + 86) +
                        ' ' +
                        (b.x + 230) +
                        ' ' +
                        (b.y - 14) +
                        ' ' +
                        (b.x + 180) +
                        ' ' +
                        (b.y + 21)
                  return (
                    <path
                      key={c.line + ':' + c.to}
                      d={d}
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={
                        c.kind === 'return'
                          ? '2 4'
                          : c.kind === 'call'
                            ? '6 4'
                            : !c.path
                              ? '10 6'
                              : undefined
                      }
                      strokeWidth={c.from === focus ? 2.3 : 1.35}
                      opacity={c.from === focus || c.to === focus ? 1 : 0.5}
                      markerEnd="url(#routeArrow)"
                    >
                      <title>{c.label}</title>
                    </path>
                  )
                })}
            </svg>
            {filtered.map((s) => {
              const pos = position(s.id)
              return (
                <Button
                  key={s.id}
                  variant={s.id === focus ? 'default' : 'outline'}
                  className="absolute flex h-[60px] w-[180px] touch-none flex-col items-start gap-0 overflow-hidden rounded-lg px-3 shadow-sm"
                  style={{ left: pos.x, top: pos.y }}
                  onClick={() => center(s.id)}
                  onPointerDown={(e) => {
                    drag.current = { id: s.id, start: pos, left: e.clientX, top: e.clientY }
                    e.currentTarget.setPointerCapture(e.pointerId)
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current
                    if (d?.id !== s.id) return
                    move({
                      ...saved,
                      [s.id]: {
                        x: Math.max(0, d.start.x + (e.clientX - d.left) / zoom),
                        y: Math.max(0, d.start.y + (e.clientY - d.top) / zoom),
                      },
                    })
                  }}
                  onLostPointerCapture={() => {
                    if (drag.current) {
                      drag.current = null
                      persist(saved)
                    }
                  }}
                >
                  <span className="w-full truncate text-left">{s.title}</span>
                  <small className="w-full truncate text-left opacity-75">
                    {s.end ? '◆ ' : ''}
                    {s.act ?? s.id} {!Object.hasOwn(routes, s.id) && '?'}
                  </small>
                </Button>
              )
            })}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
