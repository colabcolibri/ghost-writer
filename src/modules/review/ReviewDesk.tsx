import { ChapterHistory } from './ChapterHistory'
import { ReviewTriage } from './ReviewTriage'
import { ReviewSummary } from './ReviewSummary'
import { Comparison } from './Comparison'
import { ReviewActions } from './ReviewActions'

import { ArrowUpRight, BookOpen, Layers, RefreshCw } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import { buildComparisonPrompt } from '@/lib/audit-prompts'
import type { ReviewScope } from '@/types/review'
import type { BookKind } from '@/types/book'
import { useReview } from './use-review'

interface Props {
  bookId: string
  kind: BookKind
  onScope: (scope: ReviewScope) => void
  initialScope: ReviewScope
  flush: () => Promise<boolean>
  onOpen: (id: string) => void
  ask: (prompt: string) => void
  onResearch:()=>void
  onIssues: (id?:string) => void
}
export function ReviewDesk(props: Props) {
  const { initialScope: scope, onScope: setScope } = props
  return <Report key={props.bookId + scope} {...props} scope={scope} switchTo={setScope} />
}
function Report({
  bookId,
  kind,
  flush,
  onOpen,
  ask,
  onIssues,onResearch,
  scope,
  switchTo,
}: Props & { scope: ReviewScope; switchTo: (scope: ReviewScope) => void }) {
  const { t, locale } = useI18n()
  const {
    report: r,
    error,
    loading,
    offset,
    setOffset,
    pair,
    setPair,
    refresh,
  } = useReview(bookId, scope, flush)
  const collection = scope === 'collection'
  const format = (n: number) => n.toLocaleString(locale)
  if (error)
    return (
      <div role="alert" className="space-y-3 rounded-xl border p-5 text-sm">
        <p>{t('desk.unavailable')}</p>
        <Button
          variant="outline"
          onClick={() => {
            setPair([])
            setOffset(0)
            refresh()
          }}
        >
          {t('library.retry')}
        </Button>
        {collection && (
          <Button variant="ghost" onClick={() => switchTo('book')}>
            {t('desk.book')}
          </Button>
        )}
      </div>
    )
  if (!r) return <p role="status">{t('common.loading')}</p>
  const book = {
    bookId,
    bookKind: kind,
    editorialProfiles: r.editorialProfiles,
    title: r.title,
    collectionId: r.collectionId ?? undefined,
  }
  const peak = Math.max(1, ...r.rows.map((row) => row.words))
  return (
    <section aria-busy={loading} className="space-y-4 pb-16 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-muted p-1">
          <Button
            size="sm"
            variant={!collection ? 'outline' : 'ghost'}
            aria-pressed={!collection}
            onClick={() => switchTo('book')}
          >
            <BookOpen />
            {t('desk.book')}
          </Button>
          {r.collectionId && (
            <Button
              size="sm"
              variant={collection ? 'outline' : 'ghost'}
              aria-pressed={collection}
              onClick={() => switchTo('collection')}
            >
              <Layers />
              {t('desk.collection')}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('desk.refresh')}
            disabled={loading}
            onClick={refresh}
          >
            <RefreshCw />
          </Button>
        </div>
        <ReviewActions
          book={book}
          collection={collection}
          disabled={loading || (collection && r.count < 2)}
          ask={ask}
        />
      </div>
      {collection && r.count < 2 && (
        <p>
          {locale === 'en'
            ? 'Add a second volume to compare books.'
            : 'Adicione um segundo volume para comparar livros.'}
        </p>
      )}
      <ReviewSummary report={r} kind={kind} onIssues={()=>onIssues()} />
      {r.research && <Button variant="outline" className="h-auto whitespace-normal text-left" onClick={onResearch}>
        {locale==='en'?'Check research':'Conferir pesquisas'} · {r.research.pending} {locale==='en'?'references to check':'referências a conferir'} · {r.research.gaps} {locale==='en'?'gaps':'lacunas'}
      </Button>}
      {Boolean(r.priorities?.length) && (
        <section className="divide-y rounded-xl border bg-card px-4">
          <h3 className="py-3 font-semibold">
            {locale === 'en' ? 'Open suggestions' : 'Sugestões em aberto'}
          </h3>
          {r.priorities?.map((item) => (
            <article key={item.id} className="flex flex-wrap items-center gap-2 py-3">
              <div className="min-w-0 flex-1 basis-64">
                <strong>{item.title}</strong>
                <p className="text-muted-foreground">{item.detail}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={()=>onIssues(item.id)}>{locale==='en'?'View suggestion':'Ver sugestão'}</Button>
              {item.chapterId && (item.bookId ? item.bookId === bookId : !collection) && (
                <Button size="sm" variant="outline" onClick={() => onOpen(item.chapterId!)}>
                  {locale === 'en' ? 'Open chapter' : 'Abrir capítulo'}
                </Button>
              )}
            </article>
          ))}
        </section>
      )}
      {!loading && (
        <details>
          <summary className="cursor-pointer text-muted-foreground">
            {locale === 'en' ? 'Suggest a review priority' : 'Sugerir prioridade de revisão'}
          </summary>
          <ReviewTriage
            focusId={pair.length === 1 ? pair[0].id : undefined}
            key={JSON.stringify([r.snapshot, pair])}
            report={r}
            bookId={bookId}
            offset={offset}
            kind={kind}
            ask={ask}
            flush={flush}
          />
        </details>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-xl font-semibold">
          {t(collection ? 'desk.volumes' : 'desk.chapters')} · {r.count}
        </h3>
        {pair.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setPair([])}>
            {t('desk.clear')}
          </Button>
        )}
      </div>
      {pair.length < 2 && (
        <p className="text-muted-foreground">{t(collection ? 'desk.hint' : 'desk.selectHint')}</p>
      )}
      {pair.length === 2 &&
        !loading &&
        r.selection &&
        r.selection.every((edge, i) => edge.id === pair[i]?.id) && (
          <Comparison
            edges={r.selection}
            reverse={() => setPair([...pair].reverse())}
            prepare={() =>
              ask(
                buildComparisonPrompt(
                  bookId,
                  scope,
                  pair.map((p) => p.id),
                  locale,
                  kind,
                ),
              )
            }
          />
        )}
      <div className="divide-y overflow-hidden rounded-2xl border bg-card">
        {r.rows.map((row, i) => {
          const selected = pair.findIndex((item) => item.id === row.id)
          return (
            <div
              key={row.id}
              data-selected={selected >= 0}
              className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/40 data-[selected=true]:bg-primary/10"
            >
              <Button
                variant={selected < 0 ? 'outline' : 'default'}
                size="sm"
                aria-pressed={selected >= 0}
                aria-label={t('desk.select') + ' ' + row.title}
                disabled={loading}
                className="w-10 tabular-nums"
                onClick={() =>
                  setPair(
                    selected >= 0
                      ? pair.filter((p) => p.id !== row.id)
                      : [...pair.slice(-1), { id: row.id, title: row.title }],
                  )
                }
              >
                {selected < 0 ? offset + i + 1 : String.fromCharCode(65 + selected)}
              </Button>
              <div className="min-w-32 flex-1">
                <p className="break-words font-medium">{row.title}</p>
                <p className="text-muted-foreground">
                  {format(row.words)} {t('desk.words')} · {t('desk.alerts')} {row.alerts}
                  {row.missing > 0
                    ? ' · ' + t('desk.missing') + ' ' + row.missing
                    : row.empty > 0
                      ? ' · ' + t('desk.empty') + ' ' + row.empty
                      : ''}
                </p>
                {row.repeatedParagraphs?.map((match) => (
                  <p key={match.id} className="mt-1 text-xs text-primary">
                    {t('desk.repeated', {
                      count: match.count,
                      other: r.rows.find((x) => x.id === match.id)?.title ?? match.id,
                    })}
                  </p>
                ))}
                <div className="mt-2 h-1 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary/60"
                    style={{ width: (100 * row.words) / peak + '%' }}
                  />
                </div>
              </div>
              {!collection && <ChapterHistory bookId={bookId} chapter={row} flush={flush} ask={ask} />}
              {r.rows[i + 1] && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={loading}
                  onClick={() => setPair([row, r.rows[i + 1]].map(({ id, title }) => ({ id, title })))}
                >
                  {locale === 'en' ? 'Compare with next' : 'Comparar com próximo'}
                </Button>
              )}
              <span className="tabular-nums">
                {collection
                  ? row.ready + ' / ' + row.total
                  : t(row.ready ? 'desk.done' : 'desk.pending')}
              </span>
              {collection ? (
                <a
                  href={'?book=' + encodeURIComponent(row.id) + '&view=overview'}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('desk.open') + ' ' + row.title}
                  className="rounded-lg p-2 hover:bg-muted"
                >
                  <ArrowUpRight className="size-4" />
                </a>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('desk.open') + ' ' + row.title}
                  onClick={() => onOpen(row.id)}
                >
                  <ArrowUpRight />
                </Button>
              )}
            </div>
          )
        })}
      </div>
      {(offset > 0 || r.nextOffset !== null) && (
        <div className="flex justify-between">
          <Button
            variant="outline"
            disabled={loading || !offset}
            onClick={() => setOffset(Math.max(0, offset - 10))}
          >
            {t('desk.prev')}
          </Button>
          <Button
            variant="outline"
            disabled={loading || r.nextOffset === null}
            onClick={() => setOffset(r.nextOffset ?? offset)}
          >
            {t('desk.next')}
          </Button>
        </div>
      )}
    </section>
  )
}
