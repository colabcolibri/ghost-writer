import { useState } from 'react'
import { Button, Input, ScrollArea } from '@/components'
import { BookOpen, Plus, SlidersHorizontal } from 'lucide-react'
import { newPassage, type sections } from '../../../narrative/authoring'
import { Help } from './Help'

type Props = {
  nodes: ReturnType<typeof sections>
  active?: string
  source: string
  select: (id: string) => void
  edit: (text: string) => void
  en: boolean
  examples: () => void
}
export function SceneList({ nodes, active, source, select, edit, en, examples }: Props) {
  const [filter, search] = useState('')
  const [title, name] = useState('')
  const [error, warn] = useState('')
  const first = nodes.length <= 1
  const steps = en
    ? [
        [
          'Write a scene',
          'A scene is a passage in the book. Write as many paragraphs as you need.',
        ],
        [
          'Give the reader a choice',
          '“Open the letter” might lead to a new scene called “The secret”.',
        ],
        [
          'Try both paths',
          'Return to the first scene to add another choice. Use Play to test each path.',
        ],
      ]
    : [
        [
          'Escreva uma cena',
          'Cada cena é uma passagem do livro. Escreva quantos parágrafos quiser.',
        ],
        ['Crie uma escolha', '“Abrir a carta” pode levar a uma nova cena chamada “O segredo”.'],
        [
          'Teste os caminhos',
          'Volte à primeira cena, crie outra escolha e use Jogar para testar as duas rotas.',
        ],
      ]
  return (
    <aside className="min-w-0 space-y-4 self-start rounded-xl border bg-muted/25 p-4 text-sm">
      {first && (
        <>
          <h3 className="font-serif text-lg font-semibold">
            {en ? 'Your first branch' : 'Sua primeira ramificação'}
          </h3>
          <ol className="space-y-4">
            {steps.map(([label, detail], i) => (
              <li className="flex items-start gap-3" key={label}>
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <div>
                  <strong className="font-medium">{label}</strong>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
          {!source && (
            <Button variant="outline" className="w-full" onClick={examples}>
              <BookOpen />
              {en ? 'Browse examples' : 'Ver modelos jogáveis'}
            </Button>
          )}
        </>
      )}
      {!!source && (
        <>
          {(!first || !active) && (
            <div className="space-y-2">
              <h3 className="font-medium">
                {en ? 'Scenes' : 'Cenas'} · {nodes.length}
              </h3>
              {nodes.length > 5 && (
                <Input
                  type="search"
                  aria-label={en ? 'Find scene' : 'Buscar cena'}
                  value={filter}
                  onChange={(e) => search(e.target.value)}
                  placeholder={en ? 'Find scene' : 'Buscar cena'}
                />
              )}
              <ScrollArea className="max-h-80">
                <div className="space-y-1 pr-2">
                  {nodes.map(
                    (n, i) =>
                      (n.id + ' ' + n.title).toLowerCase().includes(filter.toLowerCase()) && (
                        <Button
                          key={n.start}
                          size="sm"
                          className="w-full justify-start"
                          variant={n.id === active ? 'secondary' : 'ghost'}
                          aria-current={n.id === active ? 'true' : undefined}
                          onClick={() => select(n.id)}
                        >
                          <span aria-hidden className="text-xs tabular-nums opacity-60">
                            {i + 1}
                          </span>
                          <span className="truncate">{n.title || n.id}</span>
                        </Button>
                      ),
                  )}
                </div>
              </ScrollArea>
            </div>
          )}
          <details>
            <summary className="cursor-pointer text-xs font-medium">
              {en ? 'Create an unlinked scene' : 'Criar cena avulsa'}
            </summary>
            <form
              className="mt-2 space-y-2"
              onSubmit={(e) => {
                e.preventDefault()
                try {
                  const next = newPassage(source, title)
                  edit(next.source)
                  select(next.id)
                  name('')
                  warn('')
                  search('')
                } catch {
                  warn(en ? 'Use a title without |' : 'Informe um título sem |')
                }
              }}
            >
              <p className="text-xs text-muted-foreground">
                {en
                  ? 'Connect this scene later using Add choice.'
                  : 'Depois, use Adicionar escolha em outra cena para ligar as duas.'}
              </p>
              <Input
                aria-label={en ? 'New title' : 'Novo título'}
                placeholder={en ? 'New title' : 'Novo título'}
                value={title}
                onChange={(e) => name(e.target.value)}
              />
              <Button size="sm" type="submit" disabled={!title.trim()}>
                <Plus />
                {en ? 'Create scene' : 'Criar cena'}
              </Button>
              {error && <p role="alert">{error}</p>}
            </form>
          </details>
          <div className="flex items-center gap-1 border-t pt-3">
            <Button size="sm" variant={active ? 'ghost' : 'secondary'} onClick={() => select('-')}>
              <SlidersHorizontal />
              {en ? 'World and rules' : 'Universo e regras'}
            </Button>
            <Help
              label={en ? 'World and rules' : 'Universo e regras'}
              text={
                en
                  ? 'Optional. Store decisions, inventory or points here.'
                  : 'Opcional. Guarde decisões do leitor, itens e pontos para usar em outras cenas.'
              }
            />
          </div>
        </>
      )}
    </aside>
  )
}
