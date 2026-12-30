import { changeLines } from './change-lines'
import { useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { AppDialog, AppSelect, Button, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { requestJson } from '@/lib/book-repository'

type Entry = { hash: string; date: string; message: string }
type Page = {
  offset: number
  continuation?: string
  content: string
  revision: string
  nextOffset: number | null
  totalChars: number
}
interface Props {
  bookId: string
  chapter: { id: string; title: string }
  flush: () => Promise<boolean>
  ask: (prompt: string) => void
}

export function ChapterHistory(props: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <History />
        {t('desk.versions')}
      </Button>
      {open && (
        <AppDialog
          open
          onOpenChange={setOpen}
          title={props.chapter.title}
          description={t('desk.historyHint')}
          maxWidthClass="sm:max-w-3xl"
        >
          <Viewer
            {...props}
            ask={(prompt) => {
              setOpen(false)
              props.ask(prompt)
            }}
          />
        </AppDialog>
      )}
    </>
  )
}
function Viewer({ bookId, chapter, ask, flush }: Props) {
  const { t, locale } = useI18n()
  const [entries, setEntries] = useState<Entry[]>()
  const [from, setFrom] = useState('')
  const [page, setPage] = useState<Page>()
  const [error, setError] = useState(false)
  const [cursor, setCursor] = useState<{ offset: number; revision?: string }>({ offset: 0 })
  const url =
    '/api/books/' +
    encodeURIComponent(bookId) +
    '/review/versions?chapterId=' +
    encodeURIComponent(chapter.id)
  useEffect(() => {
    const c = new AbortController()
    const { signal } = c
    setError(false)
    setPage(undefined)
    void (async () => {
      if (!(await flush())) throw Error()
      signal.throwIfAborted()
      if (!from) {
        const { entries } = await requestJson<{ entries: Entry[] }>(url, { signal })
        if (!signal.aborted) {
          setEntries(entries)
          setFrom((entries[1]??entries[0])?.hash ?? '')
        }
      } else {
        const result = await requestJson<Page>(
          url +
            '&from=' +
            from +
            '&offset=' +
            cursor.offset +
            (cursor.revision ? '&revision=' + cursor.revision : ''),
          { signal },
        )
        if (!signal.aborted) setPage(result)
      }
    })().catch(() => {
      if (!signal.aborted) setError(true)
    })
    return () => c.abort()
  }, [url, from, cursor, flush])
  return (
    <div className="space-y-4 text-sm">
      {entries?.length ? (
        <AppSelect
          ariaLabel={t('desk.versions')}
          value={from}
          className="w-full"
          onValueChange={(v) => {
            setCursor({ offset: 0 })
            setFrom(v)
          }}
          options={entries.map((e) => ({
            value: e.hash,
            label: e.hash.slice(0,7)+' · '+new Date(e.date).toLocaleString(locale) + ' · ' + e.message,
          }))}
        />
      ) : null}
      {error ? (
        <p role="alert">{t('desk.unavailable')}</p>
      ) : entries?.length === 0 ? (
        <p>{t('desk.noVersions')}</p>
      ) : !page ? (
        <p role="status">{t('common.loading')}</p>
      ) : !page.totalChars ? (
        <p>{t('desk.noChanges')}</p>
      ) : (
        <>
          <ScrollArea className="max-h-[45vh]">
            <div className="space-y-3 pr-2">
              {changeLines(page.content, page.offset, page.continuation).map(({ kind, text }, i) => (
                <div
                  key={i}
                  className={
                    kind === 'after'
                      ? 'rounded-xl border-l-4 border-emerald-500 bg-emerald-500/10 p-4'
                      : kind === 'before'
                        ? 'rounded-xl border-l-4 border-destructive/70 bg-destructive/5 p-4'
                        : 'px-4 text-muted-foreground'
                  }
                >
                  {(kind === 'before' || kind === 'after') && (
                    <p className="mb-1 text-xs font-semibold">
                      {t(kind === 'before' ? 'desk.savedVersion' : 'desk.currentVersion')}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words font-serif text-base leading-relaxed">
                    {text || '¶'}
                  </p>
                </div>
              ))}
            </div>
          </ScrollArea>
          <div className="flex flex-wrap gap-2">
            {cursor.offset !== 0 && (
              <Button size="sm" variant="outline" onClick={() => setCursor({ offset: 0 })}>
                {t('desk.restartDiff')}
              </Button>
            )}
            {page.nextOffset !== null && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCursor({ offset: page.nextOffset!, revision: page.revision })}
              >
                {t('desk.next')}
              </Button>
            )}
            <Button
              size="sm"
              onClick={() =>
                ask(
                  t('desk.versionPrompt') +
                    '\n' +
                    JSON.stringify({ bookId, chapterId: chapter.id, from, revision: page.revision }),
                )
              }
            >
              {t('desk.compare')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
