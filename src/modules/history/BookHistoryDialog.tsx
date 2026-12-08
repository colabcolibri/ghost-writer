import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  FileDiff,
  FileText,
  GitCommitHorizontal,
  Loader2,
  RotateCcw,
  Save,
} from 'lucide-react'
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
  status: 'A' | 'D' | 'M'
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
        status: 'M',
        additions: 0,
        deletions: 0,
        lines: [],
      }
      files.push(current)
      continue
    }
    if (!current) continue
    if (line.startsWith('new file mode')) {
      current.status = 'A'
      continue
    }
    if (line.startsWith('deleted file mode')) {
      current.status = 'D'
      continue
    }
    if (
      line.startsWith('index ') ||
      line.startsWith('--- ') ||
      line.startsWith('+++ ') ||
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

const WORKING_SELECTION = '__working__'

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
  const [workingChanges, setWorkingChanges] = useState<{ dirtyCount: number; diff: string }>({
    dirtyCount: 0,
    diff: '',
  })
  const [selectedHash, setSelectedHash] = useState<string | null>(null)
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null)
  const [changesOnly, setChangesOnly] = useState(true)
  const [diffMode, setDiffMode] = useState<'commit' | 'vsHead'>('commit')
  const [diffLoading, setDiffLoading] = useState(false)
  const [diffText, setDiffText] = useState<string>('')
  const [note, setNote] = useState('')
  const [savingSnap, setSavingSnap] = useState(false)
  const [restoreTarget, setRestoreTarget] = useState<{
    entry: BookHistoryEntry
    filePath?: string
  } | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await bookRepository.getHistory(bookId)
      const wc = res.workingChanges ?? { dirtyCount: 0, diff: '' }
      setScope(res.scope)
      setEntries(res.entries)
      setWorkingChanges(wc)
      setSelectedHash((prev) => {
        if (prev === WORKING_SELECTION && wc.dirtyCount > 0) return WORKING_SELECTION
        if (prev && res.entries.some((e) => e.hash === prev)) return prev
        if (wc.dirtyCount > 0) return WORKING_SELECTION
        return res.entries[0]?.hash ?? null
      })
    } finally {
      setLoading(false)
    }
  }, [bookId])

  useEffect(() => {
    if (open) {
      setDiffMode('commit')
      setSelectedFilePath(null)
      void refresh()
    }
  }, [open, refresh])

  const isWorkingSelected = selectedHash === WORKING_SELECTION
  const selectedIndex = entries.findIndex((e) => e.hash === selectedHash)
  const selectedEntry = selectedIndex >= 0 ? entries[selectedIndex] : null

  useEffect(() => {
    setSelectedFilePath(null)
    if (!open) return
    if (isWorkingSelected) {
      setDiffText(workingChanges.diff || '')
      setDiffLoading(false)
      return
    }
    if (!selectedEntry) {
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
  }, [open, bookId, isWorkingSelected, workingChanges.diff, selectedEntry, selectedIndex, diffMode])

  const parsedFiles = useMemo(() => parseUnifiedDiff(diffText), [diffText])
  const visibleFiles = useMemo(
    () => (selectedFilePath ? parsedFiles.filter((f) => f.path === selectedFilePath) : parsedFiles),
    [parsedFiles, selectedFilePath],
  )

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
    await bookRepository.restoreHistory(
      bookId,
      restoreTarget.entry.shortHash,
      restoreTarget.filePath,
    )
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

          {/* Git-style 2-pane layout */}
          <div className="grid h-[58vh] min-h-[380px] gap-4 overflow-hidden md:grid-cols-[290px_1fr]">
            {/* Left: Working tree + Commit history */}
            <div className="bg-surface/60 flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="border-b px-3.5 py-2.5 text-xs font-medium">
                {isEn ? 'Timeline' : 'Linha do tempo'} ({entries.length})
              </div>
              <ScrollArea className="min-h-0 flex-1">
                {loading ? (
                  <p className="text-muted-foreground py-10 text-center text-xs">
                    {t('common.loading')}
                  </p>
                ) : (
                  <div className="divide-y">
                    {workingChanges.dirtyCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedHash(WORKING_SELECTION)}
                        className={`flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-3 text-left transition-colors ${
                          isWorkingSelected ? 'bg-amber-500/15' : 'hover:bg-accent/50'
                        }`}
                      >
                        <FileDiff className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold">
                              {isEn ? 'Uncommitted changes' : 'Alterações pendentes'}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-xs">
                              {workingChanges.dirtyCount}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground text-xs">
                            {isEn ? 'Not saved as commit yet' : 'Ainda não salvas em commit'}
                          </p>
                        </div>
                      </button>
                    )}

                    {entries.length === 0 ? (
                      <p className="text-muted-foreground py-10 text-center text-xs">
                        {t('history.empty')}
                      </p>
                    ) : (
                      entries.map((entry, idx) => {
                        const active = entry.hash === selectedHash
                        return (
                          <button
                            key={entry.hash}
                            type="button"
                            onClick={() => {
                              setSelectedHash(entry.hash)
                              if (idx === 0) setDiffMode('commit')
                            }}
                            className={`flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-3 text-left transition-colors ${
                              active ? 'bg-primary/10' : 'hover:bg-accent/50'
                            }`}
                          >
                            <GitCommitHorizontal
                              className={`mt-0.5 size-4 shrink-0 ${
                                idx === 0 || active ? 'text-primary' : 'text-muted-foreground'
                              }`}
                            />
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
                      })
                    )}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Right: File tree selector + Changes-only / Full diff */}
            <div className="bg-card flex min-h-0 flex-col overflow-hidden rounded-xl border">
              {isWorkingSelected || selectedEntry ? (
                <>
                  {/* Header with view toggles and restore */}
                  <div className="bg-surface/60 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-semibold">
                        {isWorkingSelected
                          ? isEn
                            ? 'Uncommitted working changes'
                            : 'Alterações pendentes (ainda sem commit)'
                          : selectedEntry?.message}
                      </p>
                      <p className="text-muted-foreground font-mono text-xs">
                        {isWorkingSelected
                          ? `${parsedFiles.length} ${isEn ? 'file(s) changed' : 'arquivo(s) alterado(s)'}`
                          : `${selectedEntry?.shortHash} · ${formatRelativeDate(selectedEntry?.date || '', locale)}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Toggle: Changes only vs Context */}
                      <div className="bg-muted/80 flex rounded-md p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setChangesOnly(true)}
                          className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                            changesOnly
                              ? 'bg-background text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {isEn ? 'Changes only' : 'Só mudanças'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setChangesOnly(false)}
                          className={`cursor-pointer rounded px-2 py-1 transition-colors ${
                            !changesOnly
                              ? 'bg-background text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {isEn ? 'Context' : 'Contexto'}
                        </button>
                      </div>

                      {!isWorkingSelected && selectedEntry && selectedIndex > 0 && (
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
                              Commit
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
                            onClick={() =>
                              setRestoreTarget({
                                entry: selectedEntry,
                                filePath: selectedFilePath || undefined,
                              })
                            }
                          >
                            <RotateCcw className="size-3.5" />
                            {selectedFilePath
                              ? isEn
                                ? 'Restore file'
                                : 'Restaurar arquivo'
                              : t('history.restore')}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Changed files strip (filter by file) */}
                  {parsedFiles.length > 0 && (
                    <div className="bg-surface/30 flex flex-wrap items-center gap-1.5 border-b px-4 py-2">
                      <button
                        type="button"
                        onClick={() => setSelectedFilePath(null)}
                        className={`cursor-pointer rounded-md border px-2 py-1 text-xs transition-colors ${
                          selectedFilePath === null
                            ? 'border-primary/40 bg-primary/10 text-foreground font-medium'
                            : 'text-muted-foreground hover:text-foreground bg-background'
                        }`}
                      >
                        {isEn ? `All files (${parsedFiles.length})` : `Todos (${parsedFiles.length})`}
                      </button>
                      {parsedFiles.map((file) => {
                        const shortName = file.path.split('/').slice(-2).join('/')
                        const active = selectedFilePath === file.path
                        return (
                          <button
                            key={file.path}
                            type="button"
                            onClick={() => setSelectedFilePath(active ? null : file.path)}
                            title={file.path}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs transition-colors ${
                              active
                                ? 'border-primary/40 bg-primary/10 text-foreground font-medium'
                                : 'text-muted-foreground hover:text-foreground bg-background'
                            }`}
                          >
                            <span
                              className={`font-bold ${
                                file.status === 'A'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : file.status === 'D'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {file.status}
                            </span>
                            <span className="max-w-44 truncate">{shortName}</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              +{file.additions}
                            </span>
                            <span className="text-rose-600 dark:text-rose-400">
                              -{file.deletions}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* Diff lines */}
                  <ScrollArea className="min-h-0 flex-1 p-4">
                    {diffLoading ? (
                      <div className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-xs">
                        <Loader2 className="size-4 animate-spin" />
                        {t('common.loading')}
                      </div>
                    ) : visibleFiles.length === 0 ? (
                      <p className="text-muted-foreground py-12 text-center text-xs">
                        {t('history.noDiff')}
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {visibleFiles.map((file) => {
                          const displayLines = changesOnly
                            ? file.lines.filter((l) => l.type === 'add' || l.type === 'del')
                            : file.lines
                          return (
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
                                {displayLines.slice(0, 250).map((line, i) => (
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
                          )
                        })}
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
        description={
          restoreTarget?.filePath
            ? `${restoreTarget.filePath} ← ${restoreTarget.entry.message}`
            : t('history.confirmDesc', { message: restoreTarget?.entry.message || '' })
        }
        confirmLabel={t('history.confirmButton')}
        onConfirm={() => void handleConfirmRestore()}
      />
    </>
  )
}
