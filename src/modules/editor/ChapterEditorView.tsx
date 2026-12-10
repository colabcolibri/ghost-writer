import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  BookmarkPlus,
  BookOpen,
  BookOpenCheck,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  Image,
  PenLine,
  Printer,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  User,
  X,
} from 'lucide-react'
import {
  Badge,
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components'
import { useEditorHistory } from '@/hooks/use-editor-history'
import { useLiveSync } from '@/hooks/use-live-sync'
import { useScrollSpy } from '@/hooks/use-scroll-spy'
import { useI18n } from '@/i18n'
import { buildMentionSnippet, findCharacterMentions } from '@/lib/character-detector'
import {
  getChapterSectionGroup,
  normalizeBookChapterOrders,
} from '@/lib/editorial-sections'
import { knowledgeRepository } from '@/lib/knowledge-repository'
import { splitMarkdownParagraphs } from '@/lib/markdown-utils'
import {
  CHAPTER_STATUS_META,
  countWords,
  estimateReadingMinutes,
  formatNumber,
} from '@/lib/text-metrics'
import { threadsRepository } from '@/lib/threads-repository'
import { cn } from '@/lib/utils'
import { ChapterContextStrip } from '@/modules/editor/ChapterContextStrip'
import { CoverConfigDialog, CoverConfigEditor } from '@/modules/editor/CoverConfigDialog'
import { MarkPassageDialog } from '@/modules/editor/MarkPassageDialog'
import { CatalogEditorView } from '@/modules/editor/CatalogEditorView'
import { MasterLayoutDialog } from '@/modules/editor/MasterLayoutDialog'
import { BookPageRenderer, type PreviewLayoutMode } from '@/modules/editorial/page-templates'
import {
  DEFAULT_BOOK_LAYOUT,
  type BookCatalogData,
  type BookChapter,
  type BookCoverConfig,
  type BookLayoutConfig,
  type BookMeta,
  type BookThreadsData,
  type ChapterStatus,
  type CharacterProfile,
  type IgnoredMention,
  type KnowledgeFileSummary,
  type PassageMark,
  type TagCategory,
} from '@/types/book'

export type EditorMode = 'write' | 'mapped' | 'editorial'
export type MappedScope = 'chapter' | 'book'

interface SegmentedOption<T extends string> {
  value: T
  label: string
}

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: SegmentedOption<T>[]
  onChange: (next: T) => void
}) {
  return (
    <div className="bg-muted inline-flex h-8 items-center rounded-md p-0.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'h-7 rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer',
            value === opt.value
              ? 'bg-background text-foreground shadow-2xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export interface JumpTarget {
  chapterId: string
  paragraphIndex: number
  token: number
}

interface ActiveMentionSelection {
  character: CharacterProfile
  snippet: string
}

interface ChapterEditorViewProps {
  bookMeta: BookMeta
  chapter: BookChapter
  content: string
  chaptersContent?: Record<string, string>
  characters: CharacterProfile[]
  categories: TagCategory[]
  chapterMarks: PassageMark[]
  allMarks?: PassageMark[]
  ignoredMentions: IgnoredMention[]
  jumpTarget: JumpTarget | null
  mode: EditorMode
  layoutMode: PreviewLayoutMode
  chapterStartPages: Record<string, number>
  onChangeMode: (mode: EditorMode) => void
  onChangeLayoutMode: (layoutMode: PreviewLayoutMode) => void
  onChangeContent: (content: string) => void
  onUpdateChapterMeta: (patch: Partial<BookChapter>) => void
  onAddPassageMark: (mark: { categoryId: string; quote: string; note: string }) => void
  onDismissMention: (mention: { characterId: string; snippet: string }) => void
  onRestoreIgnoredMention?: (mentionId?: string, chapterId?: string) => void
  onSelectCharacter: (characterId: string) => void
  onSelectChapter: (chapterId: string) => void
  onSyncActiveChapter?: (chapterId: string | null) => void
  onUpdateLayoutConfig: (config: BookLayoutConfig) => void
  onUpdateCoverConfig: (config: BookCoverConfig) => void
  onUpdateCatalogData?: (catalogData: BookCatalogData) => Promise<void>
  onOpenPdfPreview: (scope: 'chapter' | 'book') => void
  onOpenImagePicker?: () => void
}

export function ChapterEditorView({
  bookMeta,
  chapter,
  content,
  chaptersContent,
  characters,
  categories,
  chapterMarks,
  allMarks,
  ignoredMentions,
  jumpTarget,
  mode,
  layoutMode,
  chapterStartPages,
  onChangeMode,
  onChangeLayoutMode,
  onChangeContent,
  onUpdateChapterMeta,
  onAddPassageMark,
  onDismissMention,
  onRestoreIgnoredMention,
  onSelectCharacter,
  onSelectChapter,
  onSyncActiveChapter,
  onUpdateLayoutConfig,
  onUpdateCoverConfig,
  onUpdateCatalogData,
  onOpenPdfPreview,
  onOpenImagePicker,
}: ChapterEditorViewProps) {
  const { t } = useI18n()
  const layoutConfig = bookMeta.layoutConfig || DEFAULT_BOOK_LAYOUT

  const {
    value: draftContent,
    canUndo,
    canRedo,
    push: pushHistory,
    undo: undoHistory,
    redo: redoHistory,
    reset: resetHistory,
  } = useEditorHistory({ initialValue: content })

  const [highlightedParagraph, setHighlightedParagraph] = useState<number | null>(null)
  const [mappedScope, setMappedScope] = useState<MappedScope>('chapter')
  const [editorialScope, setEditorialScope] = useState<'chapter' | 'book'>('chapter')
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false)
  const [selectedMention, setSelectedMention] = useState<ActiveMentionSelection | null>(null)
  const [selectedQuote, setSelectedQuote] = useState('')
  const [markDialogOpen, setMarkDialogOpen] = useState(false)
  const [selectionHint, setSelectionHint] = useState(false)
  const [masterOpen, setMasterOpen] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)
  const [threadsData, setThreadsData] = useState<BookThreadsData | null>(null)
  const [knowledgeFiles, setKnowledgeFiles] = useState<KnowledgeFileSummary[]>([])

  const refreshChapterContext = useCallback(async () => {
    try {
      const [tr, kn] = await Promise.all([
        threadsRepository.getThreads(bookMeta.id),
        knowledgeRepository.list(bookMeta.id),
      ])
      setThreadsData(tr)
      setKnowledgeFiles(kn.files || [])
    } catch {
      // Keep editor resilient if context endpoints are unavailable
    }
  }, [bookMeta.id])

  useEffect(() => {
    void refreshChapterContext()
  }, [refreshChapterContext])

  useLiveSync(['threads', 'knowledge', 'meta'], () => {
    void refreshChapterContext()
  })

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const mappedContainerRef = useRef<HTMLDivElement>(null)
  const editorialContainerRef = useRef<HTMLDivElement>(null)
  const syncTimerRef = useRef<number | null>(null)
  const maxWaitTimerRef = useRef<number | null>(null)
  const lastCommittedRef = useRef(content)
  const prevChapterIdRef = useRef(chapter.id)
  const prevLengthRef = useRef(content.length)

  function clearSaveTimers() {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current)
      syncTimerRef.current = null
    }
    if (maxWaitTimerRef.current) {
      window.clearTimeout(maxWaitTimerRef.current)
      maxWaitTimerRef.current = null
    }
  }

  useEffect(() => {
    if (prevChapterIdRef.current !== chapter.id) {
      clearSaveTimers()
      prevChapterIdRef.current = chapter.id
      lastCommittedRef.current = content
      prevLengthRef.current = content.length
      resetHistory(content)
      return
    }
    if (content !== lastCommittedRef.current) {
      lastCommittedRef.current = content
      prevLengthRef.current = content.length
      resetHistory(content)
    }
  }, [chapter.id, content, resetHistory])

  useEffect(() => {
    return () => clearSaveTimers()
  }, [chapter.id])

  function commitValue(nextValue: string) {
    clearSaveTimers()
    if (nextValue !== lastCommittedRef.current) {
      lastCommittedRef.current = nextValue
      onChangeContent(nextValue)
    }
  }

  function scheduleSmartSave(nextValue: string) {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current)
    }
    syncTimerRef.current = window.setTimeout(() => {
      commitValue(nextValue)
    }, 2000)

    if (!maxWaitTimerRef.current) {
      maxWaitTimerRef.current = window.setTimeout(() => {
        commitValue(nextValue)
      }, 10000)
    }
  }

  function handleDraftChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const el = event.target
    const nextValue = el.value
    pushHistory({
      value: nextValue,
      selectionStart: el.selectionStart,
      selectionEnd: el.selectionEnd,
    })
    scheduleSmartSave(nextValue)
  }

  function applySnapshot(snapshot: { value: string; selectionStart: number; selectionEnd: number } | null) {
    if (!snapshot) return
    scheduleSmartSave(snapshot.value)
    window.requestAnimationFrame(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(snapshot.selectionStart, snapshot.selectionEnd)
    })
  }

  function handleUndo() {
    applySnapshot(undoHistory())
  }

  function handleRedo() {
    applySnapshot(redoHistory())
  }

  function handleEditorKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const isMod = event.metaKey || event.ctrlKey
    if (!isMod) return

    const key = event.key.toLowerCase()
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault()
      handleUndo()
    } else if ((key === 'z' && event.shiftKey) || key === 'y') {
      event.preventDefault()
      handleRedo()
    } else if (key === 's') {
      event.preventDefault()
      commitValue(draftContent)
    }
  }

  function flushDraftNow() {
    commitValue(draftContent)
  }

  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el || mode !== 'write') return

    const shrank = draftContent.length < prevLengthRef.current
    prevLengthRef.current = draftContent.length

    if (!shrank && el.style.height && el.scrollHeight <= el.clientHeight) {
      return
    }

    const viewport = el.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    const savedScrollTop = viewport ? viewport.scrollTop : 0

    if (shrank || !el.style.height) {
      el.style.height = 'auto'
    }
    const nextHeight = Math.max(460, el.scrollHeight)
    el.style.height = `${nextHeight}px`

    if (viewport) {
      viewport.scrollTop = savedScrollTop
    }
  }, [draftContent, mode, chapter.id])

  const onChangeModeRef = useRef(onChangeMode)
  onChangeModeRef.current = onChangeMode
  const lastJumpTokenRef = useRef<number | null>(null)

  useEffect(() => {
    if (!jumpTarget || jumpTarget.chapterId !== chapter.id) return
    if (lastJumpTokenRef.current === jumpTarget.token) return
    lastJumpTokenRef.current = jumpTarget.token

    onChangeModeRef.current('mapped')
    setHighlightedParagraph(jumpTarget.paragraphIndex)

    const timer = window.setTimeout(() => {
      const target = mappedContainerRef.current?.querySelector(
        `[data-paragraph-index="${jumpTarget.paragraphIndex}"]`,
      )
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)

    const clearTimer = window.setTimeout(() => setHighlightedParagraph(null), 2600)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(clearTimer)
    }
  }, [jumpTarget, chapter.id])

  const onSyncActiveChapterRef = useRef(onSyncActiveChapter)
  onSyncActiveChapterRef.current = onSyncActiveChapter

  const isBookScopeActive =
    (mode === 'mapped' && mappedScope === 'book') ||
    (mode === 'editorial' && editorialScope === 'book')

  const { suppressFor } = useScrollSpy({
    enabled: mode === 'mapped' && mappedScope === 'book' && Boolean(onSyncActiveChapter),
    containerRef: mappedContainerRef,
    itemSelector: '[data-mapped-chapter-id]',
    itemAttribute: 'data-mapped-chapter-id',
    activeId: chapter.id,
    onActiveChange: (nextId) => {
      onSyncActiveChapterRef.current?.(nextId)
    },
  })

  const { suppressFor: suppressEditorialFor } = useScrollSpy({
    enabled: mode === 'editorial' && editorialScope === 'book' && Boolean(onSyncActiveChapter),
    containerRef: editorialContainerRef,
    itemSelector: '[data-editorial-chapter-id]',
    itemAttribute: 'data-editorial-chapter-id',
    activeId: chapter.id,
    onActiveChange: (nextId) => {
      onSyncActiveChapterRef.current?.(nextId)
    },
  })

  const wasBookScopeRef = useRef(false)

  useLayoutEffect(() => {
    if (!isBookScopeActive) {
      wasBookScopeRef.current = false
      onSyncActiveChapterRef.current?.(null)
      return
    }
    const enteringBookScope = !wasBookScopeRef.current
    wasBookScopeRef.current = true

    const container =
      mode === 'mapped' && mappedScope === 'book'
        ? mappedContainerRef.current
        : mode === 'editorial' && editorialScope === 'book'
          ? editorialContainerRef.current
          : null
    const selector =
      mode === 'mapped'
        ? `[data-mapped-chapter-id="${chapter.id}"]`
        : `[data-editorial-chapter-id="${chapter.id}"]`

    if (enteringBookScope) {
      const target = container?.querySelector(selector)
      if (target) {
        suppressFor(550)
        suppressEditorialFor(550)
        target.scrollIntoView({ behavior: 'instant', block: 'start' })
      }
      return
    }

    const timer = window.setTimeout(() => {
      const target = container?.querySelector(selector)
      if (target) {
        suppressFor(550)
        suppressEditorialFor(550)
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 60)
    return () => window.clearTimeout(timer)
  }, [isBookScopeActive, mode, mappedScope, editorialScope, chapter.id, suppressFor, suppressEditorialFor])

  const words = useMemo(() => countWords(draftContent), [draftContent])
  const readingMin = useMemo(() => estimateReadingMinutes(words), [words])
  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  )
  const charById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  )
  const paragraphs = useMemo(() => splitMarkdownParagraphs(draftContent), [draftContent])

  const detectedCharactersInChapter = useMemo(() => {
    const mentions = findCharacterMentions(draftContent, characters, {
      chapterId: chapter.id,
      ignoredMentions,
    })
    const counts = new Map<string, number>()
    for (const m of mentions) {
      counts.set(m.characterId, (counts.get(m.characterId) || 0) + 1)
    }
    return characters
      .filter((c) => counts.has(c.id))
      .map((c) => ({ character: c, count: counts.get(c.id) || 0 }))
  }, [draftContent, characters, chapter.id, ignoredMentions])

  function handleCaptureSelection() {
    const el = textareaRef.current
    if (!el) return
    const slice = el.value.slice(el.selectionStart, el.selectionEnd).trim()
    if (!slice) {
      setSelectionHint(true)
      window.setTimeout(() => setSelectionHint(false), 3000)
      return
    }
    setSelectionHint(false)
    setSelectedQuote(slice)
    setMarkDialogOpen(true)
  }

  function renderParagraphWithMentions(
    paragraph: string,
    targetChapterId = chapter.id,
    targetMarks = chapterMarks,
  ) {
    const mentions = findCharacterMentions(paragraph, characters, {
      chapterId: targetChapterId,
      ignoredMentions,
    })

    const matchedMark = targetMarks.find(
      (m) => m.quote.trim().length > 8 && paragraph.includes(m.quote.trim()),
    )
    const markCategory = matchedMark ? categoriesById.get(matchedMark.categoryId) : undefined

    const wrapMarked = (node: React.ReactNode) =>
      markCategory ? (
        <span
          className="block rounded-md px-3 py-1.5"
          style={{
            backgroundColor: `${markCategory.color}12`,
            borderLeft: `3px solid ${markCategory.color}`,
          }}
        >
          {node}
        </span>
      ) : (
        node
      )

    if (mentions.length === 0) {
      return wrapMarked(paragraph)
    }

    const parts: React.ReactNode[] = []
    let cursor = 0
    mentions.forEach((m, idx) => {
      if (m.start > cursor) {
        parts.push(paragraph.slice(cursor, m.start))
      }
      const char = charById.get(m.characterId)
      const { snippet } = buildMentionSnippet(paragraph, m.start, m.end)
      parts.push(
        <button
          key={`${m.characterId}-${m.start}-${idx}`}
          type="button"
          onClick={() => {
            if (!char) return
            setSelectedMention({ character: char, snippet })
            onSelectCharacter(char.id)
          }}
          title={char ? `${char.name} — clique para inspecionar ou descartar` : undefined}
          className="mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-medium underline decoration-dotted underline-offset-2 transition-opacity hover:opacity-80 cursor-pointer"
          style={{
            backgroundColor: `${char?.color || '#2563eb'}1A`,
            color: char?.color || '#2563eb',
          }}
        >
          {paragraph.slice(m.start, m.end)}
        </button>,
      )
      cursor = m.end
    })
    if (cursor < paragraph.length) {
      parts.push(paragraph.slice(cursor))
    }

    return wrapMarked(parts)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Two-row Editor Toolbar */}
      <div className="no-print border-border/50 shrink-0 space-y-2 border-b px-5 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <Input
            value={chapter.title}
            onChange={(e) => onUpdateChapterMeta({ title: e.target.value })}
            className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-1.5 text-sm font-semibold shadow-none hover:border-input focus-visible:border-input"
          />
          <Select
            value={chapter.status}
            onValueChange={(val) => onUpdateChapterMeta({ status: val as ChapterStatus })}
          >
            <SelectTrigger className="h-8 w-auto min-w-30 shrink-0 whitespace-nowrap border-transparent bg-transparent text-xs shadow-none hover:border-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(CHAPTER_STATUS_META) as ChapterStatus[]).map((statusKey) => (
                <SelectItem key={statusKey} value={statusKey}>
                  {t(`status.${statusKey}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            value={mode}
            onValueChange={(v) => {
              flushDraftNow()
              onChangeMode(v as EditorMode)
            }}
          >
            <TabsList className="h-8 shrink-0 p-0.5">
              <TabsTrigger value="write" className="h-7 px-3 text-xs">
                <PenLine className="size-3.5" />
                {t('editor.modeWrite')}
              </TabsTrigger>
              <TabsTrigger value="mapped" className="h-7 px-3 text-xs">
                <Eye className="size-3.5" />
                {t('editor.modeMapped')}
              </TabsTrigger>
              <TabsTrigger value="editorial" className="h-7 px-3 text-xs">
                <BookOpenCheck className="size-3.5" />
                {t('editor.modeEditorial')}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex shrink-0 items-center gap-1.5">
            {mode === 'write' && chapter.kind !== 'catalog' && chapter.kind !== 'cover' && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  disabled={!canUndo}
                  onClick={handleUndo}
                  title={t('editor.undoTitle')}
                >
                  <Undo2 className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  disabled={!canRedo}
                  onClick={handleRedo}
                  title={t('editor.redoTitle')}
                >
                  <Redo2 className="size-3.5" />
                </Button>
                {onOpenImagePicker && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    onClick={onOpenImagePicker}
                  >
                    <Image className="size-3.5" />
                    {t('inspector.tabImages')}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 text-xs"
                  onClick={handleCaptureSelection}
                  title={t('editor.markPassageTitle')}
                >
                  <BookmarkPlus className="size-3.5" />
                  {t('editor.markPassage')}
                </Button>
              </>
            )}

            {mode === 'mapped' && (
              <SegmentedControl
                value={mappedScope}
                onChange={setMappedScope}
                options={[
                  { value: 'chapter', label: t('editor.mappedScopeChapter') },
                  { value: 'book', label: t('editor.mappedScopeBook') },
                ]}
              />
            )}

            {mode === 'editorial' && (
              <>
                <SegmentedControl
                  value={editorialScope}
                  onChange={setEditorialScope}
                  options={[
                    { value: 'chapter', label: t('editor.mappedScopeChapter') },
                    { value: 'book', label: t('editor.mappedScopeBook') },
                  ]}
                />
                <SegmentedControl
                  value={layoutMode}
                  onChange={onChangeLayoutMode}
                  options={[
                    { value: 'paginated', label: t('editor.layoutPaginated') },
                    { value: 'continuous', label: t('editor.layoutContinuous') },
                  ]}
                />
                {chapter.kind === 'cover' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 shrink-0 text-xs"
                    onClick={() => setCoverOpen(true)}
                  >
                    <Image className="size-3.5" />
                    {t('editor.configureCover')}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 text-xs"
                  onClick={() => setMasterOpen(true)}
                >
                  <SlidersHorizontal className="size-3.5" />
                  {t('editor.masterLayout')}
                </Button>
                <Popover open={pdfMenuOpen} onOpenChange={setPdfMenuOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="default" size="sm" className="h-8 shrink-0 gap-1 text-xs">
                      <Printer className="size-3.5" />
                      PDF
                      <ChevronDown className="size-3 opacity-80" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-56 space-y-1 p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPdfMenuOpen(false)
                        flushDraftNow()
                        onOpenPdfPreview('chapter')
                      }}
                      className="hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs transition-colors"
                    >
                      <FileText className="text-muted-foreground size-3.5 shrink-0" />
                      <span>{t('editor.pdfChapterButton')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPdfMenuOpen(false)
                        flushDraftNow()
                        onOpenPdfPreview('book')
                      }}
                      className="hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs font-medium transition-colors"
                    >
                      <BookOpen className="text-primary size-3.5 shrink-0" />
                      <span>{t('editor.pdfBookButton')}</span>
                    </button>
                  </PopoverContent>
                </Popover>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Canvas */}
      <ScrollArea className="min-h-0 flex-1">
        {mode === 'write' && chapter.kind === 'catalog' && (
          <CatalogEditorView
            bookMeta={bookMeta}
            onUpdateCatalog={(next) =>
              onUpdateCatalogData ? onUpdateCatalogData(next) : Promise.resolve()
            }
          />
        )}

        {mode === 'write' && chapter.kind === 'cover' && (
          <div className="mx-auto max-w-5xl px-6 py-8">
            <CoverConfigEditor bookMeta={bookMeta} onChange={onUpdateCoverConfig} />
          </div>
        )}

        {mode === 'write' && chapter.kind !== 'catalog' && chapter.kind !== 'cover' && (
          <div className="mx-auto max-w-3xl px-6 py-8">
            <ChapterContextStrip
              bookMeta={bookMeta}
              chapter={chapter}
              threadsData={threadsData}
              knowledgeFiles={knowledgeFiles}
              onUpdateKnowledgeRefs={(refs) =>
                onUpdateChapterMeta({ knowledgeRefs: refs.length ? refs : undefined })
              }
            />
            <div className="editorial-sheet bg-paper rounded-xl border px-8 py-9 md:px-12 md:py-10">
              <div className="mb-6 space-y-1">
                <p className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
                  {bookMeta.title}
                </p>
                <h2 className="font-serif text-2xl font-semibold tracking-tight">{chapter.title}</h2>
              </div>
              <Separator className="mb-6" />
              <textarea
                ref={textareaRef}
                value={draftContent}
                onChange={handleDraftChange}
                onKeyDown={handleEditorKeyDown}
                onBlur={flushDraftNow}
                placeholder={t('editor.writePlaceholder')}
                className="text-paper-foreground placeholder:text-muted-foreground/60 w-full resize-none overflow-hidden bg-transparent font-serif text-[18px] leading-[1.8] outline-none"
              />
            </div>
          </div>
        )}

        {mode === 'mapped' && (
          <div ref={mappedContainerRef} className="mx-auto max-w-3xl space-y-4 px-6 py-8">
            <div className="bg-card/80 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground mr-1">{t('editor.mappedInChapter')}</span>
                {detectedCharactersInChapter.length === 0 ? (
                  <span className="text-muted-foreground italic">
                    {t('editor.mappedNoCharacters')}
                  </span>
                ) : (
                  detectedCharactersInChapter.map(({ character, count }) => (
                    <button
                      key={character.id}
                      type="button"
                      onClick={() => onSelectCharacter(character.id)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer"
                      style={{
                        backgroundColor: `${character.color}16`,
                        color: character.color,
                      }}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: character.color }}
                      />
                      {character.name} ({count})
                    </button>
                  ))
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {(() => {
                  const chapterIgnored = ignoredMentions.filter((m) => m.chapterId === chapter.id)
                  if (chapterIgnored.length === 0 || !onRestoreIgnoredMention) return null
                  return (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                        >
                          <EyeOff className="size-3" />
                          {t('editor.ignoredMentionsBadge', { count: chapterIgnored.length })}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="end" className="w-80 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">
                            {t('editor.ignoredMentionsTitle')}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => onRestoreIgnoredMention(undefined, chapter.id)}
                          >
                            <RotateCcw className="size-3" />
                            {t('editor.restoreAllMentions')}
                          </Button>
                        </div>
                        <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                          {chapterIgnored.map((ign) => {
                            const char = characters.find((c) => c.id === ign.characterId)
                            return (
                              <div
                                key={ign.id}
                                className="bg-muted/40 flex items-start justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="font-medium" style={{ color: char?.color }}>
                                    {char?.name || ign.characterId}
                                  </div>
                                  <p className="text-muted-foreground line-clamp-2 text-[11px] italic">
                                    “{ign.snippet}”
                                  </p>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 shrink-0 px-2 text-[11px]"
                                  onClick={() => onRestoreIgnoredMention(ign.id)}
                                >
                                  <RotateCcw className="size-3" />
                                  {t('editor.restoreMention')}
                                </Button>
                              </div>
                            )
                          })}
                        </div>
                      </PopoverContent>
                    </Popover>
                  )
                })()}
                <Badge variant="outline">
                  {t('editor.mappedMarksCount', {
                    count:
                      mappedScope === 'book' && allMarks ? allMarks.length : chapterMarks.length,
                  })}
                </Badge>
              </div>
            </div>

            <ChapterContextStrip
              bookMeta={bookMeta}
              chapter={chapter}
              threadsData={threadsData}
              knowledgeFiles={knowledgeFiles}
              onUpdateKnowledgeRefs={(refs) =>
                onUpdateChapterMeta({ knowledgeRefs: refs.length ? refs : undefined })
              }
            />

            {selectedMention && (
              <div className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2 text-xs">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <User className="size-3.5 shrink-0" style={{ color: selectedMention.character.color }} />
                  <span className="shrink-0">
                    <strong>{selectedMention.character.name}</strong>
                  </span>
                  <span className="text-muted-foreground hidden truncate sm:inline">
                    “{selectedMention.snippet}”
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      onDismissMention({
                        characterId: selectedMention.character.id,
                        snippet: selectedMention.snippet,
                      })
                      setSelectedMention(null)
                    }}
                  >
                    <EyeOff className="size-3.5" />
                    {t('editor.dismissMention', { name: selectedMention.character.name })}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    onClick={() => setSelectedMention(null)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              </div>
            )}

            {mappedScope === 'chapter' ? (
              <div className="editorial-sheet bg-paper space-y-4 rounded-xl border px-8 py-9 font-serif text-[18px] leading-[1.8] md:px-12">
                {paragraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    data-paragraph-index={idx}
                    className={cn(
                      'rounded-md whitespace-pre-wrap transition-all duration-500',
                      highlightedParagraph === idx &&
                        'bg-primary/10 ring-primary/30 px-2 py-1 ring-2',
                    )}
                  >
                    {renderParagraphWithMentions(paragraph)}
                  </p>
                ))}
              </div>
            ) : (
              <div className="space-y-8">
                {(
                  [
                    { id: 'pre', label: t('sidebar.groupPre') },
                    { id: 'text', label: t('sidebar.groupText') },
                    { id: 'post', label: t('sidebar.groupPost') },
                  ] as const
                ).map((group) => {
                  const partChapters = bookMeta.chapters
                    .filter((ch) => getChapterSectionGroup(ch.kind) === group.id)
                    .sort((a, b) => a.order - b.order)
                  if (partChapters.length === 0) return null
                  return (
                    <section key={group.id} className="space-y-4">
                      <div className="flex items-center gap-3 px-1">
                        <span className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
                          {group.label}
                        </span>
                        <Separator className="flex-1" />
                      </div>

                      {partChapters.map((ch) => {
                        const isActive = ch.id === chapter.id
                        const rawText = isActive
                          ? draftContent
                          : chaptersContent?.[ch.id] ?? ''
                        const chParagraphs = splitMarkdownParagraphs(rawText)
                        const chMarks = (allMarks || chapterMarks).filter(
                          (m) => m.chapterId === ch.id,
                        )
                        return (
                          <div
                            key={ch.id}
                            data-mapped-chapter-id={ch.id}
                            className={cn(
                              'editorial-sheet bg-paper space-y-4 rounded-xl border px-8 py-8 font-serif text-[18px] leading-[1.8] md:px-12',
                              isActive && 'ring-primary/25 ring-2',
                            )}
                          >
                            <div className="border-border/60 flex items-center justify-between gap-2 border-b pb-3 font-sans">
                              <h3 className="font-serif text-lg font-semibold">{ch.title}</h3>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => {
                                  onSelectChapter(ch.id)
                                  onChangeMode('write')
                                }}
                              >
                                <PenLine className="size-3.5" />
                                {t('editor.mappedEditChapter')}
                              </Button>
                            </div>
                            {chParagraphs.length === 0 ? (
                              <p className="text-muted-foreground text-sm italic">
                                {t('editor.mappedEmptyChapter')}
                              </p>
                            ) : (
                              chParagraphs.map((paragraph, idx) => (
                                <p
                                  key={idx}
                                  data-paragraph-index={isActive ? idx : undefined}
                                  className={cn(
                                    'rounded-md whitespace-pre-wrap transition-all duration-500',
                                    isActive &&
                                      highlightedParagraph === idx &&
                                      'bg-primary/10 ring-primary/30 px-2 py-1 ring-2',
                                  )}
                                >
                                  {renderParagraphWithMentions(paragraph, ch.id, chMarks)}
                                </p>
                              ))
                            )}
                          </div>
                        )
                      })}
                    </section>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {mode === 'editorial' && (
          <div ref={editorialContainerRef} className="print-wrapper min-h-full px-4 py-10">
            {editorialScope === 'book' ? (
              <div className="space-y-8">
                {normalizeBookChapterOrders(bookMeta.parts, bookMeta.chapters).map((ch) => {
                  const chText =
                    ch.id === chapter.id ? draftContent : chaptersContent?.[ch.id] ?? ''
                  return (
                    <div key={ch.id} data-editorial-chapter-id={ch.id}>
                      <BookPageRenderer
                        templateId={bookMeta.pageTemplate}
                        bookId={bookMeta.id}
                        bookTitle={bookMeta.title}
                        bookSubtitle={bookMeta.subtitle}
                        bookAuthor={bookMeta.author}
                        bookLanguage={bookMeta.language}
                        parts={bookMeta.parts}
                        allChapters={bookMeta.chapters}
                        chapter={ch}
                        paragraphs={splitMarkdownParagraphs(chText)}
                        layoutMode={layoutMode}
                        layoutConfig={layoutConfig}
                        coverConfig={bookMeta.coverConfig}
                        catalogData={bookMeta.catalogData}
                        startPage={chapterStartPages[ch.id] || 1}
                        chapterStartPages={chapterStartPages}
                        onSelectChapter={onSelectChapter}
                      />
                    </div>
                  )
                })}
              </div>
            ) : (
              <BookPageRenderer
                templateId={bookMeta.pageTemplate}
                bookId={bookMeta.id}
                bookTitle={bookMeta.title}
                bookSubtitle={bookMeta.subtitle}
                bookAuthor={bookMeta.author}
                bookLanguage={bookMeta.language}
                parts={bookMeta.parts}
                allChapters={bookMeta.chapters}
                chapter={chapter}
                paragraphs={paragraphs}
                layoutMode={layoutMode}
                layoutConfig={layoutConfig}
                coverConfig={bookMeta.coverConfig}
                catalogData={bookMeta.catalogData}
                startPage={chapterStartPages[chapter.id] || 1}
                chapterStartPages={chapterStartPages}
                onSelectChapter={onSelectChapter}
              />
            )}
          </div>
        )}
      </ScrollArea>

      {/* Slim Footer */}
      <div className="no-print border-border/50 text-muted-foreground flex items-center justify-between border-t px-5 py-1.5 text-xs">
        <span>
          {t('editor.footerStats', { words: formatNumber(words), min: readingMin })}
        </span>
        {selectionHint ? (
          <span className="text-primary font-medium">
            Selecione um trecho no texto antes de clicar em “Marcar Trecho”.
          </span>
        ) : (
          <span>{detectedCharactersInChapter.length} personagens citados neste capítulo</span>
        )}
      </div>

      <MarkPassageDialog
        open={markDialogOpen}
        onOpenChange={setMarkDialogOpen}
        quote={selectedQuote}
        categories={categories}
        onSave={onAddPassageMark}
      />

      <MasterLayoutDialog
        open={masterOpen}
        onOpenChange={setMasterOpen}
        layoutConfig={layoutConfig}
        onApply={onUpdateLayoutConfig}
      />

      <CoverConfigDialog
        open={coverOpen}
        onOpenChange={setCoverOpen}
        bookMeta={bookMeta}
        onSave={onUpdateCoverConfig}
      />
    </div>
  )
}
