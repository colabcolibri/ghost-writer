import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  FileDiff,
  FileText,
  GitCommitHorizontal,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react'
import { AppConfirmDialog, AppDialog, Badge, Button, Input, ScrollArea } from '@/components'
import { useLiveSync } from '@/hooks/use-live-sync'
import { useI18n } from '@/i18n'
import { bookRepository, type BookHistoryEntry } from '@/lib/book-repository'
import { formatRelativeDate } from '@/lib/text-metrics'
import {
  buildHistoryTimeline,
  describeHistoryEntry,
  formatFriendlyFileLabel,
  type HistoryActionKind,
  type HistorySessionItem,
} from './history-timeline'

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

function ActionIcon({
  kind,
  active,
}: {
  kind: HistoryActionKind
  active: boolean
}) {
  const color = active ? 'text-primary' : 'text-muted-foreground'
  if (kind === 'edit' || kind === 'audit' || kind === 'meta') {
    return <Sparkles className={`mt-0.5 size-3.5 shrink-0 ${active ? 'text-primary' : 'text-amber-600 dark:text-amber-400'}`} />
  }
  if (kind === 'manual') {
    return <Bookmark className={`mt-0.5 size-3.5 shrink-0 ${active ? 'text-primary' : 'text-emerald-600 dark:text-emerald-400'}`} />
  }
  if (kind === 'restore') {
    return <RotateCcw className={`mt-0.5 size-3.5 shrink-0 ${color}`} />
  }
  return <GitCommitHorizontal className={`mt-0.5 size-3.5 shrink-0 ${color}`} />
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [expandedSessions, setExpandedSessions] = useState<Record<string, boolean>>({})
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
    label: string
    filePath?: string
  } | null>(null)

  const timelineItems = useMemo(
    () => buildHistoryTimeline(entries, isEn),
    [entries, isEn],
  )

  const sessionById = useMemo(() => {
    const map = new Map<string, HistorySessionItem>()
    for (const item of timelineItems) {
      if (item.type === 'session') map.set(item.id, item)
    }
    return map
  }, [timelineItems])

  const refresh = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const res = await bookRepository.getHistory(bookId)
        const wc = res.workingChanges ?? { dirtyCount: 0, diff: '' }
        setScope(res.scope)
        setEntries(res.entries)
        setWorkingChanges(wc)
        const built = buildHistoryTimeline(res.entries, isEn)
        setSelectedId((prev) => {
          if (prev === WORKING_SELECTION && wc.dirtyCount > 0) return WORKING_SELECTION
          if (
            prev &&
            (res.entries.some((e) => e.hash === prev) || built.some((b) => b.id === prev))
          ) {
            return prev
          }
          if (wc.dirtyCount > 0) return WORKING_SELECTION
          return built[0]?.id ?? null
        })
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [bookId, isEn],
  )

  useEffect(() => {
    if (open) {
      setDiffMode('commit')
      setSelectedFilePath(null)
      void refresh()
    }
  }, [open, refresh])

  useLiveSync(
    ['history', 'chapters', 'threads', 'meta', 'characters', 'tags', 'illustrations'],
    () => {
      void refresh(true)
    },
    { enabled: open, ignoreLocalWrites: false },
  )

  const isWorkingSelected = selectedId === WORKING_SELECTION
  const selectedSession = selectedId ? sessionById.get(selectedId) ?? null : null
  const selectedIndex = selectedSession
    ? -1
    : entries.findIndex((e) => e.hash === selectedId)
  const selectedEntry = selectedIndex >= 0 ? entries[selectedIndex] : null
  const selectedDescribed = useMemo(
    () => (selectedEntry ? describeHistoryEntry(selectedEntry, isEn) : null),
    [selectedEntry, isEn],
  )

  useEffect(() => {
    if (!open) return
    if (isWorkingSelected) {
      setDiffText(workingChanges.diff || '')
      setDiffLoading(false)
      return
    }
    if (selectedSession) {
      let cancelled = false
      setDiffLoading(true)
      const fromRef = selectedSession.beforeSessionEntry
        ? selectedSession.beforeSessionEntry.shortHash
        : selectedSession.oldestEntry.shortHash
      const toRef = selectedSession.beforeSessionEntry
        ? selectedSession.newestEntry.shortHash
        : '__commit__'
      void bookRepository
        .getHistoryDiff(bookId, fromRef, toRef)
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
  }, [
    open,
    bookId,
    isWorkingSelected,
    workingChanges.diff,
    selectedSession,
    selectedEntry,
    selectedIndex,
    diffMode,
  ])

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

  const statusBadge = (status: 'A' | 'D' | 'M') => {
    if (status === 'A') {
      return {
        label: isEn ? 'New' : 'Novo',
        className: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
      }
    }
    if (status === 'D') {
      return {
        label: isEn ? 'Removed' : 'Removido',
        className: 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300',
      }
    }
    return {
      label: isEn ? 'Edited' : 'Editado',
      className: 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300',
    }
  }

  const displayLines = useMemo(() => {
    if (!activeFile) return []
    return changesOnly
      ? activeFile.lines.filter((l) => l.type === 'add' || l.type === 'del')
      : activeFile.lines
  }, [activeFile, changesOnly])

  function toggleSessionExpanded(sessionId: string) {
    setExpandedSessions((prev) => ({ ...prev, [sessionId]: !prev[sessionId] }))
  }

  async function handleCreateSnapshot(event: React.FormEvent) {
    event.preventDefault()
    if (!note.trim()) return
    setSavingSnap(true)
    try {
      await bookRepository.createSnapshot(bookId, note.trim())
      setNote('')
      setSelectedId(null)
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
    setSelectedId(null)
    await onRestored()
    await refresh()
  }

  const activeHeaderTitle = activeFile
    ? formatFriendlyFileLabel(activeFile.path, isEn).label
    : selectedSession
      ? selectedSession.title
      : selectedDescribed?.title || ''

  const activeHeaderId = selectedSession
    ? `#${selectedSession.oldestEntry.shortHash}..#${selectedSession.newestEntry.shortHash}`
    : selectedEntry
      ? `#${selectedEntry.shortHash}`
      : ''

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
          {/* Manual snapshot bar */}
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

          {/* 3-pane layout: Timeline (Sessions & Commits) | Edited Files | Visual Diff */}
          <div className="grid min-h-0 flex-1 gap-3 overflow-hidden lg:grid-cols-[276px_256px_1fr]">
            {/* Pane 1: Visual Timeline */}
            <div className="bg-surface/60 flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="flex items-center justify-between border-b px-3 py-2 text-xs font-medium">
                <span>{isEn ? 'Timeline' : 'Linha do tempo'}</span>
                <span className="text-muted-foreground">{entries.length}</span>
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
                        onClick={() => setSelectedId(WORKING_SELECTION)}
                        className={`flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition-colors ${
                          isWorkingSelected ? 'bg-amber-500/15' : 'hover:bg-accent/50'
                        }`}
                      >
                        <FileDiff className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-xs font-semibold">
                              {isEn ? 'Unsaved changes' : 'Edições em aberto'}
                            </span>
                            <Badge variant="outline" className="shrink-0 text-xs">
                              {workingChanges.dirtyCount}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground truncate text-xs">
                            {isEn ? 'Not saved as a point yet' : 'Ainda sem ponto salvo'}
                          </p>
                        </div>
                      </button>
                    )}

                    {timelineItems.map((item) => {
                      if (item.type === 'session') {
                        const active = selectedId === item.id
                        const expanded = Boolean(expandedSessions[item.id])
                        const hasActiveChild = item.entries.some(
                          (child) => child.entry.hash === selectedId,
                        )
                        return (
                          <div
                            key={item.id}
                            className={active ? 'bg-primary/10' : hasActiveChild ? 'bg-surface/80' : ''}
                          >
                            <div className="flex items-start gap-1 px-2 py-2.5">
                              <button
                                type="button"
                                aria-label={expanded ? 'Collapse' : 'Expand'}
                                onClick={() => toggleSessionExpanded(item.id)}
                                className="text-muted-foreground hover:text-foreground mt-0.5 shrink-0 rounded p-0.5 transition-colors cursor-pointer"
                              >
                                {expanded ? (
                                  <ChevronDown className="size-3.5" />
                                ) : (
                                  <ChevronRight className="size-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedId(item.id)}
                                className="min-w-0 flex-1 cursor-pointer space-y-1 text-left"
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="inline-flex min-w-0 items-center gap-1.5">
                                    <Sparkles className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                    <span className="truncate text-xs font-semibold">
                                      {item.title}
                                    </span>
                                  </span>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {item.isHead && (
                                      <Badge variant="secondary" className="px-1.5 py-0 text-xs">
                                        {isEn ? 'Current' : 'Atual'}
                                      </Badge>
                                    )}
                                    <Badge variant="outline" className="px-1.5 py-0 text-xs">
                                      {item.entries.length}
                                    </Badge>
                                  </div>
                                </div>

                                {item.summary && (
                                  <p className="text-muted-foreground truncate text-xs">
                                    {item.summary}
                                  </p>
                                )}

                                <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                                  <span className="truncate">
                                    {formatRelativeDate(item.date, locale)}
                                  </span>
                                  <span className="shrink-0 font-mono opacity-75">
                                    #{item.newestEntry.shortHash}
                                  </span>
                                </div>
                              </button>
                            </div>

                            {expanded && (
                              <div className="border-t border-border/60 bg-background/40 py-1 pl-6 pr-2">
                                <div className="space-y-0.5 border-l border-border pl-2.5">
                                  {item.entries.map((child) => {
                                    const childActive = selectedId === child.entry.hash
                                    return (
                                      <button
                                        key={child.entry.hash}
                                        type="button"
                                        onClick={() => {
                                          setSelectedId(child.entry.hash)
                                          setDiffMode('commit')
                                        }}
                                        className={`flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-2 py-1.5 text-left transition-colors ${
                                          childActive
                                            ? 'bg-primary/12 text-foreground'
                                            : 'hover:bg-accent/50'
                                        }`}
                                      >
                                        <span className="truncate text-xs font-medium">
                                          {child.title}
                                        </span>
                                        {child.detail && (
                                          <span className="text-muted-foreground truncate text-xs">
                                            {child.detail}
                                          </span>
                                        )}
                                        <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                                          <span>{formatRelativeDate(child.entry.date, locale)}</span>
                                          <span className="font-mono opacity-75">
                                            #{child.entry.shortHash}
                                          </span>
                                        </div>
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      }

                      const { described, isHead, index } = item
                      const active = selectedId === described.entry.hash
                      return (
                        <button
                          key={described.entry.hash}
                          type="button"
                          onClick={() => {
                            setSelectedId(described.entry.hash)
                            if (index === 0) setDiffMode('commit')
                          }}
                          className={`flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-accent/50'
                          }`}
                        >
                          <ActionIcon kind={described.kind} active={active || isHead} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs font-medium">
                                {described.title}
                              </span>
                              {isHead && (
                                <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-xs">
                                  {isEn ? 'Current' : 'Atual'}
                                </Badge>
                              )}
                            </div>
                            {described.detail && (
                              <p className="text-muted-foreground truncate text-xs">
                                {described.detail}
                              </p>
                            )}
                            <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                              <span className="truncate">
                                {formatRelativeDate(described.entry.date, locale)}
                              </span>
                              <span className="shrink-0 font-mono opacity-75">
                                #{described.entry.shortHash}
                              </span>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Pane 2: Edited files list */}
            <div className="bg-surface/40 flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="space-y-1.5 border-b px-3 py-2">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{isEn ? 'What changed' : 'O que foi editado'}</span>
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
                      const friendly = formatFriendlyFileLabel(file.path, isEn)
                      const badge = statusBadge(file.status)
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setSelectedFilePath(file.path)}
                          title={file.path}
                          className={`flex w-full cursor-pointer flex-col gap-1.5 px-3 py-2.5 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-accent/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium capitalize">
                              {friendly.label}
                            </span>
                            <span
                              className={`shrink-0 rounded border px-1.5 py-0 text-xs font-medium ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground truncate font-mono opacity-80">
                              {friendly.sublabel}
                            </span>
                            <span className="shrink-0 font-mono">
                              {file.additions > 0 && (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  +{file.additions}
                                </span>
                              )}
                              {file.deletions > 0 && (
                                <span className="ml-1.5 text-rose-600 dark:text-rose-400">
                                  -{file.deletions}
                                </span>
                              )}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Pane 3: Visual Diff Viewer */}
            <div className="bg-card flex min-h-0 flex-col overflow-hidden rounded-xl border">
              <div className="bg-surface/60 flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="text-muted-foreground size-3.5 shrink-0" />
                  <span className="truncate text-xs font-semibold capitalize">
                    {activeHeaderTitle}
                  </span>
                  {activeHeaderId && (
                    <span className="text-muted-foreground shrink-0 font-mono text-xs opacity-75">
                      {activeHeaderId}
                    </span>
                  )}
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
                      {isEn ? 'Edited' : 'Editado'}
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
                      {isEn ? 'Context' : 'Contexto'}
                    </button>
                  </div>

                  {selectedSession && selectedSession.beforeSessionEntry && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={() =>
                        setRestoreTarget({
                          entry: selectedSession.beforeSessionEntry!,
                          label: isEn
                            ? `Undo "${selectedSession.title}" (${selectedSession.entries.length} changes)`
                            : `Desfazer "${selectedSession.title}" (${selectedSession.entries.length} alterações)`,
                        })
                      }
                    >
                      <RotateCcw className="size-3" />
                      {isEn ? 'Undo session' : 'Desfazer sessão'}
                    </Button>
                  )}

                  {!isWorkingSelected && !selectedSession && selectedEntry && selectedIndex > 0 && (
                    <>
                      <div className="bg-muted/80 flex rounded-md p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setDiffMode('commit')}
                          title={
                            isEn
                              ? 'Show only what changed in this specific save'
                              : 'Mostrar apenas o que mudou neste salvamento'
                          }
                          className={`cursor-pointer rounded px-2 py-0.5 transition-colors ${
                            diffMode === 'commit'
                              ? 'bg-background text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {isEn ? 'In this step' : 'Nesta etapa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiffMode('vsHead')}
                          title={
                            isEn
                              ? 'Compare this older version against the current text'
                              : 'Comparar esta versão antiga com o texto atual'
                          }
                          className={`cursor-pointer rounded px-2 py-0.5 transition-colors ${
                            diffMode === 'vsHead'
                              ? 'bg-background text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {isEn ? 'Compare to now' : 'Comparar com hoje'}
                        </button>
                      </div>

                      {activeFile && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          title={
                            isEn
                              ? 'Restore only this file (keeps all other files untouched)'
                              : 'Restaurar apenas este arquivo (os outros continuam iguais)'
                          }
                          onClick={() =>
                            setRestoreTarget({
                              entry: selectedEntry,
                              label: selectedDescribed?.title || selectedEntry.message,
                              filePath: activeFile.path,
                            })
                          }
                        >
                          <RotateCcw className="size-3" />
                          {isEn ? 'Only this file' : 'Só este arquivo'}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs"
                        title={
                          isEn
                            ? 'Restore the entire book to this point (creates a backup first)'
                            : 'Restaurar o livro inteiro para este ponto (salva backup antes)'
                        }
                        onClick={() =>
                          setRestoreTarget({
                            entry: selectedEntry,
                            label: selectedDescribed?.title || selectedEntry.message,
                          })
                        }
                      >
                        <RotateCcw className="size-3" />
                        {isEn ? 'Restore book' : 'Restaurar livro'}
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
                      {statusBadge(activeFile.status).label} · {activeFile.path}
                    </p>
                  </div>
                ) : displayLines.length === 0 ? (
                  <p className="text-muted-foreground py-12 text-center text-xs">
                    {t('history.noDiff')}
                  </p>
                ) : (
                  <div className="space-y-0.5 py-2.5 font-mono text-xs leading-relaxed">
                    {displayLines.slice(0, 400).map((line, i) => (
                      <div
                        key={i}
                        className={`px-3.5 py-1 whitespace-pre-wrap break-words ${
                          line.type === 'add'
                            ? 'border-l-2 border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200'
                            : line.type === 'del'
                              ? 'border-l-2 border-rose-500 bg-rose-500/12 text-rose-900 dark:text-rose-200'
                              : line.type === 'hunk'
                                ? 'bg-muted/60 text-muted-foreground my-1.5 py-1'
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
            ? t('history.confirmFileDesc', {
                file: formatFriendlyFileLabel(restoreTarget.filePath, isEn).label,
                message: restoreTarget.label,
              })
            : t('history.confirmDesc', { message: restoreTarget?.label || '' })
        }
        confirmLabel={t('history.confirmButton')}
        onConfirm={() => void handleConfirmRestore()}
      />
    </>
  )
}
