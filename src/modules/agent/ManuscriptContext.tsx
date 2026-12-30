import { createContext, useContext, useState, type ReactNode } from 'react'
import { BookOpen, TextQuote, X } from 'lucide-react'
import { Button, Input, AppDialog } from '@/components'

type Section = { id: string; title: string }
import type { Focus } from '@/lib/manuscript-message'
type StudioState = { sections: Section[]; current?: string; review?: () => void; waiting?: string }
type Value = {
  studio?: StudioState
  register: (value?: StudioState) => void
  selection: Focus[]
  change: (items: Focus[]) => void
  attach: (item: Focus) => void
  chapters: Section[]
}
const Context = createContext<Value | null>(null)
export function ManuscriptProvider({
  children,
  chapters,
  open,
}: {
  children: ReactNode
  chapters: Section[]
  open: () => void
}) {
  const [studio, register] = useState<StudioState>()
  const [selection, change] = useState<Focus[]>([])
  function attach(item: Focus) {
    change((prev) => [item, ...prev.filter((s) => s.id !== item.id || s.text !== item.text)])
    open()
  }
  return (
    <Context.Provider value={{ studio, register, selection, change, attach, chapters }}>
      {children}
    </Context.Provider>
  )
}
export function useManuscript() {
  return useContext(Context)!
}

export function ManuscriptPicker({
  interactive,
  en,
  enabled,
  resume,
}: {
  interactive: boolean
  en: boolean
  enabled: boolean
  resume: () => void
}) {
  const { studio, chapters, selection, change } = useManuscript()
  const [show, setShow] = useState(false)
  const [search, filter] = useState('')
  const items = interactive ? studio?.sections : chapters
  const label = interactive
    ? en
      ? 'Choose scenes'
      : 'Escolher cenas'
    : en
      ? 'Choose chapters'
      : 'Escolher capítulos'
  const matches =
    items?.filter((i) =>
      (i.title + ' ' + i.id).toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? []
  const current = items?.find((i) => i.id === studio?.current)
  return (
    <>
      <div className="flex items-center flex-wrap gap-1 text-xs">
        {enabled && items?.length ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => {
              filter('')
              setShow(true)
            }}
          >
            <BookOpen />
            {label}
          </Button>
        ) : null}
        {enabled && current && (
          <span className="min-w-0 flex-1 truncate text-muted-foreground" title={current.title}>
            {en ? 'Open' : 'Em foco'} · {current.title}
          </span>
        )}
        {studio?.review && (
          <Button size="sm" variant="secondary" onClick={studio.review}>
            {en ? 'Review proposal' : 'Revisar proposta'}
          </Button>
        )}
        {!enabled && selection.length > 0 && (
          <Button size="sm" variant="outline" onClick={resume}>
            {en ? 'Resume context to include selection' : 'Retomar contexto para incluir seleção'}
          </Button>
        )}
      </div>
      {selection.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selection.map((s, i) => (
            <Button
              type="button"
              key={i}
              size="sm"
              variant="secondary"
              className="max-w-full h-7 text-xs"
              title={s.title + ' · ' + (s.text || s.id)}
              aria-label={(en ? 'Remove ' : 'Remover ') + s.title + ' ' + (s.text || s.id)}
              onClick={() => change(selection.filter((item) => item !== s))}
            >
              {s.text ? <TextQuote /> : <BookOpen />}
              <span className="truncate">
                {s.title}
                {s.text && ' · “' + s.text + '”'}
              </span>
              <X />
            </Button>
          ))}
        </div>
      )}
      {enabled && studio?.waiting && (
        <p role="status" className="text-xs text-muted-foreground">
          {studio.waiting}
        </p>
      )}
      {show && (
        <AppDialog open onOpenChange={setShow} title={label}>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {en
                ? 'The coauthor receives the IDs and titles in your next message and can read the saved text on demand.'
                : 'O próximo pedido inclui os títulos e identificadores marcados. O coautor pode consultar o texto salvo de cada um.'}
            </p>
            <Input
              aria-label={label}
              placeholder={en ? 'Search by title or ID' : 'Buscar por título ou ID'}
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            {!matches.length && <p role="status">{en ? 'No results' : 'Nenhum resultado'}</p>}
            <div className="divide-y">
              {matches.map(({ id, title }) => {
                const checked = selection.some((s) => s.id === id && !s.text)
                return (
                  <label
                    key={id}
                    className="flex items-center gap-3 p-2 text-sm cursor-pointer hover:bg-muted"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        change(
                          checked
                            ? selection.filter((s) => s.id !== id || s.text)
                            : [...selection, { id, title }],
                        )
                      }
                    />
                    <span className="break-words">
                      {title}
                      <small className="block text-muted-foreground">{id}</small>
                    </span>
                  </label>
                )
              })}
            </div>
            <div className="sticky bottom-0 flex justify-end bg-background py-2">
              <Button onClick={() => setShow(false)}>
                {en ? 'Done' : 'Concluir'} · {selection.length}
              </Button>
            </div>
          </div>
        </AppDialog>
      )}
    </>
  )
}
