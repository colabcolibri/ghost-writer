import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileText, GitCommitHorizontal, Loader2, RotateCcw, Save } from 'lucide-react'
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

interface ParsedDiffFile {
  path: string
  additions: number
  deletions: number
  lines: Array<{ type: 'add' | 'del' | 'hunk' | 'ctx'; text: string }>
}

function parseUnifiedDiff(raw: string): ParsedDiffFile[] {
  if (!raw.trim()) return []
  const files: ParsedDiffFile[] = []
  let current: ParsedDiffFile | null = null

  for (const line of raw.split('\n')) {
    if (line.startsWith('diff --git ')) {
      const match = line.match(/diff --git a\/(.+?) b\/(.+)$/)
      current = {
        path: match?.[2] || line.replace('diff --git ', ''),
        additions: 0,
        deletions: 0,
        lines: [],
      }
      files.push(current)
      continue
    }
    if (!current) continue
    if (
      line.startsWith('index ') ||
      line.startsWith('--- ') ||
      line.startsWith('+++ ') ||
      line.startsWith('new file mode') ||
      line.startsWith('deleted file mode') ||
      line.startsWith('old mode') ||
      line.startsWith('new mode')
    ) {
      continue
    }
    if (line.startsWith('@@')) {
      current.lines.push({ type: 'hunk', text: line })
    } else if (line.startsWith('+')) {
      current.additions += 1
      current.lines.push({ type: 'add', text: line })
    } else if (line.startsWith('-')) {
      current.deletions += 1
      current.lines.push({ type: 'del', text: line })
    } else if (line.length > 0) {
      current.lines.push({ type: 'ctx', text: line })
    }
  }
  return files
}

export function BookHistoryDialog({
  open,
  onOpenChange,
  bookId,
  onRestored,
}: BookHistoryDialogProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [loading, setLoading] = useState(false)
  const [scope, setScope] = useState<'book' | 'collection'>('book')
  const [entries, setEntries] = useState<BookHistoryEntry[]>([])
  const [selectedHash, setSelectedHash] = useState<string | null>(null)
  const [diffMode, setDiffMode] = useState<'commit' | 'vsHead'>('commit')
  const [diffLoading, setDiffLoading] = useState(false)
  const [diffText, setDiffText] = useState<string>('')
  const [note, setNote] = useState('')
  const [savingSnap, setSavingSnap] = useState(false)
  const [restoreTarget, setRestoreTarget] = useState<BookHistoryEntry | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await bookRepository.getHistory(bookId)
      setScope(res.scope)
      setEntries(res.entries)
      setSelectedHash((prev) =>
        prev && res.entries.some((e) => e.hash === prev)
          ? prev
          : (res.entries[0]?.hash ?? null),
      )
    } finally {
      setLoading(false)
    }
  }, [bookId])

  useEffect(() => {
    if (open) {
      setDiffMode('commit')
      void refresh()
    }
  }, [open, refresh])

  const selectedIndex = entries.findIndex((e) => e.hash === selectedHash)
  const selectedEntry = selectedIndex >= 0 ? entries[selectedIndex] : null

  useEffect(() => {
    if (!open || !selectedEntry) {
      setDiffText('')
      return
    }
    let cancelled = false
    setDiffLoading(true)
    const toRef = diffMode === 'commit' || selectedIndex === 0 ? '__commit__' : undefined
    void bookRepository
      .getHistoryDiff(bookId, selectedEntry.shortHash, toRef)
      .then((res) => {
        if (!cancelled) setDiffText(res.diff || '')
      })
      .catch(() => {
        if (!cancelled) setDiffText('')
      })
      .finally(() => {
        if (!cancelled) setDiffLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, bookId, selectedEntry, selectedIndex, diffMode])

  const parsedFiles = useMemo(() => parseUnifiedDiff(diffText), [diffText])

  async function handleCreateSnapshot(event: React.FormEvent) {
    event.preventDefault()
    if (!note.trim()) return
    setSavingSnap(true)
    try {
      await bookRepository.createSnapshot(bookId, note.trim())
      setNote('')
      setSelectedHash(null)
      await refresh()
    } finally {
      setSavingSnap(false)
    }
  }

  async function handleConfirmRestore() {
    if (!restoreTarget) return
    await bookRepository.restoreHistory(bookId, restoreTarget.shortHash)
    setRestoreTarget(null)
    setSelectedHash(null)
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
        maxWidthClass="max-w-5xl"
        footer={
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-4">
          {/* Manual commit bar */}
          <form onSubmit={handleCreateSnapshot} className="flex gap-2">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('history.snapshotPlaceholder')}
              className="h-9 text-sm"
            />
            <Button
              type="submit"
              size="sm"
              className="h-9 shrink-0 gap-1.5"
              disabled={!note.trim() || savingSnap}
            >
              <Save className="size-3.5" />
              {savingSnap ? t('history.creating') : t('history.createSnapshot')}
            </Button>
          </form>

          {/* Git-style 2-pane commit log + diff inspector */}
          <div className="grid h-[56vh] min-h-[360px] gap-4 overflow-hidden md:grid-cols-[310px_1fr]">
            {/* Left: Commit graph list */}
            <div className="bg-surface/60 flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="border-b px-3.5 py-2.5 text-xs font-medium">
                {isEn ? 'Commits' : 'Commits'} ({entries.length})
              </div>
              <ScrollArea className="min-h-0 flex-1">
                {loading ? (
                  <p className="text-muted-foreground py-10 text-center text-xs">
                    {t('common.loading')}
                  </p>
                ) : entries.length === 0 ? (
                  <p className="text-muted-foreground py-10 text-center text-xs">
                    {t('history.empty')}
                  </p>
                ) : (
                  <div className="divide-y">
                    {entries.map((entry, idx) => {
                      const active = entry.hash === selectedHash
                      return (
                        <button
                          key={entry.hash}
                          type="button"
                          onClick={() => {
                            setSelectedHash(entry.hash)
                            if (idx === 0) setDiffMode('commit')
                          }}
                          className={`relative flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-3 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-accent/50'
                          }`}
                        >
                          <div className="relative mt-0.5 flex flex-col items-center">
                            <GitCommitHorizontal
                              className={`size-4 shrink-0 ${
                                idx === 0 || active ? 'text-primary' : 'text-muted-foreground'
                              }`}
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-medium">{entry.message}</span>
                              {idx === 0 && (
                                <Badge variant="secondary" className="shrink-0 text-xs">
                                  HEAD
                                </Badge>
                              )}
                            </div>
                            <p className="text-muted-foreground font-mono text-xs">
                              {entry.shortHash} · {formatRelativeDate(entry.date, locale)}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Right: Selected commit diff viewer */}
            <div className="bg-card flex min-h-0 flex-col overflow-hidden rounded-xl border">
              {selectedEntry ? (
                <>
                  <div className="bg-surface/60 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-semibold">{selectedEntry.message}</p>
                      <p className="text-muted-foreground font-mono text-xs">
                        {selectedEntry.shortHash} · {formatRelativeDate(selectedEntry.date, locale)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {selectedIndex > 0 && (
                        <>
                          <div className="bg-muted/80 flex rounded-md p-0.5 text-xs">
                            <button
                              type="button"
                              onClick={() => setDiffMode('commit')}
                              className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                                diffMode === 'commit'
                                  ? 'bg-background text-foreground shadow-2xs'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {isEn ? 'Commit' : 'Commit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDiffMode('vsHead')}
                              className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                                diffMode === 'vsHead'
                                  ? 'bg-background text-foreground shadow-2xs'
                                  : 'text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {isEn ? 'vs HEAD' : 'vs Atual'}
                            </button>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => setRestoreTarget(selectedEntry)}
                          >
                            <RotateCcw className="size-3.5" />
                            {t('history.restore')}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <ScrollArea className="min-h-0 flex-1 p-4">
                    {diffLoading ? (
                      <div className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-xs">
                        <Loader2 className="size-4 animate-spin" />
                        {t('common.loading')}
                      </div>
                    ) : parsedFiles.length === 0 ? (
                      <p className="text-muted-foreground py-12 text-center text-xs">
                        {t('history.noDiff')}
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {parsedFiles.map((file) => (
                          <div key={file.path} className="overflow-hidden rounded-lg border">
                            <div className="bg-surface/80 flex items-center justify-between gap-2 border-b px-3 py-2 text-xs">
                              <span className="flex min-w-0 items-center gap-1.5 font-mono">
                                <FileText className="text-muted-foreground size-3.5 shrink-0" />
                                <span className="truncate">{file.path}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-2 font-mono text-xs">
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  +{file.additions}
                                </span>
                                <span className="text-rose-600 dark:text-rose-400">
                                  -{file.deletions}
                                </span>
                              </span>
                            </div>
                            <div className="overflow-x-auto font-mono text-xs leading-relaxed">
                              {file.lines.slice(0, 200).map((line, i) => (
                                <div
                                  key={i}
                                  className={`px-3 py-0.5 whitespace-pre-wrap break-words ${
                                    line.type === 'add'
                                      ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                                      : line.type === 'del'
                                        ? 'bg-rose-500/12 text-rose-800 dark:text-rose-300'
                                        : line.type === 'hunk'
                                          ? 'bg-muted/60 text-muted-foreground py-1'
                                          : 'text-foreground/80'
                                  }`}
                                >
                                  {line.text}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </>
              ) : (
                <div className="text-muted-foreground flex flex-1 items-center justify-center text-xs">
                  {t('history.empty')}
                </div>
              )}
            </div>
          </div>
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
