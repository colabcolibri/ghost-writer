import { Button } from '@/components'
import type { BookThreadsData } from '@/types/book'
import { confirmed, eventText } from '@/lib/event-links'
import { eventRoutes } from '../../../narrative/event-routes'
import type { Story, Report } from '../../../narrative/index'

export function PlotMemory({
  report,
  play,
  data,
  en,
  book,
  story,
  write,
  manage,
  dirty,
}: {
  report: Report
  play: (path: number[]) => void
  data?: BookThreadsData
  en: boolean
  book: string
  story: Story
  write: (id: string) => void
  manage: () => void
  dirty: boolean
}) {
  const witness = eventRoutes(story, report)
  const titles = new Map(story.scenes.map((s) => [s.id, s.title]))
  const threads = data?.threads.filter((t) => t.status !== 'abandoned' && t.beats.length) ?? []
  const facts = data?.canon.filter(confirmed) ?? []
  return (
    <section className="plot-panel">
      <div className="plot-heading">
        <h3>{en ? 'Threads and facts' : 'Fios e fatos'}</h3>
        <Button size="sm" variant="outline" disabled={dirty} onClick={manage}>
          {en ? 'Edit threads and facts' : 'Editar fios e fatos'}
        </Button>
      </div>
      <p className="max-w-prose text-sm text-muted-foreground">
        {dirty
          ? en
            ? 'Save your scenes before linking events.'
            : 'Salve as cenas para poder vincular acontecimentos.'
          : en
            ? 'Record what happened and why in a thread. Choose Collection to continue it in another volume. Only confirmed facts belong in every route.'
            : 'Em um fio, registre o que aconteceu e por quê. Escolha Coleção para continuar o fio em outro volume. Se o resultado depende de uma escolha, indique o caminho no resumo.'}
      </p>
      {data && (
        <div className="divide-y border-t">
          {threads.map((t) => {
            const events = new Map(t.beats.map((b) => [b.id, b]))
            return (
              <details key={t.id} className="py-3">
                <summary className="cursor-pointer text-sm font-medium">
                  {t.title}{' '}
                  <span className="text-muted-foreground">
                    {' '}
                    ·{' '}
                    {t.scope === 'collection'
                      ? en
                        ? 'Collection'
                        : 'Coleção'
                      : en
                        ? 'Book'
                        : 'Livro'}{' '}
                    · {t.beats.length}{' '}
                    {t.beats.length === 1 ? (en ? 'event' : 'evento') : en ? 'events' : 'eventos'}
                  </span>
                </summary>
                <ol className="ml-1 mt-2 space-y-3 border-l pl-4 text-sm">
                  {t.beats.map((b) => {
                    const cause = b.causeId && events.get(b.causeId)
                    const localPair =
                      cause &&
                      (!cause.bookId || cause.bookId === book) &&
                      (!b.bookId || b.bookId === book)
                    const route = localPair ? witness(cause.chapterId, b.chapterId) : undefined
                    return (
                      <li key={b.id}>
                        {b.bookId && b.bookId !== book ? (
                          <span className="text-xs text-muted-foreground">
                            {b.bookId} · {b.chapterId}
                          </span>
                        ) : titles.has(b.chapterId) ? (
                          <Button
                            className="h-auto max-w-full whitespace-normal text-left p-0"
                            variant="link"
                            onClick={() => write(b.chapterId)}
                          >
                            {titles.get(b.chapterId)}
                          </Button>
                        ) : (
                          <span className="text-destructive">
                            {en ? 'Missing scene' : 'Cena ausente'} · {b.chapterId}
                          </span>
                        )}
                        <p>{b.summary}</p>
                        {cause && (
                          <p className="text-xs text-muted-foreground">
                            {en ? 'Caused by' : 'Causa'} · {eventText(cause, book)}
                          </p>
                        )}
                        {localPair &&
                          (route ? (
                            <Button
                              size="sm"
                              variant="link"
                              className="p-0"
                              onClick={() => play(route)}
                            >
                              {en
                                ? 'Play route through both scenes'
                                : 'Jogar rota pelas duas cenas'}
                            </Button>
                          ) : (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {en
                                ? 'No tested route visited both scenes in this order. Check choices and conditions.'
                                : 'Nenhuma rota testada passou pelas duas cenas nessa ordem. Confira as escolhas e condições.'}
                            </p>
                          ))}
                      </li>
                    )
                  })}
                </ol>
              </details>
            )
          })}
          <details className="pt-3">
            <summary className="cursor-pointer text-sm font-medium">
              {en ? 'Confirmed facts' : 'Fatos confirmados'} · {facts.length}
            </summary>
            {facts.length ? (
              <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
                {facts.map((f) => (
                  <li key={f.id}>
                    {f.statement}{' '}
                    <span className="text-xs text-muted-foreground">
                      {[f.sourceBookId, f.sourceChapterId].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {en
                  ? 'Confirm a fact in Canon to keep it available to the coauthor.'
                  : 'Confirme um fato no cânone para que o coautor possa recuperá-lo em outras conversas.'}
              </p>
            )}
          </details>
        </div>
      )}
    </section>
  )
}
