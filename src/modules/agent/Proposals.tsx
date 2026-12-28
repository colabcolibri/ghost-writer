import { lazy, Suspense, useState } from 'react'
import { FileCheck2 } from 'lucide-react'
import { AppDialog, Button } from '@/components'
import { useI18n } from '@/i18n'
import { requestJson } from '@/lib/book-repository'

const Memory = lazy(() => import('./CoauthorMemory'))
type Suggestion = {
  chapterId: string
  id: string
  title: string
  search: string
  replace: string
  reason: string
  stale: boolean
  version: string
}
export function Proposals({
  bookId,
  flush,
  reload,
}: {
  bookId: string
  flush: () => Promise<boolean>
  reload: () => Promise<void>
}) {
  const { t } = useI18n()
  const url = '/api/books/' + encodeURIComponent(bookId) + '/proposals'
  const [open, setOpen] = useState(false)
  const [remember, setRemember] = useState(false)
  const [decision, setDecision] = useState<{ chapterId: string; note: string }>()
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState<Suggestion[]>([])
  const [error, setError] = useState('')
  async function review(item?: Suggestion, action?: 'accept' | 'reject') {
    setOpen(true)
    setBusy(true)
    setRemember(false)
    setDecision(undefined)
    setError('')
    try {
      if (item) {
        if (action === 'accept' && !(await flush())) throw Error(t('app.saveError'))
        await requestJson(url, {
          method: 'POST',
          body: JSON.stringify({ id: item.id, version: item.version, action }),
        })
        const sample = (text: string) => (text.length > 90 ? text.slice(0, 89) + '…' : text)
        const preferred = action === 'accept' ? item.replace : item.search
        const avoided = action === 'accept' ? item.search : item.replace
        setDecision({
          chapterId: item.chapterId,
          note:
            preferred && avoided
              ? t('workshop.prefer', { preferred: sample(preferred), avoided: sample(avoided) })
              : '',
        })
        if (action === 'accept') await reload()
      }
      setItems(await requestJson<Suggestion[]>(url))
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button size="sm" className="h-8 gap-1.5 px-2" variant="ghost" onClick={() => void review()} disabled={busy}>
        <FileCheck2 />
        {t('suggestions.title')}
      </Button>
      <AppDialog
        open={open}
        onOpenChange={setOpen}
        title={t('suggestions.title')}
        description={t('suggestions.about')}
        maxWidthClass="w-[94vw] sm:max-w-4xl"
      >
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {decision && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-3 text-sm">
            <span>{t('workshop.remember')}</span>
            <Button
              size="sm"
              variant="outline"
              aria-expanded={remember}
              onClick={() => setRemember(!remember)}
            >
              {t('workshop.tools')}
            </Button>
            {remember && (
              <div className="w-full bg-card rounded-xl p-4">
                <Suspense fallback={<span role="status">{t('common.loading')}</span>}>
                  <Memory bookId={bookId} chapterId={decision.chapterId} draftNote={decision.note} />
                </Suspense>
              </div>
            )}
          </div>
        )}
        {!decision && !items.length && !busy && !error && (
          <p className="text-muted-foreground text-sm">{t('suggestions.empty')}</p>
        )}
        {items.map((item) => (
          <article key={item.id} className="space-y-3 border-b py-4 text-sm">
            <h3 className="font-semibold">{item.title}</h3>
            <p>{item.reason}</p>
            {item.stale && (
              <p role="status" className="text-muted-foreground">
                {t('desk.staleEdit')}
              </p>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-xl bg-muted p-4">
                <h4 className="mb-2 font-semibold">{t('suggestions.before')}</h4>
                <p className="whitespace-pre-wrap break-words">{item.search}</p>
              </div>
              <div className="min-w-0 rounded-xl bg-primary/10 p-4">
                <h4 className="mb-2 font-semibold">{t('suggestions.after')}</h4>
                <p className="whitespace-pre-wrap break-words">
                  {item.replace || t('suggestions.remove')}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void review(item, 'reject')}
              >
                {t('suggestions.reject')}
              </Button>
              <Button
                size="sm"
                disabled={busy || item.stale}
                onClick={() => void review(item, 'accept')}
              >
                {t('suggestions.accept')}
              </Button>
            </div>
          </article>
        ))}
      </AppDialog>
    </>
  )
}
