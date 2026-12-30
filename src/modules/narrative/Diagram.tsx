import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Crosshair, Maximize, Minus, Plus, LayoutGrid, Flag, GitFork, BookOpen } from 'lucide-react'
import { Button } from '@/components'
import { words, type Edge, type Story } from '../../../narrative/index'
import {
  arrange,
  connector,
  height,
  loadLayout,
  neighborhood,
  width,
  type Point,
  type Layout,
} from './map-layout'
import { useStoryConfirmation } from './useStoryConfirmation'

type Camera = Point & { scale: number }
export function Diagram({
  story,
  edges,
  focus,
  center,
  routes,
  bookId,
  en,
  local,
  act,
  matches,
}: {
  story: Story
  edges: Edge[]
  focus: string
  center: (s: string) => void
  routes: Record<string, number[]>
  bookId: string
  en: boolean
  act: string
  local: boolean
  matches?: Set<string>
}) {
  const key = 'gw:layout:' + bookId
  const [saved, move] = useState<Layout>(() => loadLayout(key))
  const [error, warn] = useState(false)
  const { confirmation, requestConfirmation } = useStoryConfirmation()
  const box = useRef<HTMLDivElement>(null)
  const [camera, set] = useState<Camera>({ x: 0, y: 0, scale: 1 })
  const drag = useRef<{
    id?: string
    start: Point
    origin: Point
    moved: boolean
    layout?: Layout
  } | null>(null)
  const auto = useMemo(() => arrange(story, edges), [story, edges])
  const positions = useMemo(
    () => (local ? neighborhood(focus, edges) : { ...auto, ...saved }),
    [local, focus, edges, auto, saved],
  )
  const scenes = story.scenes.filter(
    (s) =>
      Object.hasOwn(positions, s.id) && (local || act === '-' || s.act === act || s.id === focus),
  )
  const numbers = new Map(story.scenes.map((scene, i) => [scene.id, i + 1]))
  const visible = new Set(scenes.map((s) => s.id))
  const paths = edges.filter(
    (e) =>
      visible.has(e.from) && visible.has(e.to) && (!local || e.from === focus || e.to === focus),
  )
  const adjacent = (e: Edge) => e.from === focus || e.to === focus
  const points = scenes.map((s) => positions[s.id])
  function locate(fit: boolean) {
    const el = box.current
    if (!el || !el.clientWidth || !el.clientHeight) return
    const p = positions[focus]
    const left = Math.min(...points.map((p) => p.x)),
      right = Math.max(...points.map((p) => p.x)) + width
    const top = Math.min(...points.map((p) => p.y)),
      bottom = Math.max(...points.map((p) => p.y)) + height
    const scale = fit
      ? Math.min(1.05, el.clientWidth / (right - left + 80), el.clientHeight / (bottom - top + 80))
      : local
        ? 0.85
        : 0.8
    set({
      scale,
      x:
        !fit && focus === story.scenes[0].id
          ? 42 - p.x * scale
          : el.clientWidth / 2 - scale * (fit ? (left + right) / 2 : p.x + width / 2),
      y: el.clientHeight / 2 - scale * (fit ? (top + bottom) / 2 : p.y + height / 2),
    })
  }
  useLayoutEffect(() => {
    const el = box.current!
    function frame() {
      locate(local && scenes.length <= 10)
    }
    frame()
    const observer = new ResizeObserver(frame)
    observer.observe(el)
    return () => observer.disconnect()
  }, [focus, local, auto, act])
  function zoom(factor: number) {
    const el = box.current!
    const x = el.clientWidth / 2,
      y = el.clientHeight / 2
    set((c) => {
      const scale = Math.min(2, Math.max(0.05, c.scale * factor))
      return { scale, x: x + ((c.x - x) * scale) / c.scale, y: y + ((c.y - y) * scale) / c.scale }
    })
  }
  function persist(layout: Layout) {
    move(layout)
    try {
      localStorage.setItem(key, JSON.stringify(layout))
      warn(false)
    } catch {
      warn(true)
    }
  }
  function control(label: string, Icon: typeof Plus, action: () => void) {
    return (
      <Button
        size="icon"
        className="size-8"
        variant="ghost"
        title={label}
        aria-label={label}
        onClick={action}
      >
        <Icon />
      </Button>
    )
  }
  function finish() {
    const d = drag.current
    if (d?.layout) persist(d.layout)
    if (d?.id && !d.moved) center(d.id)
    drag.current = null
  }
  const outgoing = new Map<string, Edge[]>()
  for (const e of paths)
    if (e.from === focus) outgoing.set(e.to, [...(outgoing.get(e.to) ?? []), e])
  return (
    <div
      className={
        'relative h-full min-w-0 overflow-hidden bg-muted/25 ' + (local ? 'hidden @xl:block' : '')
      }
    >
      {confirmation}
      <div
        ref={box}
        className="absolute inset-0 bottom-12 touch-none cursor-grab active:cursor-grabbing select-none overflow-clip"
        style={{
          backgroundImage:
            'radial-gradient(circle, color-mix(in srgb,var(--foreground) 13%,transparent) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          const id = (e.target as HTMLElement).closest<HTMLElement>('[data-scene]')?.dataset.scene
          drag.current = {
            id,
            origin: id && !local ? positions[id] : camera,
            start: { x: e.clientX, y: e.clientY },
            moved: false,
          }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !e.isPrimary) return
          const dx = e.clientX - d.start.x,
            dy = e.clientY - d.start.y
          if (!d.moved && Math.hypot(dx, dy) < 5) return
          d.moved = true
          if (d.id && !local) {
            d.layout = {
              ...saved,
              [d.id]: { x: d.origin.x + dx / camera.scale, y: d.origin.y + dy / camera.scale },
            }
            move(d.layout)
          } else set({ ...camera, x: d.origin.x + dx, y: d.origin.y + dy })
        }}
        onPointerUp={(e) => {
          if (e.isPrimary) finish()
        }}
        onPointerCancel={() => {
          drag.current = null
          move(loadLayout(key))
        }}
      >
        <div
          className="absolute origin-top-left"
          style={{ transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.scale})` }}
        >
          <svg
            width="1"
            height="1"
            aria-hidden
            className="pointer-events-none absolute overflow-visible"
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
                <path fill="context-stroke" d="M0 0 L6 3 L0 6Z" />
              </marker>
            </defs>
            {paths
              .sort((a, b) => Number(adjacent(a)) - Number(adjacent(b)))
              .map((e) => (
                <path
                  key={e.line + ':' + e.to}
                  d={connector(positions[e.from], positions[e.to])}
                  stroke="currentColor"
                  fill="none"
                  markerEnd="url(#routeArrow)"
                  className={
                    e.kind === 'return'
                      ? 'text-violet-600'
                      : e.kind === 'call'
                        ? 'text-sky-600'
                        : e.from === focus
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-muted-foreground'
                  }
                  strokeDasharray={
                    e.kind === 'return' ? '3 5' : e.kind === 'call' ? '8 4' : undefined
                  }
                  strokeWidth={adjacent(e) ? 2 : 1.4}
                  opacity={adjacent(e) ? 1 : 0.4}
                />
              ))}
          </svg>
          {scenes.map((s) => {
            const selected = s.id === focus
            const first = s === story.scenes[0]
            const choices = outgoing.get(s.id)
            const count = words(s)
            const hint =
              local && choices
                ? choices.length > 1
                  ? choices.length + (en ? ' paths to this scene' : ' caminhos até aqui')
                  : choices[0].label
                : s.act ||
                  (count ? count + (en ? ' words' : ' palavras') : en ? 'Needs text' : 'Sem texto')
            const Icon = first ? BookOpen : s.end ? Flag : GitFork
            const label = first
              ? en
                ? 'Start'
                : 'Início'
              : s.end
                ? en
                  ? 'Ending'
                  : 'Final'
                : s.choices.length === 1
                  ? en
                    ? '1 choice'
                    : '1 escolha'
                  : s.choices.length + (en ? ' choices' : ' escolhas')
            return (
              <button
                type="button"
                key={s.id}
                data-scene={s.id}
                aria-pressed={selected}
                title={[s.title, s.act, s.id, ...(choices?.map((c) => c.label) ?? [])]
                  .filter(Boolean)
                  .join(' · ')}
                className={`absolute flex flex-col gap-1 rounded-xl border px-3 py-2 text-left shadow-sm transition-colors cursor-pointer focus-visible:ring-2 hover:border-primary ${selected ? 'bg-primary text-primary-foreground border-primary shadow-md ring-4 ring-primary/15' : s.end ? 'bg-card text-card-foreground border-emerald-500/60' : 'bg-card text-card-foreground'} ${matches?.has(s.id) ? 'ring-4 ring-amber-500/60' : ''}`}
                style={{ left: positions[s.id].x, top: positions[s.id].y, width, height }}
                onClick={(e) => {
                  if (!e.detail) center(s.id)
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) {
                    const p = positions[s.id]
                    set({
                      scale: 1,
                      x: (box.current!.clientWidth - width) / 2 - p.x,
                      y: (box.current!.clientHeight - height) / 2 - p.y,
                    })
                  }
                }}
              >
                <span className="flex items-center gap-1.5 text-xs font-medium w-full whitespace-nowrap">
                  <Icon className="size-3.5" />
                  {label}
                  <span className="ml-auto truncate tabular-nums opacity-75">
                    {!Object.hasOwn(routes, s.id) && '? '}
                    {local && choices ? (
                      <span className="font-semibold">
                        {choices.map((e) => '#' + (e.index + 1)).join(' · ')}
                      </span>
                    ) : (
                      (en ? 'Scene ' : 'Cena ') + numbers.get(s.id)
                    )}
                  </span>
                </span>
                <span className="line-clamp-3 shrink-0 text-sm leading-[17px] font-semibold [overflow-wrap:anywhere]">
                  {s.title || s.id}
                </span>
                <span className="mt-auto block w-full truncate text-xs opacity-75">{hint}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="absolute bottom-0 inset-x-0 flex h-12 items-center justify-center gap-1 border-t bg-card px-2 text-xs">
        {control(en ? 'Zoom out' : 'Diminuir zoom', Minus, () => zoom(1 / 1.2))}
        <span className="w-10 text-center tabular-nums">{Math.round(camera.scale * 100)}%</span>
        {control(en ? 'Zoom in' : 'Aumentar zoom', Plus, () => zoom(1.2))}
        {control(en ? 'Fit map' : 'Enquadrar mapa', Maximize, () => locate(true))}
        {control(en ? 'Center scene' : 'Centralizar cena', Crosshair, () => locate(false))}
        {!local &&
          control(en ? 'Auto layout' : 'Organizar mapa', LayoutGrid, () =>
            requestConfirmation({
              title: en ? 'Reset layout?' : 'Reorganizar o mapa?',
              description: en
                ? 'This replaces manually adjusted positions.'
                : 'As posições manuais serão substituídas pelo arranjo automático.',
              confirmLabel: en ? 'Reset' : 'Organizar',
              destructive: false,
              onConfirm: () => {
                persist({})
                const p = auto[focus]
                set({
                  scale: 1,
                  x: (box.current!.clientWidth - width) / 2 - p.x,
                  y: (box.current!.clientHeight - height) / 2 - p.y,
                })
              },
            }),
          )}
        {error && <span role="alert">{en ? 'Layout not saved' : 'Posições não salvas'}</span>}
      </div>
    </div>
  )
}
