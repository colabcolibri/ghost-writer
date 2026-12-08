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
  isBinary: boolean
  isImage: boolean
  lines: Array<{ type: 'add' | 'del' | 'hunk' | 'ctx'; text: string }>
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif)$/i

function resolvePreviewImageUrl(bookId: string, filePath: string): string | null {
  const normalized = filePath.replace(/^tomes\/[^/]+\//, '')
  if (normalized.startsWith('assets/')) {
    const rel = normalized.slice('assets/'.length)
    return `/api/books/${encodeURIComponent(bookId)}/assets/${rel.split('/').map(encodeURIComponent).join('/')}`
  }
  if (normalized.startsWith('referencias/imagens/')) {
    const rel = normalized.slice('referencias/imagens/'.length)
    return `/api/books/${encodeURIComponent(bookId)}/references/${rel.split('/').map(encodeURIComponent).join('/')}`
  }
  return null
}

function parseUnifiedDiff(raw: string): ParsedDiffFile[] {
  if (!raw.trim()) return []
  const files: ParsedDiffFile[] = []
  let current: ParsedDiffFile | null = null

  for (const line of raw.split('\n')) {
    if (line.startsWith('diff --git ')) {
      const match = line.match(/diff --git a\/(.+?) b\/(.+)$/)
      const filePath = match?.[2] || line.replace('diff --git ', '')
      const isImage = IMAGE_EXT_RE.test(filePath)
      current = {
        path: filePath,
        status: 'M',
        additions: 0,
        deletions: 0,
        isBinary: isImage,
        isImage,
        lines: [],
      }
      files.push(current)
      continue
    }
    if (!current) continue
    if (line.startsWith('Binary files ')) {
      current.isBinary = true
      continue
    }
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
  const [fileFilter, setFileFilter] = useState<'text' | 'images' | 'all'>('text')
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

  const textFilesCount = useMemo(
    () => parsedFiles.filter((f) => !f.isImage).length,
    [parsedFiles],
  )
  const imageFilesCount = useMemo(
    () => parsedFiles.filter((f) => f.isImage).length,
    [parsedFiles],
  )

  const filteredFiles = useMemo(() => {
    if (fileFilter === 'text') return parsedFiles.filter((f) => !f.isImage)
    if (fileFilter === 'images') return parsedFiles.filter((f) => f.isImage)
    return parsedFiles
  }, [parsedFiles, fileFilter])

  // Auto-select first matching file whenever commit/filter changes
  useEffect(() => {
    if (filteredFiles.length === 0) {
      if (fileFilter === 'text' && imageFilesCount > 0) {
        setFileFilter('images')
        return
      }
      setSelectedFilePath(null)
      return
    }
    setSelectedFilePath((prev) => {
      if (prev && filteredFiles.some((f) => f.path === prev)) return prev
      return filteredFiles[0].path
    })
  }, [filteredFiles, fileFilter, imageFilesCount])

  const activeFile = useMemo(
    () => parsedFiles.find((f) => f.path === selectedFilePath) ?? null,
    [parsedFiles, selectedFilePath],
  )

  const statusLabel = (status: 'A' | 'D' | 'M') => {
    if (status === 'A') return isEn ? 'Added (new file)' : 'Adicionado (novo)'
    if (status === 'D') return isEn ? 'Deleted' : 'Removido'
    return isEn ? 'Modified' : 'Editado'
  }

  const displayLines = useMemo(() => {
    if (!activeFile) return []
    return changesOnly
      ? activeFile.lines.filter((l) => l.type === 'add' || l.type === 'del')
      : activeFile.lines
  }, [activeFile, changesOnly])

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
        maxWidthClass="w-[94vw] sm:max-w-6xl h-[85vh]"
        scrollable={false}
        footer={
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
          {/* Manual commit bar */}
          <form onSubmit={handleCreateSnapshot} className="flex shrink-0 gap-2">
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

          {/* GitHub-Desktop 3-pane layout: Commits | Changed Files | Diff */}
          <div className="grid min-h-0 flex-1 gap-3 overflow-hidden lg:grid-cols-[240px_260px_1fr]">
            {/* Pane 1: Timeline / Commits */}
            <div className="bg-surface/60 flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="border-b px-3 py-2 text-xs font-medium">
                {isEn ? 'Commits' : 'Commits'} ({entries.length})
              </div>
              <ScrollArea className="min-h-0 flex-1">
                {loading ? (
                  <p className="text-muted-foreground py-8 text-center text-xs">
                    {t('common.loading')}
                  </p>
                ) : (
                  <div className="divide-y">
                    {workingChanges.dirtyCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedHash(WORKING_SELECTION)}
                        className={`flex w-full cursor-pointer items-start gap-2 px-3 py-2.5 text-left transition-colors ${
                          isWorkingSelected ? 'bg-amber-500/15' : 'hover:bg-accent/50'
                        }`}
                      >
                        <FileDiff className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-semibold">
                              {isEn ? 'Uncommitted' : 'Pendentes'}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-xs">
                              {workingChanges.dirtyCount}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground truncate text-xs">
                            {isEn ? 'Working changes' : 'Sem commit ainda'}
                          </p>
                        </div>
                      </button>
                    )}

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
                          className={`flex w-full cursor-pointer items-start gap-2 px-3 py-2.5 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-accent/50'
                          }`}
                        >
                          <GitCommitHorizontal
                            className={`mt-0.5 size-4 shrink-0 ${
                              idx === 0 || active ? 'text-primary' : 'text-muted-foreground'
                            }`}
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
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

            {/* Pane 2: Changed files list (independent scroll!) */}
            <div className="bg-surface/40 flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="space-y-1.5 border-b px-3 py-2">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{isEn ? 'Changed files' : 'Arquivos'}</span>
                  <span className="text-muted-foreground">{parsedFiles.length}</span>
                </div>
                {imageFilesCount > 0 && (
                  <div className="bg-muted/80 grid grid-cols-3 rounded-md p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setFileFilter('text')}
                      className={`cursor-pointer rounded py-0.5 transition-colors ${
                        fileFilter === 'text'
                          ? 'bg-background text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {isEn ? `Text (${textFilesCount})` : `Texto (${textFilesCount})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFileFilter('images')}
                      className={`cursor-pointer rounded py-0.5 transition-colors ${
                        fileFilter === 'images'
                          ? 'bg-background text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {isEn ? `Img (${imageFilesCount})` : `Img (${imageFilesCount})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFileFilter('all')}
                      className={`cursor-pointer rounded py-0.5 transition-colors ${
                        fileFilter === 'all'
                          ? 'bg-background text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {isEn ? 'All' : 'Todos'}
                    </button>
                  </div>
                )}
              </div>
              <ScrollArea className="min-h-0 flex-1">
                {diffLoading ? (
                  <div className="text-muted-foreground flex items-center justify-center gap-2 py-8 text-xs">
                    <Loader2 className="size-3.5 animate-spin" />
                    {t('common.loading')}
                  </div>
                ) : filteredFiles.length === 0 ? (
                  <p className="text-muted-foreground px-3 py-8 text-center text-xs">
                    {t('history.noDiff')}
                  </p>
                ) : (
                  <div className="divide-y">
                    {filteredFiles.map((file) => {
                      const active = file.path === selectedFilePath
                      const parts = file.path.split('/')
                      const fileName = parts[parts.length - 1]
                      const dirName = parts.slice(0, -1).join('/')
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setSelectedFilePath(file.path)}
                          title={`${statusLabel(file.status)} — ${file.path}`}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-accent/50'
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            <span
                              title={statusLabel(file.status)}
                              className={`mt-0.5 shrink-0 font-mono text-xs font-bold ${
                                file.status === 'A'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : file.status === 'D'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {file.status}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-mono text-xs font-medium">{fileName}</p>
                              {dirName && (
                                <p className="text-muted-foreground truncate font-mono text-xs">
                                  {dirName}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs">
                            {file.additions > 0 && (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                +{file.additions}
                              </span>
                            )}
                            {file.deletions > 0 && (
                              <span className="ml-1 text-rose-600 dark:text-rose-400">
                                -{file.deletions}
                              </span>
                            )}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </ScrollArea>
              <div className="text-muted-foreground flex items-center justify-between border-t px-3 py-1.5 font-mono text-xs">
                <span>
                  <strong className="text-emerald-600 dark:text-emerald-400">A</strong>{' '}
                  {isEn ? 'New' : 'Novo'}
                </span>
                <span>
                  <strong className="text-amber-600 dark:text-amber-400">M</strong>{' '}
                  {isEn ? 'Edited' : 'Editado'}
                </span>
                <span>
                  <strong className="text-rose-600 dark:text-rose-400">D</strong>{' '}
                  {isEn ? 'Deleted' : 'Removido'}
                </span>
              </div>
            </div>

            {/* Pane 3: Diff viewer (full height!) */}
            <div className="bg-card flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="bg-surface/60 flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <FileText className="text-muted-foreground size-3.5 shrink-0" />
                  <span className="truncate font-mono text-xs font-medium">
                    {activeFile?.path || selectedEntry?.message || ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="bg-muted/80 flex rounded-md p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setChangesOnly(true)}
                      className={`cursor-pointer rounded px-2 py-0.5 transition-colors ${
                        changesOnly
                          ? 'bg-background text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {isEn ? 'Changes' : 'Mudanças'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setChangesOnly(false)}
                      className={`cursor-pointer rounded px-2 py-0.5 transition-colors ${
                        !changesOnly
                          ? 'bg-background text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {isEn ? 'Full' : 'Completo'}
                    </button>
                  </div>

                  {!isWorkingSelected && selectedEntry && selectedIndex > 0 && (
                    <>
                      <div className="bg-muted/80 flex rounded-md p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setDiffMode('commit')}
                          className={`cursor-pointer rounded px-2 py-0.5 transition-colors ${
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
                          className={`cursor-pointer rounded px-2 py-0.5 transition-colors ${
                            diffMode === 'vsHead'
                              ? 'bg-background text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {isEn ? 'vs HEAD' : 'vs Atual'}
                        </button>
                      </div>

                      {activeFile && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() =>
                            setRestoreTarget({
                              entry: selectedEntry,
                              filePath: activeFile.path,
                            })
                          }
                        >
                          <RotateCcw className="size-3" />
                          {isEn ? 'File' : 'Arquivo'}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs"
                        onClick={() => setRestoreTarget({ entry: selectedEntry })}
                      >
                        <RotateCcw className="size-3" />
                        {t('history.restore')}
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <ScrollArea className="min-h-0 flex-1">
                {diffLoading ? (
                  <div className="text-muted-foreground flex items-center justify-center gap-2 py-12 text-xs">
                    <Loader2 className="size-4 animate-spin" />
                    {t('common.loading')}
                  </div>
                ) : !activeFile ? (
                  <p className="text-muted-foreground py-12 text-center text-xs">
                    {t('history.noDiff')}
                  </p>
                ) : activeFile.isBinary ? (
                  <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                    {activeFile.isImage && resolvePreviewImageUrl(bookId, activeFile.path) && (
                      <img
                        src={resolvePreviewImageUrl(bookId, activeFile.path) || undefined}
                        alt={activeFile.path}
                        className="max-h-72 rounded-lg border object-contain shadow-sm"
                      />
                    )}
                    <p className="text-muted-foreground text-xs">
                      {statusLabel(activeFile.status)} · {activeFile.path}
                    </p>
                  </div>
                ) : displayLines.length === 0 ? (
                  <p className="text-muted-foreground py-12 text-center text-xs">
                    {t('history.noDiff')}
                  </p>
                ) : (
                  <div className="py-2 font-mono text-xs leading-relaxed">
                    {displayLines.slice(0, 400).map((line, i) => (
                      <div
                        key={i}
                        className={`px-3.5 py-0.5 whitespace-pre-wrap break-words ${
                          line.type === 'add'
                            ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                            : line.type === 'del'
                              ? 'bg-rose-500/12 text-rose-800 dark:text-rose-300'
                              : line.type === 'hunk'
                                ? 'bg-muted/60 text-muted-foreground my-1 py-1'
                                : 'text-foreground/80'
                        }`}
                      >
                        {line.text}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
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
