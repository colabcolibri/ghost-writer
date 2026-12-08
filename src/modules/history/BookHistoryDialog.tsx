import { useCallback, useEffect, useState } from 'react'
import { FileDiff, History, RotateCcw, Save } from 'lucide-react'
import { AppConfirmDialog, AppDialog, Badge, Button, Input, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { bookRepository, type BookHistoryEntry } from '@/lib/book-repository'
import { formatRelativeDate } from '@/lib/text-metrics'

interface BookHistoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookId: string
  onRestored: () => Promise<void>
}

export function BookHistoryDialog({
  open,
  onOpenChange,
  bookId,
  onRestored,
}: BookHistoryDialogProps) {
  const { t } = useI18n()
  const [loading, setLoading] = useState(false)
  const [scope, setScope] = useState<'book' | 'collection'>('book')
  const [entries, setEntries] = useState<BookHistoryEntry[]>([])
  const [note, setNote] = useState('')
  const [savingSnap, setSavingSnap] = useState(false)
  const [diffText, setDiffText] = useState<string | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<BookHistoryEntry | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await bookRepository.getHistory(bookId)
      setScope(res.scope)
      setEntries(res.entries)
    } finally {
      setLoading(false)
    }
  }, [bookId])

  useEffect(() => {
    if (open) {
      setDiffText(null)
      void refresh()
    }
  }, [open, refresh])

  async function handleCreateSnapshot(event: React.FormEvent) {
    event.preventDefault()
    if (!note.trim()) return
    setSavingSnap(true)
    try {
      await bookRepository.createSnapshot(bookId, note.trim())
      setNote('')
      await refresh()
    } finally {
      setSavingSnap(false)
    }
  }

  async function handleViewDiff(entry: BookHistoryEntry) {
    const res = await bookRepository.getHistoryDiff(bookId, entry.shortHash)
    setDiffText(res.diff || t('history.noDiff'))
  }

  async function handleConfirmRestore() {
    if (!restoreTarget) return
    await bookRepository.restoreHistory(bookId, restoreTarget.shortHash)
    setRestoreTarget(null)
    await onRestored()
    await refresh()
  }

  return (
    <>
      <AppDialog
        open={open}
        onOpenChange={onOpenChange}
        title={t('history.title')}
        description={scope === 'collection' ? t('history.descCollection') : t('history.descBook')}
        maxWidthClass="max-w-2xl"
        footer={
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-4">
          <form onSubmit={handleCreateSnapshot} className="flex gap-2">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('history.snapshotPlaceholder')}
              className="h-8 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              className="h-8 shrink-0 gap-1.5 text-xs"
              disabled={!note.trim() || savingSnap}
            >
              <Save className="size-3.5" />
              {savingSnap ? t('history.creating') : t('history.createSnapshot')}
            </Button>
          </form>

          {diffText !== null && (
            <div className="bg-muted/40 space-y-1.5 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">{t('history.diffTitle')}</span>
                <button
                  type="button"
                  onClick={() => setDiffText(null)}
                  className="text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                >
                  {t('common.close')}
                </button>
              </div>
              <pre className="max-h-48 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                {diffText}
              </pre>
            </div>
          )}

          <ScrollArea className="max-h-[45vh] pr-2">
            {loading ? (
              <p className="text-muted-foreground py-8 text-center text-xs">{t('common.loading')}</p>
            ) : entries.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-xs">{t('history.empty')}</p>
            ) : (
              <div className="space-y-2">
                {entries.map((entry, idx) => (
                  <div
                    key={entry.hash}
                    className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <History className="text-muted-foreground size-3.5 shrink-0" />
                        <span className="truncate text-xs font-medium">{entry.message}</span>
                        {idx === 0 && (
                          <Badge variant="secondary" className="text-[10px]">
                            {t('viewer.currentBadge')}
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground pl-5 text-[11px]">
                        {formatRelativeDate(entry.date)} · <code>{entry.shortHash}</code>
                      </p>
                    </div>
                    {idx > 0 && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => void handleViewDiff(entry)}
                        >
                          <FileDiff className="size-3.5" />
                          {t('history.viewDiff')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => setRestoreTarget(entry)}
                        >
                          <RotateCcw className="size-3.5" />
                          {t('history.restore')}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      </AppDialog>

      <AppConfirmDialog
        open={Boolean(restoreTarget)}
        onOpenChange={(next) => !next && setRestoreTarget(null)}
        title={t('history.confirmTitle')}
        description={t('history.confirmDesc', { message: restoreTarget?.message || '' })}
        confirmLabel={t('history.confirmButton')}
        onConfirm={() => void handleConfirmRestore()}
      />
    </>
  )
}
