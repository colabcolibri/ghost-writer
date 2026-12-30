import { KnowledgeTrees } from './KnowledgeTrees'
import {
  MaterialFilters,
  matchesAccess,
  type AudienceProps,
  audienceSettings,
} from './MaterialAccess'
import { catalogSearch } from '@/lib/catalog-search'
import { researchRequest } from '@/lib/research-chat'
import type { LibraryTarget } from '@/lib/library-target'
import { Destination, MoveToCollection } from './CollectionControls'
import { NewReference } from './NewReference'
import { useEffect, useState } from 'react'
import { BookOpen, ExternalLink, Search, Trash2 } from 'lucide-react'
import { AppConfirmDialog, Button, Input } from '@/components'
import { useI18n } from '@/i18n'
import { useLiveSync } from '@/hooks/use-live-sync'
import {
  type ResearchEntry,
  type Research,
  type ResearchCatalog,
  type ResearchSource,
} from '@/lib/research'
import { deleteResearch, catalog, researchAction } from './repository'

import { BibliographyButton } from './BibliographyButton'
export { BibliographyButton }
function Citation({ source: s }: { source: ResearchSource }) {
  const en = useI18n().locale === 'en'
  const href = s.doi ? 'https://doi.org/' + s.doi : s.url
  return (
    <div className="min-w-0 space-y-1 break-words">
      {href ? (
        <a
          className="font-medium text-primary underline underline-offset-2"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {s.title} <ExternalLink className="inline size-3" />
        </a>
      ) : (
        <strong>{s.title}</strong>
      )}
      <p className="text-xs text-muted-foreground">
        {[s.author, s.year, s.doi, s.isbn, s.location].filter(Boolean).join(' · ')}
      </p>
      {s.evidence && <p className="border-l-2 pl-3">{s.evidence}</p>}
      <p className="text-xs text-muted-foreground">
        {en ? 'Recorded' : 'Registrada'} {new Date(s.accessedAt).toLocaleDateString()} ·{' '}
        {s.checkedAt
          ? en
            ? 'Checked by author'
            : 'Conferida pelo autor'
          : en
            ? 'To check'
            : 'A conferir'}
      </p>
    </div>
  )
}

type Props = AudienceProps & {
  bookId: LibraryTarget
  chapters: { id: string; title: string }[]
  ask?: (text: string) => void
  onChapter?: (id: string) => void
  focus?: string
  sources: boolean
}
export function ResearchPanel({
  bookId,
  tomes,
  audience,
  setAudience,
  chapters,
  ask,
  onChapter,
  focus,
  sources,
}: Props) {
  const en = useI18n().locale === 'en'
  const collectionOnly = typeof bookId !== 'string'
  const [destination, setDestination] = useState<Research['scope']>(
    collectionOnly ? 'collection' : 'book',
  )
  const [accessFilter, setAccessFilter] = useState('all')
  const { volume, future } = audienceSettings(audience)
  const section = sources ? 'sources' : 'research'
  const [data, setData] = useState<ResearchCatalog>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, select] = useState(focus)
  const [archive, setArchive] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Research>()
  const deleteLabel = en ? 'Delete research' : 'Excluir pesquisa'
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion((v) => v + 1)
  useLiveSync(['knowledge', 'history'], refresh)
  useEffect(() => {
    let active = true
    window.addEventListener('writer-research', refresh)
    void catalog(bookId, section, volume)
      .then((next) => {
        if (active) {
          setData(next)
          if (!next.hasCollection) setDestination('book')
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
      window.removeEventListener('writer-research', refresh)
    }
  }, [bookId, version, focus, section, volume])
  useEffect(() => {
    select(focus)
    setArchive(false)
    setQuery('')
  }, [focus])
  const items = data?.items ?? []
  const current = items.filter((r) => r.archived === archive)
  const matches = catalogSearch(query)
  async function update(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      refresh()
      setBusy(false)
    }
  }
  async function confirmDelete() {
    if (!pendingDelete || busy) return
    const item = pendingDelete
    setBusy(true)
    setError('')
    try {
      await deleteResearch(bookId, item)
      setData(
        (current) =>
          current && {
            ...current,
            items: current.items.filter((r) => r.id !== item.id || r.scope !== item.scope),
          },
      )
      if (selected === item.id) select(undefined)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  async function run(body: object) {
    setBusy(true)
    setError('')
    try {
      const result = await researchAction(bookId, body)
      select(result.archived === archive ? result.id : undefined)
      setQuery('')
      refresh()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  function change(item: Research, action: 'check' | 'archive', value: boolean, index?: number) {
    return run({
      action,
      value,
      index,
      scope: item.scope,
      id: item.id,
      expectedRevision: item.updatedAt,
    })
  }
  function moveButton(item: ResearchEntry) {
    return (
      data?.hasCollection &&
      !item.archived &&
      !item.partial &&
      item.access?.active &&
      item.scope === 'book' && (
        <MoveToCollection
          research
          name={item.question}
          disabled={busy}
          move={() => run({ action: 'move', id: item.id, expectedRevision: item.updatedAt })}
        />
      )
    )
  }
  const filter = (
    <Input
      type="search"
      className="min-w-0 flex-1"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      aria-label={en ? 'Search' : 'Buscar'}
      placeholder={en ? 'Search topic or source' : 'Buscar tema ou fonte'}
    />
  )
  const visible = current.filter(
    (r) =>
      matchesAccess(r, accessFilter, future) &&
      matches(
        [r.question, r.summary, ...r.sources.map((s) => s.title + ' ' + (s.author || ''))].join(
          ' ',
        ),
      ),
  )
  const refs = (data?.references ?? []).filter(
    (entry) =>
      matchesAccess(entry, accessFilter, future) &&
      matches(entry.label, entry.source.author, entry.source.doi, entry.source.isbn),
  )
  const treeProps = {
    target: bookId,
    section,
    trees: data?.trees ?? [],
    volume,
    future,
    busy,
    filtering: !!query.trim() || accessFilter !== 'all' || archive,
    update,
  } as const
  return (
    <section className="space-y-4 pb-12 text-sm">
      {error && (
        <div role="alert" className="text-destructive">
          {error}{' '}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setError('')
              refresh()
            }}
          >
            {en ? 'Retry' : 'Atualizar'}
          </Button>
        </div>
      )}
      {!data && !error && <p role="status">{en ? 'Loading…' : 'Carregando…'}</p>}
      {data && (
        <MaterialFilters
          shared={data.hasCollection && !collectionOnly}
          tomes={tomes}
          audience={audience}
          select={(value) => {
            if (value !== audience) {
              setData(undefined)
              setAudience(value)
              refresh()
            }
          }}
          filter={accessFilter}
          change={setAccessFilter}
          disabled={busy}
        />
      )}
      {sources ? (
        <>
          <div className="flex flex-wrap gap-2">
            {filter}
            {data && (
              <NewReference
                bookId={bookId}
                shared={data.hasCollection && !collectionOnly}
                saved={() => {
                  setQuery('')
                  refresh()
                }}
              />
            )}
            {!future && <BibliographyButton bookId={bookId} volume={volume} />}
          </div>
          {data && !refs.length && (
            <p>{en ? 'No matching sources.' : 'Nenhuma fonte encontrada.'}</p>
          )}
          <KnowledgeTrees {...treeProps} items={refs}>
            {(entry, move, toggle) => (
              <article className="space-y-2 bg-card p-4">
                <div className="flex items-start flex-wrap gap-2">
                  <div className="min-w-36 flex-1">
                    {collectionOnly || entry.access?.active ? (
                      <Citation source={entry.source} />
                    ) : (
                      <strong>{entry.label}</strong>
                    )}
                  </div>
                  {toggle}
                  {move}
                </div>
                {items
                  .filter((item) => item.scope === entry.scope && entry.parents.includes(item.id))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-xs text-muted-foreground">{item.question}</span>
                      {moveButton(item)}
                    </div>
                  ))}
              </article>
            )}
          </KnowledgeTrees>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {filter}
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              aria-pressed={archive}
              onClick={() => {
                setArchive(!archive)
                select(undefined)
              }}
            >
              {archive ? (en ? 'Active' : 'Ativas') : en ? 'Archived' : 'Arquivadas'}
            </Button>
          </div>
          {!archive && (
            <div className="rounded-xl border bg-card p-4 space-y-2">
              {!collectionOnly && data?.hasCollection && (
                <Destination value={destination} change={setDestination} disabled={busy} />
              )}
              <div className="flex flex-wrap gap-2">
                {ask && (
                  <Button
                    size="sm"
                    disabled={busy || !query.trim()}
                    onClick={() => ask(researchRequest(en, destination, query))}
                  >
                    {en ? 'Ask Coauthor' : 'Pesquisar com Coautor'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || query.trim().length < 3 || query.length > 250}
                  onClick={() => run({ action: 'crossref', query, scope: destination })}
                >
                  <Search />
                  {busy
                    ? en
                      ? 'Working…'
                      : 'Aguarde…'
                    : en
                      ? 'Search Crossref'
                      : 'Consultar Crossref'}
                </Button>
              </div>
              <p className="text-muted-foreground text-xs">
                {en
                  ? 'Crossref receives only the typed query. Results are saved as unverified references.'
                  : 'O Crossref recebe apenas a busca digitada. Os resultados ficam salvos como referências a conferir.'}
              </p>
            </div>
          )}
          {data &&
            selected &&
            selected === focus &&
            !items.some((item) => item.id === selected) && (
              <p role="status" className="text-muted-foreground">
                {en
                  ? 'This research is no longer available.'
                  : 'Esta pesquisa não está mais disponível.'}
              </p>
            )}
          {data && !visible.length && (
            <p className="text-muted-foreground">
              {en ? 'No matching research.' : 'Nenhuma pesquisa encontrada.'}
            </p>
          )}
          <KnowledgeTrees
            {...treeProps}
            items={visible.sort((a, b) => Number(b.id === selected) - Number(a.id === selected))}
          >
            {(r, move, toggle) => {
              const available = collectionOnly || !!r.access?.active
              const expanded = available && selected === r.id
              return (
                <article key={r.id} className="bg-card p-4 space-y-3">
                  <div className="flex flex-wrap items-start gap-2">
                    <Button
                      className="h-auto min-w-0 flex-1 justify-start whitespace-normal break-words px-0 text-left font-serif text-base"
                      variant="ghost"
                      disabled={!available}
                      aria-expanded={expanded}
                      onClick={() => select(expanded ? undefined : r.id)}
                    >
                      <BookOpen />
                      <span className="min-w-0">{r.question}</span>
                    </Button>
                    {toggle}
                    {move}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      title={deleteLabel}
                      aria-label={deleteLabel + ' · ' + r.question}
                      disabled={busy || !available || r.partial}
                      onClick={() => setPendingDelete(r)}
                    >
                      <Trash2 />
                      <span className="hidden sm:inline">{en ? 'Delete' : 'Excluir'}</span>
                    </Button>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {[
                      r.scope === 'book' ? (en ? 'Book' : 'Livro') : en ? 'Collection' : 'Coleção',
                      {
                        agent: en ? 'Coauthor' : 'Coautor',
                        crossref: 'Crossref',
                        chat: en ? 'Chat' : 'Conversa',
                        author: en ? 'Author' : 'Autor',
                      }[r.origin],
                      new Date(r.updatedAt).toLocaleDateString(),
                      r.sources.length +
                        (r.sources.length === 1
                          ? en
                            ? ' source'
                            : ' fonte'
                          : en
                            ? ' sources'
                            : ' fontes'),
                      r.gaps.length + (en ? ' gaps' : ' lacunas'),
                    ].join(' · ')}
                  </p>
                  {expanded && (
                    <>
                      <p className="whitespace-pre-wrap break-words">{r.summary}</p>
                      {r.gaps.map((gap, i) => (
                        <p key={i} className="text-muted-foreground">
                          {en ? 'Open question' : 'A verificar'} · {gap}
                        </p>
                      ))}
                      {r.bookId === bookId &&
                        chapters
                          .filter((c) => r.chapterIds.includes(c.id))
                          .map((c) => (
                            <Button
                              key={c.id}
                              size="sm"
                              variant="outline"
                              onClick={() => onChapter?.(c.id)}
                            >
                              {c.title}
                            </Button>
                          ))}
                      {r.partial && (
                        <p className="text-xs text-muted-foreground">
                          {en
                            ? 'Some references are inactive. Manage access in Sources.'
                            : 'Há fontes inativas. Gerencie o acesso na aba Fontes.'}
                        </p>
                      )}
                      {r.sources.map((s, i) => (
                        <div
                          key={i}
                          className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                        >
                          <Citation source={s} />
                          {!archive && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => change(r, 'check', !s.checkedAt, r.sourceIndexes[i])}
                            >
                              {s.checkedAt
                                ? en
                                  ? 'Undo check'
                                  : 'Desmarcar'
                                : en
                                  ? 'Mark checked'
                                  : 'Marcar como conferida'}
                            </Button>
                          )}
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        {!archive && ask && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              ask(
                                (en
                                  ? 'Check sources and gaps in this research. Cite passages and do not edit the book. '
                                  : 'Confira fontes e lacunas desta pesquisa. Cite passagens e não edite o livro. ') +
                                  'gw_research id=' +
                                  r.id,
                              )
                            }
                          >
                            {en ? 'Discuss with Coauthor' : 'Conferir com Coautor'}
                          </Button>
                        )}
                        {!archive && !r.partial && ask && r.bookId === bookId && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              ask(
                                (en
                                  ? 'Update the research using gw_research and gw_record_research. Preserve evidence and list gaps. '
                                  : 'Atualize a pesquisa usando gw_research e gw_record_research. Preserve evidências e liste lacunas. ') +
                                  'scope=' +
                                  r.scope +
                                  ' id=' +
                                  r.id +
                                  ' expectedRevision=' +
                                  r.updatedAt,
                              )
                            }
                          >
                            {en ? 'Update research' : 'Atualizar pesquisa'}
                          </Button>
                        )}
                        {moveButton(r)}
                        {!archive && !r.partial && data?.hasCollection && r.scope === 'book' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              run({
                                action: 'save',
                                origin: 'author',
                                input: {
                                  scope: 'collection',
                                  question: r.question,
                                  summary: r.summary,
                                  gaps: r.gaps,
                                  chapterIds: r.chapterIds,
                                  sources: r.sources.map(({ accessedAt, checkedAt, ...s }) => s),
                                },
                              })
                            }
                          >
                            {en
                              ? 'Save a copy for all volumes'
                              : 'Salvar cópia para todos os volumes'}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => change(r, 'archive', !archive)}
                        >
                          {archive ? (en ? 'Restore' : 'Restaurar') : en ? 'Archive' : 'Arquivar'}
                        </Button>
                      </div>
                    </>
                  )}
                </article>
              )
            }}
          </KnowledgeTrees>
        </>
      )}
      {pendingDelete && (
        <AppConfirmDialog
          open
          destructive
          onOpenChange={(open) => {
            if (!open) setPendingDelete(undefined)
          }}
          title={
            pendingDelete.scope === 'collection'
              ? en
                ? 'Delete research from the collection?'
                : 'Excluir pesquisa da coleção?'
              : en
                ? 'Delete research from this book?'
                : 'Excluir pesquisa deste livro?'
          }
          description={
            pendingDelete.scope === 'collection'
              ? en
                ? 'This removes the research and its source records from all volumes. Manuscripts and other research will remain unchanged.'
                : 'Todos os volumes perderão esta pesquisa e os registros de fontes dela. Os manuscritos e as outras pesquisas serão preservados.'
              : en
                ? 'This removes the research and its source records from this book. The manuscript and other research will remain unchanged.'
                : 'A pesquisa e seus registros de fontes serão excluídos deste livro. O manuscrito e as outras pesquisas serão preservados.'
          }
          confirmLabel={deleteLabel}
          onConfirm={confirmDelete}
        >
          <p className="break-words font-medium">{pendingDelete.question}</p>
        </AppConfirmDialog>
      )}
    </section>
  )
}
