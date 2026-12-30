import { useEffect, useRef, useState } from 'react'
import { AppDialog, Button, Input, ScrollArea, AppSelect } from '@/components'
import {
  BookOpen,
  Plus,
  SlidersHorizontal,
  Flag,
  GitFork,
  PenLine,
  Search,
  Check,
  Layers,
  ArrowRight,
} from 'lucide-react'
import { newPassage, type sections } from '../../../narrative/authoring'
import type { Story } from '../../../narrative/index'
import { Help } from './Help'

type Props = {
  docked: boolean
  nodes: ReturnType<typeof sections>
  active?: string
  source: string
  select: (id: string) => void
  edit: (text: string) => void
  en: boolean
  examples: () => void
  story?: Story
}
export function SceneList({
  docked,
  nodes,
  active,
  source,
  select,
  edit,
  en,
  examples,
  story,
}: Props) {
  const [expanded, expand] = useState(false)
  const [filter, search] = useState('')
  const [creating, create] = useState(false)
  const [title, name] = useState('')
  const [error, warn] = useState('')
  const viewport = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = viewport.current
    const item = box?.querySelector<HTMLElement>('[aria-current=true]')
    if (box && item)
      box.scrollTop +=
        item.getBoundingClientRect().top -
        box.getBoundingClientRect().top -
        box.clientHeight / 2 +
        item.clientHeight / 2
  }, [active, filter, expanded])
  useEffect(() => {
    search('')
  }, [active])
  const index = new Map(story?.scenes.map((s) => [s.id, s]))
  const written = (id: string) => index.get(id)?.blocks.some((b) => b.text.trim())
  const blank = nodes.filter((n) => !written(n.id))
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const items = nodes
    .map((n, i) => ({ ...n, number: i + 1 }))
    .filter((n) => normalize(n.title + ' ' + n.id).includes(normalize(filter.trim())))
  const world = en ? 'World and rules' : 'Universo e regras'
  const count = source ? nodes.length : 0
  return (
    <aside className="scene-rail min-w-0 text-sm" aria-label={en ? 'Scenes' : 'Cenas'}>
      {!docked && (
        <div className="flex items-center gap-2">
          {source && (
            <div className="min-w-0 flex-1">
              <AppSelect
                ariaLabel={en ? 'Switch scene' : 'Trocar cena'}
                value={active ?? '-'}
                onValueChange={(id) => {
                  select(id)
                  expand(false)
                }}
                options={[
                  ...nodes.map((n, i) => ({ value: n.id, label: i + 1 + ' · ' + n.title })),
                  { value: '-', label: world },
                ]}
              />
            </div>
          )}
          <Button
            size="sm"
            variant="outline"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            {source ? (en ? 'Scenes' : 'Cenas') : en ? 'How to start' : 'Como começar'}
          </Button>
          {!source && (
            <Button size="sm" variant="ghost" onClick={examples}>
              {en ? 'Examples' : 'Exemplos'}
            </Button>
          )}
        </div>
      )}
      <div className={expanded || docked ? 'outline-body' : 'hidden'}>
        <div className="scene-rail-head">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex gap-2 items-center font-semibold">
              <Layers className="size-4" />
              {en ? 'Scenes' : 'Cenas'}{' '}
              <span className="text-xs opacity-70 tabular-nums">{count}</span>
            </h2>
            {source && (
              <Button variant="outline" size="sm" onClick={() => create(true)}>
                <Plus />
                {en ? 'New scene' : 'Nova cena'}
              </Button>
            )}
          </div>
          {source && story && (
            <div className="space-y-2">
              <div className="scene-progress">
                <span
                  style={{ width: ((count - blank.length) / Math.max(count, 1)) * 100 + '%' }}
                />
              </div>
              <div className="flex flex-wrap justify-between text-xs items-center gap-1">
                <span>
                  {count - blank.length} {en ? 'of' : 'de'} {count} {en ? 'with text' : 'com texto'}
                </span>
                {!!blank.length && (
                  <button
                    className="inline-flex items-center gap-1 hover:underline cursor-pointer font-medium"
                    onClick={() => {
                      search('')
                      select((blank.find((n) => n.id !== active) ?? blank[0]).id)
                      expand(false)
                    }}
                  >
                    {en ? 'Next draft' : 'Próxima vazia'} <ArrowRight className="size-3" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="outline-content p-2">
          {!source && active && (
            <ScrollArea className="h-full">
              <div className="space-y-4 p-2">
                {[
                  [
                    en ? 'Write the opening' : 'Escreva a abertura',
                    en
                      ? 'Give the scene a title and write what happens.'
                      : 'Dê um título à cena e conte o que acontece.',
                  ],
                  [
                    en ? 'Offer a choice' : 'Crie uma escolha',
                    en
                      ? 'Link an action to a new scene.'
                      : 'Ligue uma ação do leitor a uma nova cena.',
                  ],
                  [
                    en ? 'Try the path' : 'Teste o caminho',
                    en
                      ? 'Play the draft and follow the choice.'
                      : 'Use Jogar para seguir a escolha como leitor.',
                  ],
                ].map(([label, detail], i) => (
                  <div className="flex gap-2" key={label}>
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-background border text-xs font-semibold">
                      {!i && written(active) ? (
                        <Check className="size-4 text-emerald-600" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <div>
                      <strong className="font-medium">{label}</strong>
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{detail}</p>
                    </div>
                  </div>
                ))}
                {!source && (
                  <Button size="sm" variant="outline" onClick={examples}>
                    <BookOpen />
                    {en ? 'Explore examples' : 'Explorar exemplos'}
                  </Button>
                )}
              </div>
            </ScrollArea>
          )}
          {source && (
            <div className="outline-search space-y-2">
              <div className="relative">
                <Search className="size-4 absolute top-2.5 left-2 text-muted-foreground" />
                <Input
                  className="pl-8 bg-background"
                  type="search"
                  aria-label={en ? 'Find scene' : 'Buscar cena'}
                  placeholder={en ? 'Find scene' : 'Buscar cena'}
                  value={filter}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
              <ScrollArea
                viewportRender={<div ref={viewport} />}
                className="outline-scroll max-h-[50dvh]"
              >
                <div className="space-y-1 pr-1">
                  {!items.length && <p>{en ? 'No scenes found' : 'Nenhuma cena encontrada'}</p>}
                  {items.map((n, i) => {
                    const scene = index.get(n.id)
                    const count = scene?.choices.length ?? 0
                    const Icon = !written(n.id) ? PenLine : scene?.end ? Flag : GitFork
                    const group = scene?.act && scene.act !== index.get(items[i - 1]?.id)?.act
                    return (
                      <div key={n.id}>
                        {group && <h3 className="scene-act">{scene.act}</h3>}
                        <button
                          type="button"
                          aria-current={active === n.id ? 'true' : undefined}
                          className="scene-link"
                          onClick={() => {
                            select(n.id)
                            expand(false)
                          }}
                        >
                          <span className="scene-number">{String(n.number).padStart(2, '0')}</span>
                          <span className="min-w-0">
                            <span className="block font-medium leading-snug [overflow-wrap:anywhere]">
                              {n.title || n.id}
                            </span>
                            {scene && (
                              <span className="mt-1 flex items-center gap-1 text-xs opacity-80">
                                <Icon className="size-3" />
                                {n.number === 1 ? (en ? 'Start · ' : 'Início · ') : ''}
                                {!written(n.id)
                                  ? en
                                    ? 'Needs text'
                                    : 'Sem texto'
                                  : scene.end
                                    ? en
                                      ? 'Ending'
                                      : 'Final'
                                    : count === 1
                                      ? en
                                        ? '1 choice'
                                        : '1 escolha'
                                      : count + (en ? ' choices' : ' escolhas')}
                              </span>
                            )}
                          </span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
        {source && (
          <div className="border-t px-1 py-1">
            <AppDialog open={creating} onOpenChange={create} title={en ? 'New scene' : 'Nova cena'}>
              <form
                className="space-y-2 p-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  try {
                    const next = newPassage(source, title)
                    edit(next.source)
                    select(next.id)
                    name('')
                    warn('')
                    search('')
                    create(false)
                    expand(false)
                  } catch {
                    warn(en ? 'Use a title without |' : 'Informe um título sem |')
                  }
                }}
              >
                <p className="text-xs text-muted-foreground">
                  {en
                    ? 'Connect it later with Add choice.'
                    : 'Use Adicionar escolha em outra cena para ligar as duas depois.'}
                </p>
                <Input
                  aria-label={en ? 'New title' : 'Novo título'}
                  placeholder={en ? 'New title' : 'Novo título'}
                  value={title}
                  onChange={(e) => name(e.target.value)}
                />
                <Button size="sm" disabled={!title.trim()} type="submit">
                  <Plus />
                  {en ? 'Create scene' : 'Criar cena'}
                </Button>
                {error && <p role="alert">{error}</p>}
              </form>
            </AppDialog>
            <div className="flex items-center">
              <Button
                size="sm"
                className="flex-1 justify-start"
                variant={active ? 'ghost' : 'secondary'}
                onClick={() => {
                  select('-')
                  expand(false)
                }}
              >
                <SlidersHorizontal />
                {world}
              </Button>
              <Help
                label={world}
                text={
                  en
                    ? 'Optional. Track decisions, items and points.'
                    : 'Opcional. Guarde decisões, itens e pontos para usar em outras cenas.'
                }
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
