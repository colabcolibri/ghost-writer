import { useEffect, useState } from 'react'
import { ArchiveRestore, CopyPlus } from 'lucide-react'
import { AppDialog, Button } from '@/components'
import { useI18n } from '@/i18n'
import { requestJson } from '@/lib/book-repository'
import type { BookSummary } from '@/types/book'

type Snapshot = { id: string; title: string; kind: 'backup' | 'trash' | 'chapter'; createdAt: string }
const list = () => requestJson<Snapshot[]>('/api/recovery')

export function RecoveryDialog({
  books,
  close,
  refresh,
}: {
  books: BookSummary[]
  close: () => void
  refresh: () => Promise<void>
}) {
  const { t, locale } = useI18n()
  const [rows, setRows] = useState<Snapshot[]>([])
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    list()
      .then((data) => {
        if (active) setRows(data)
      })
      .catch((e) => {
        if (active) setMessage(String(e))
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [])
  async function run(action: 'backup' | 'restore', id: string) {
    setBusy(true)
    setMessage('')
    try {
      await requestJson('/api/recovery/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (action === 'restore') await refresh()
      setRows(await list())
      setMessage(t(action === 'restore' ? 'recovery.restored' : 'recovery.saved'))
    } catch (e) {
      setMessage(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <AppDialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      title={t('recovery.title')}
      description={t('recovery.about')}
    >
      <div className="space-y-5 text-sm">
        {message && (
          <p role="status" className="rounded-lg bg-muted p-3 break-words">
            {message}
          </p>
        )}
        <section>
          <h3 className="mb-2 font-semibold">{t('recovery.history')}</h3>
          {!busy && !rows.length && <p className="text-muted-foreground">{t('recovery.empty')}</p>}
          {rows.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{item.title}</p>
                <p className="text-muted-foreground">
                  {t(`recovery.${item.kind}`)} · {new Date(item.createdAt).toLocaleString(locale)}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void run('restore', item.id)}
              >
                <ArchiveRestore />
                {t('recovery.restore')}
              </Button>
            </div>
          ))}
        </section>
        <section>
          <h3 className="mb-2 font-semibold">{t('recovery.create')}</h3>
          {books.map((book) => (
            <div key={book.id} className="flex items-center justify-between gap-2 border-b py-2">
              <span className="truncate">{book.title}</span>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void run('backup', book.id)}
              >
                <CopyPlus />
                {t('recovery.copy')}
              </Button>
            </div>
          ))}
        </section>
      </div>
    </AppDialog>
  )
}
