import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Globe,
  List,
  Loader2,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { DOCUMENT_FONT_OPTIONS, ScrollArea, cn, resolveDocumentFontOption } from '@ghost/ui'
import { useBookPagination } from '@/hooks/use-book-pagination'
import {
  buildEditorialTocGroups,
  normalizeBookChapterOrders,
  resolveChapterPageAlignment,
} from '@/lib/editorial-sections'
import { resolveParagraphTypography } from '@/lib/book-layout'
import { adaptImageStyleForTheme, resolveBookImageStyle } from '@/lib/image-filter-engine'
import { estimateReadingMinutes } from '@/lib/text-metrics'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import { ChapterProse, type ReaderThemePalette } from './ChapterProse'
import { PagedReaderView } from './PagedReaderView'
import { loadReaderProgress, saveReaderProgress } from './reader-storage'
import type {
  ReaderBookManifest,
  ReaderChapterPayload,
  ReaderDataSource,
  ReaderFontChoice,
  ReaderMeasureId,
  ReaderProgressState,
  ReaderReadingMode,
  ReaderThemeId,
} from './reader-types'

interface BookReaderAppProps {
  dataSource: ReaderDataSource
  locale?: 'pt-BR' | 'en'
  onBack?: () => void
  onOpenStudio?: (bookId: string) => void
}

type ThemePalette = ReaderThemePalette

function getThemePalette(theme: ReaderThemeId, bookPaperColor: string): ThemePalette {
  switch (theme) {
    case 'light':
      return {
        bg: '#ffffff',
        fg: '#171717',
        muted: '#6b6b6b',
        surface: '#f6f6f5',
        border: 'rgba(23, 23, 23, 0.10)',
        accent: '#7c2d12',
        isDark: false,
      }
    case 'sepia':
      return {
        bg: '#f2e8d5',
        fg: '#2b2117',
        muted: '#6e5c48',
        surface: '#e8dbc3',
        border: 'rgba(43, 33, 23, 0.12)',
        accent: '#7c2d12',
        isDark: false,
      }
    case 'night':
      return {
        bg: '#131211',
        fg: '#e7e1d6',
        muted: '#9b9386',
        surface: '#1d1b19',
        border: 'rgba(231, 225, 214, 0.12)',
        accent: '#d99b52',
        isDark: true,
      }
    case 'book':
    default:
      return {
        bg: bookPaperColor,
        fg: '#1f1c18',
        muted: '#5c5347',
        surface: 'rgba(31, 28, 24, 0.055)',
        border: 'rgba(31, 28, 24, 0.15)',
        accent: '#7c2d12',
        isDark: false,
      }
  }
}

const MEASURE_CLASS: Record<ReaderMeasureId, string> = {
  compact: 'max-w-[56ch]',
  comfortable: 'max-w-[66ch]',
  wide: 'max-w-[76ch]',
}

export function BookReaderApp({
  dataSource,
  locale = 'pt-BR',
  onBack,
  onOpenStudio,
}: BookReaderAppProps) {
  const isEn = locale === 'en'
  const [loadingBook, setLoadingBook] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lockedInfo, setLockedInfo] = useState<{
    bookTitle?: string
    bookAuthor?: string
    coverImageUrl?: string | null
  } | null>(null)
  const [accessCode, setAccessCode] = useState('')
  const [unlocking, setUnlocking] = useState(false)
  const [unlockError, setUnlockError] = useState<string | null>(null)

  const [manifest, setManifest] = useState<ReaderBookManifest | null>(null)
  const [progress, setProgress] = useState<ReaderProgressState | null>(null)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null)
  const [chapterPayload, setChapterPayload] = useState<ReaderChapterPayload | null>(null)
  const [loadingChapter, setLoadingChapter] = useState(false)
  const [chapterCache, setChapterCache] = useState<Record<string, ReaderChapterPayload>>({})
  const [loadingContinuous, setLoadingContinuous] = useState(false)
  const [scrollRatio, setScrollRatio] = useState(0)

  const [tocOpen, setTocOpen] = useState(false)
  const [tocTab, setTocTab] = useState<'chapters' | 'bookmarks'>('chapters')
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const [showCoverLanding, setShowCoverLanding] = useState(false)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pendingRestoreRatioRef = useRef<number | null>(null)
  const saveScrollTimerRef = useRef<number | null>(null)
  const continuousSectionRefs = useRef<Record<string, HTMLElement | null>>({})
  const isProgrammaticScrollRef = useRef(false)
  const pendingContinuousScrollRef = useRef<string | null>(null)

  const orderedChapters = useMemo(() => {
    if (!manifest) return []
    return normalizeBookChapterOrders(manifest.meta.parts || [], manifest.meta.chapters || [])
  }, [manifest])

  const loadBookManifest = useCallback(async () => {
    setLoadingBook(true)
    setError(null)
    try {
      const result = await dataSource.loadBook()
      if (result.status === 'locked') {
        setLockedInfo(result)
        setManifest(null)
        return
      }
      setLockedInfo(null)
      setManifest(result.manifest)

      const bookId = result.manifest.meta.id
      const saved = loadReaderProgress(bookId)
      const chapters = [...result.manifest.meta.chapters].sort((a, b) => a.order - b.order)
      const defaultLang = result.manifest.meta.language || 'pt-BR'
      const validSavedLang = result.manifest.availableLanguages.some((l) => l.code === saved.lang)
        ? saved.lang
        : defaultLang

      const resolvedProgress: ReaderProgressState = {
        ...saved,
        lang: validSavedLang,
      }
      setProgress(resolvedProgress)

      const savedChapter = chapters.find((c) => c.id === saved.chapterId)
      const firstReadable =
        chapters.find((c) => c.kind !== 'cover') || chapters[0] || null

      if (savedChapter && savedChapter.kind !== 'cover') {
        setActiveChapterId(savedChapter.id)
        pendingRestoreRatioRef.current = saved.scrollRatio
        setShowCoverLanding(false)
      } else {
        setActiveChapterId(firstReadable?.id || null)
        setShowCoverLanding(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load book.')
    } finally {
      setLoadingBook(false)
    }
  }, [dataSource])

  useEffect(() => {
    void loadBookManifest()
  }, [loadBookManifest])

  const updateProgress = useCallback(
    (updater: (prev: ReaderProgressState) => ReaderProgressState) => {
      if (!manifest) return
      setProgress((prev) => {
        if (!prev) return prev
        const next = updater(prev)
        saveReaderProgress(manifest.meta.id, next)
        return next
      })
    },
    [manifest],
  )

  const readingMode: ReaderReadingMode = progress?.readingMode || 'chapter'

  // Fetch active chapter on demand (chapter & paged modes)
  useEffect(() => {
    if (!manifest || !activeChapterId || readingMode === 'continuous') return
    const langKey = progress?.lang || manifest.meta.language || 'pt-BR'
    const cacheKey = `${langKey}:${activeChapterId}`
    const cached = chapterCache[cacheKey]

    const restoreScroll = () => {
      requestAnimationFrame(() => {
        const el = scrollRef.current
        if (!el) return
        const targetRatio = pendingRestoreRatioRef.current
        pendingRestoreRatioRef.current = null
        if (targetRatio && targetRatio > 0.02) {
          const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight)
          el.scrollTop = Math.round(maxScroll * targetRatio)
          setScrollRatio(targetRatio)
        } else {
          el.scrollTop = 0
        }
      })
    }

    if (cached) {
      setChapterPayload(cached)
      setLoadingChapter(false)
      setScrollRatio(0)
      restoreScroll()
      return
    }

    let cancelled = false
    setLoadingChapter(true)
    dataSource
      .loadChapter(activeChapterId, progress?.lang)
      .then((payload) => {
        if (cancelled) return
        setChapterCache((prev) => ({ ...prev, [cacheKey]: payload }))
        setChapterPayload(payload)
        setScrollRatio(0)
        restoreScroll()
      })
      .catch(() => {
        if (!cancelled) setChapterPayload(null)
      })
      .finally(() => {
        if (!cancelled) setLoadingChapter(false)
      })
    return () => {
      cancelled = true
    }
  }, [manifest, activeChapterId, progress?.lang, readingMode, chapterCache, dataSource])

  const markChapterCompleted = useCallback(
    (chapterId: string) => {
      updateProgress((prev) => {
        if (prev.completedChapters.includes(chapterId)) return prev
        return {
          ...prev,
          completedChapters: [...prev.completedChapters, chapterId],
        }
      })
    },
    [updateProgress],
  )

  const toggleChapterCompleted = useCallback(
    (chapterId: string) => {
      updateProgress((prev) => {
        const isDone = prev.completedChapters.includes(chapterId)
        const existingPages = prev.completedPages || []
        return {
          ...prev,
          completedChapters: isDone
            ? prev.completedChapters.filter((id) => id !== chapterId)
            : [...prev.completedChapters, chapterId],
          completedPages: isDone
            ? existingPages.filter((p) => !p.startsWith(`${chapterId}:`))
            : existingPages,
        }
      })
    },
    [updateProgress],
  )

  const markPageCompleted = useCallback(
    (chapterId: string, pageIdx: number) => {
      const key = `${chapterId}:${pageIdx}`
      updateProgress((prev) => {
        const existing = prev.completedPages || []
        if (existing.includes(key)) return prev
        return {
          ...prev,
          completedPages: [...existing, key],
        }
      })
    },
    [updateProgress],
  )

  const togglePageCompleted = useCallback(
    (chapterId: string, pageIdx: number) => {
      const key = `${chapterId}:${pageIdx}`
      updateProgress((prev) => {
        const existing = prev.completedPages || []
        const isDone = existing.includes(key)
        return {
          ...prev,
          completedPages: isDone
            ? existing.filter((p) => p !== key)
            : [...existing, key],
          completedChapters: isDone
            ? prev.completedChapters.filter((id) => id !== chapterId)
            : prev.completedChapters,
        }
      })
    },
    [updateProgress],
  )

  const scrollToContinuousChapter = useCallback((chapterId: string): boolean => {
    const root = scrollRef.current
    const target = continuousSectionRefs.current[chapterId]
    if (!root || !target) return false
    const rootRect = root.getBoundingClientRect()
    const targetRect = target.getBoundingClientRect()
    const top = Math.max(0, root.scrollTop + (targetRect.top - rootRect.top) - 16)
    isProgrammaticScrollRef.current = true
    root.scrollTo({ top, behavior: 'smooth' })
    window.setTimeout(() => {
      isProgrammaticScrollRef.current = false
    }, 650)
    return true
  }, [])

  const navigateToChapter = useCallback(
    (chapterId: string, markCurrentDone = false) => {
      if (markCurrentDone && activeChapterId) {
        markChapterCompleted(activeChapterId)
      }
      setShowCoverLanding(false)
      setActiveChapterId(chapterId)
      setTocOpen(false)
      pendingRestoreRatioRef.current = 0
      updateProgress((prev) => ({
        ...prev,
        chapterId,
        scrollRatio: 0,
      }))
      if (readingMode === 'continuous') {
        requestAnimationFrame(() => {
          if (!scrollToContinuousChapter(chapterId)) {
            pendingContinuousScrollRef.current = chapterId
          }
        })
      }
    },
    [activeChapterId, markChapterCompleted, readingMode, scrollToContinuousChapter, updateProgress],
  )

  const readableChapters = useMemo(
    () => orderedChapters.filter((c) => c.kind !== 'cover' && c.kind !== 'toc'),
    [orderedChapters],
  )

  // Load all chapters in continuous & paged modes (cached by lang:chapterId) for continuous scroll & book pagination
  useEffect(() => {
    if (!manifest || showCoverLanding || (readingMode !== 'continuous' && readingMode !== 'paged')) return
    const langKey = progress?.lang || manifest.meta.language || 'pt-BR'
    const toLoad = orderedChapters.filter(
      (ch) => ch.kind !== 'cover' && !chapterCache[`${langKey}:${ch.id}`],
    )
    if (toLoad.length === 0) return

    let cancelled = false
    if (readingMode === 'continuous') setLoadingContinuous(true)
    Promise.all(
      toLoad.map((ch) =>
        dataSource
          .loadChapter(ch.id, progress?.lang)
          .then((payload) => ({ key: `${langKey}:${ch.id}`, payload }))
          .catch(() => null),
      ),
    )
      .then((results) => {
        if (cancelled) return
        setChapterCache((prev) => {
          const next = { ...prev }
          for (const item of results) {
            if (item) next[item.key] = item.payload
          }
          return next
        })
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingContinuous(false)
          const pendingId = pendingContinuousScrollRef.current
          if (pendingId) {
            pendingContinuousScrollRef.current = null
            requestAnimationFrame(() => {
              scrollToContinuousChapter(pendingId)
            })
          }
        }
      })

    return () => {
      cancelled = true
    }
  }, [manifest, showCoverLanding, readingMode, orderedChapters, progress?.lang, chapterCache, dataSource, scrollToContinuousChapter])

  const chaptersContentMap = useMemo(() => {
    if (!manifest || readingMode !== 'paged') return {}
    const langKey = progress?.lang || manifest.meta.language || 'pt-BR'
    const map: Record<string, string> = {}
    for (const ch of orderedChapters) {
      const cached = chapterCache[`${langKey}:${ch.id}`]
      if (cached) map[ch.id] = cached.content
    }
    if (activeChapterId && chapterPayload) {
      map[activeChapterId] = chapterPayload.content
    }
    return map
  }, [manifest, readingMode, progress?.lang, orderedChapters, chapterCache, activeChapterId, chapterPayload])

  const bookPagination = useBookPagination(
    manifest?.meta || null,
    chaptersContentMap,
    !showCoverLanding && readingMode === 'paged',
  )

  // Observe visible chapter in continuous mode to update active chapter & mark previous read
  useEffect(() => {
    if (
      showCoverLanding ||
      readingMode !== 'continuous' ||
      loadingContinuous ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return
    }
    const root = scrollRef.current
    if (!root) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (isProgrammaticScrollRef.current) return
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        const topEntry = visible[0]
        const nextId = topEntry?.target.getAttribute('data-chapter-id')
        if (!nextId || nextId === activeChapterId) return

        const prevIdx = readableChapters.findIndex((c) => c.id === activeChapterId)
        const nextIdx = readableChapters.findIndex((c) => c.id === nextId)
        if (prevIdx >= 0 && nextIdx > prevIdx && activeChapterId) {
          markChapterCompleted(activeChapterId)
        }
        setActiveChapterId(nextId)
        updateProgress((prev) => ({
          ...prev,
          chapterId: nextId,
        }))
      },
      {
        root,
        rootMargin: '-12% 0px -70% 0px',
        threshold: 0,
      },
    )

    for (const ch of readableChapters) {
      const el = continuousSectionRefs.current[ch.id]
      if (el) observer.observe(el)
    }

    return () => observer.disconnect()
  }, [
    showCoverLanding,
    readingMode,
    loadingContinuous,
    readableChapters,
    activeChapterId,
    markChapterCompleted,
    updateProgress,
  ])

  const activeIndex = useMemo(
    () => readableChapters.findIndex((c) => c.id === activeChapterId),
    [readableChapters, activeChapterId],
  )
  const prevChapter = activeIndex > 0 ? readableChapters[activeIndex - 1] : null
  const nextChapter =
    activeIndex >= 0 && activeIndex < readableChapters.length - 1
      ? readableChapters[activeIndex + 1]
      : null

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.key === 'Escape') {
        setTocOpen(false)
        setAppearanceOpen(false)
        return
      }
      if (showCoverLanding || tocOpen || readingMode === 'paged') return
      if (e.key === 'ArrowRight' && nextChapter) {
        navigateToChapter(nextChapter.id, true)
      } else if (e.key === 'ArrowLeft' && prevChapter) {
        navigateToChapter(prevChapter.id, false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showCoverLanding, tocOpen, readingMode, nextChapter, prevChapter, navigateToChapter])

  function handleScroll() {
    const el = scrollRef.current
    if (!el || !activeChapterId || showCoverLanding) return
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight)
    const ratio = Math.min(1, Math.max(0, el.scrollTop / maxScroll))
    setScrollRatio(ratio)

    if (ratio >= 0.85) {
      markChapterCompleted(activeChapterId)
    }

    if (saveScrollTimerRef.current) {
      window.clearTimeout(saveScrollTimerRef.current)
    }
    saveScrollTimerRef.current = window.setTimeout(() => {
      updateProgress((prev) => ({
        ...prev,
        chapterId: activeChapterId,
        scrollRatio: Number(ratio.toFixed(3)),
      }))
    }, 350)
  }

  async function handleUnlockSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!dataSource.unlock || !accessCode.trim()) return
    setUnlocking(true)
    setUnlockError(null)
    try {
      const res = await dataSource.unlock(accessCode.trim())
      if (res.ok) {
        setAccessCode('')
        await loadBookManifest()
      } else {
        setUnlockError(res.error || (isEn ? 'Invalid access code.' : 'Código de acesso inválido.'))
      }
    } finally {
      setUnlocking(false)
    }
  }

  // --- LOADING STATE ---
  if (loadingBook) {
    return (
      <div className="bg-[#faf7f0] text-[#1f1c18] flex h-screen flex-col items-center justify-center gap-3 font-serif">
        <Loader2 className="size-6 animate-spin opacity-60" />
        <p className="text-sm opacity-70">{isEn ? 'Opening book…' : 'Abrindo livro…'}</p>
      </div>
    )
  }

  // --- LOCKED / ACCESS CODE GATE ---
  if (lockedInfo) {
    return (
      <div className="bg-[#faf7f0] text-[#1f1c18] flex min-h-screen items-center justify-center p-6">
        <form
          onSubmit={handleUnlockSubmit}
          className="w-full max-w-sm space-y-6 rounded-2xl border border-stone-300/70 bg-white/80 p-7 text-center shadow-sm backdrop-blur-sm"
        >
          {lockedInfo.coverImageUrl ? (
            <img
              src={lockedInfo.coverImageUrl}
              alt={lockedInfo.bookTitle || 'Book cover'}
              className="mx-auto h-40 w-auto rounded-lg object-contain shadow-md"
            />
          ) : (
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-stone-300/70 bg-stone-100">
              <Lock className="size-6 text-stone-600" />
            </div>
          )}

          <div className="space-y-1">
            {lockedInfo.bookAuthor && (
              <p className="text-[11px] tracking-[0.2em] text-stone-500 uppercase">
                {lockedInfo.bookAuthor}
              </p>
            )}
            <h1 className="font-serif text-2xl font-semibold text-balance">
              {lockedInfo.bookTitle || (isEn ? 'Protected Edition' : 'Edição Protegida')}
            </h1>
            <p className="text-xs text-stone-500">
              {isEn
                ? 'Enter the access code to start reading.'
                : 'Informe o código de acesso para abrir a leitura.'}
            </p>
          </div>

          <div className="space-y-2.5">
            <input
              type="password"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder={isEn ? 'Access code' : 'Código de acesso'}
              autoFocus
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-center text-sm outline-none focus:border-stone-800"
            />
            {unlockError && <p className="text-xs text-rose-600">{unlockError}</p>}
            <button
              type="submit"
              disabled={unlocking || !accessCode.trim()}
              className="w-full cursor-pointer rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {unlocking
                ? isEn
                  ? 'Verifying…'
                  : 'Verificando…'
                : isEn
                  ? 'Unlock book'
                  : 'Desbloquear leitura'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  // --- ERROR STATE ---
  if (error || !manifest || !progress) {
    return (
      <div className="bg-[#faf7f0] text-[#1f1c18] flex h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <BookOpen className="size-8 opacity-40" />
        <p className="font-serif text-lg">
          {isEn ? 'Could not load this book.' : 'Não foi possível carregar este livro.'}
        </p>
        {error && <p className="text-xs opacity-60">{error}</p>}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium"
          >
            {isEn ? 'Back' : 'Voltar'}
          </button>
        )}
      </div>
    )
  }

  const { meta } = manifest
  const typography = resolveParagraphTypography(meta.layoutConfig)
  const activeFontCss =
    progress.fontFamily && progress.fontFamily !== 'book'
      ? resolveDocumentFontOption({
          ...(meta.layoutConfig || {
            fontSize: 15,
            lineHeight: 1.38,
            paragraphGap: 8,
            firstLineIndent: 24,
          }),
          fontFamily: progress.fontFamily,
        }).cssFamily
      : typography.fontFamilyCss
  const imageStyle = resolveBookImageStyle(meta.layoutConfig)
  const palette = getThemePalette(progress.theme, typography.paperColor)
  const activeLang = progress.lang || meta.language || 'pt-BR'
  const effectiveImageStyle = adaptImageStyleForTheme(imageStyle, {
    isDark: palette.isDark,
    bg: palette.bg,
    fg: palette.fg,
  })
  const showCaptions = effectiveImageStyle.showCaptions !== false

  const bodyPartIds = new Set(
    readableChapters
      .filter((c) => !c.kind || c.kind === 'chapter')
      .map((c) => c.partId),
  )
  const populatedBodyPartCount = meta.parts.filter((p) => bodyPartIds.has(p.id)).length

  const activeChapter = readableChapters.find((c) => c.id === activeChapterId) || readableChapters[0]
  const activePart =
    populatedBodyPartCount > 1 &&
    activeChapter &&
    (!activeChapter.kind || activeChapter.kind === 'chapter')
      ? meta.parts.find((p) => p.id === activeChapter.partId)
      : undefined

  const completedCount = readableChapters.filter((c) =>
    progress.completedChapters.includes(c.id),
  ).length
  const bookProgressPct =
    readableChapters.length > 0
      ? Math.round((completedCount / readableChapters.length) * 100)
      : 0

  const isBookmarked = Boolean(
    activeChapter && progress.bookmarks.some((b) => b.chapterId === activeChapter.id),
  )
  const isActiveChapterRead = Boolean(
    activeChapter && progress.completedChapters.includes(activeChapter.id),
  )

  function toggleBookmark() {
    if (!activeChapter) return
    const chapterTitle = chapterPayload?.title || activeChapter.title
    updateProgress((prev) => {
      const exists = prev.bookmarks.some((b) => b.chapterId === activeChapter.id)
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((b) => b.chapterId !== activeChapter.id)
          : [
              {
                chapterId: activeChapter.id,
                chapterTitle,
                savedAt: new Date().toISOString(),
              },
              ...prev.bookmarks,
            ],
      }
    })
  }

  const activeCacheKey =
    manifest && activeChapterId
      ? `${progress?.lang || manifest.meta.language || 'pt-BR'}:${activeChapterId}`
      : null
  const activeCachedPayload = activeCacheKey ? chapterCache[activeCacheKey] : undefined
  const activeDisplayPayload = activeCachedPayload || chapterPayload
  const isActiveChapterLoading = Boolean(loadingChapter && !activeCachedPayload)

  const displayBookTitle = activeDisplayPayload?.bookTitle || meta.title
  const displayBookSubtitle = chapterPayload?.bookSubtitle || meta.subtitle
  const displayBookDescription = chapterPayload?.bookDescription || meta.description
  const totalReadingMin = estimateReadingMinutes(manifest.totalWords)
  const chapterReadingMin = estimateReadingMinutes(
    chapterPayload?.wordCount || manifest.chapterWordCounts[activeChapter?.id || ''] || 0,
  )

  const savedResumeChapter = readableChapters.find((c) => c.id === progress.chapterId)
  const hasSavedProgress = Boolean(
    savedResumeChapter &&
      (progress.completedChapters.length > 0 ||
        progress.scrollRatio > 0.05 ||
        savedResumeChapter.id !== readableChapters[0]?.id),
  )

  const groupedToc = buildEditorialTocGroups(meta.parts, readableChapters)
  const activeAlignment = activeChapter
    ? resolveChapterPageAlignment(activeChapter)
    : { verticalClass: 'justify-start', textAlign: undefined }

  return (
    <div
      lang={activeLang}
      className={cn(
        'relative flex h-screen flex-col overflow-hidden transition-colors duration-300',
        manifest.protectCopy && 'select-none',
      )}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
      onContextMenu={manifest.protectCopy ? (e) => e.preventDefault() : undefined}
    >
      {/* Top minimal frosted header */}
      <header
        className="relative z-20 shrink-0 backdrop-blur-md transition-colors duration-300"
        style={{
          backgroundColor: palette.isDark
            ? 'rgba(19, 18, 17, 0.88)'
            : 'color-mix(in srgb, ' + palette.bg + ' 90%, transparent)',
          borderBottom: `1px solid ${palette.border}`,
        }}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                title={isEn ? 'Back' : 'Voltar'}
              >
                <ArrowLeft className="size-4" />
              </button>
            )}

            {!showCoverLanding && readableChapters.length > 0 ? (
              <div
                className="inline-flex h-9 shrink-0 items-center overflow-hidden rounded-full text-xs font-medium transition-colors"
                style={{
                  backgroundColor: tocOpen ? palette.surface : 'transparent',
                  border: `1px solid ${palette.border}`,
                }}
              >
                <button
                  type="button"
                  disabled={!prevChapter}
                  onClick={() => prevChapter && navigateToChapter(prevChapter.id)}
                  title={
                    prevChapter
                      ? `${isEn ? 'Previous' : 'Anterior'}: ${prevChapter.title}`
                      : isEn
                        ? 'First chapter'
                        : 'Primeiro capítulo'
                  }
                  aria-label={isEn ? 'Previous chapter' : 'Capítulo anterior'}
                  className="inline-flex h-full cursor-pointer items-center justify-center px-2 transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-25"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAppearanceOpen(false)
                    setTocOpen((v) => !v)
                  }}
                  className="inline-flex h-full cursor-pointer items-center gap-1.5 px-2.5 transition-opacity hover:opacity-80"
                  style={{
                    borderLeft: `1px solid ${palette.border}`,
                    borderRight: `1px solid ${palette.border}`,
                  }}
                >
                  <List className="size-3.5" />
                  <span className="hidden sm:inline">{isEn ? 'Contents' : 'Sumário'}</span>
                  {activeIndex >= 0 && (
                    <span className="font-mono text-[11px] opacity-65">
                      {activeIndex + 1}/{readableChapters.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!nextChapter}
                  onClick={() => nextChapter && navigateToChapter(nextChapter.id, true)}
                  title={
                    nextChapter
                      ? `${isEn ? 'Next' : 'Próximo'}: ${nextChapter.title}`
                      : isEn
                        ? 'Last chapter'
                        : 'Último capítulo'
                  }
                  aria-label={isEn ? 'Next chapter' : 'Próximo capítulo'}
                  className="inline-flex h-full cursor-pointer items-center justify-center px-2 transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-25"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAppearanceOpen(false)
                  setTocOpen((v) => !v)
                }}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: tocOpen ? palette.surface : 'transparent',
                  border: `1px solid ${palette.border}`,
                }}
              >
                <List className="size-3.5" />
                <span className="hidden sm:inline">{isEn ? 'Contents' : 'Sumário'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCoverLanding(true)}
              className="min-w-0 cursor-pointer truncate px-1 text-left"
              title={displayBookTitle}
            >
              <span className="block truncate font-serif text-sm font-medium leading-tight">
                {displayBookTitle}
              </span>
              {!showCoverLanding && activeChapter && (
                <span
                  className="block truncate text-[11px] leading-tight"
                  style={{ color: palette.muted }}
                >
                  {chapterPayload?.title || activeChapter.title}
                </span>
              )}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!showCoverLanding && activeChapter && (
              <button
                type="button"
                onClick={toggleBookmark}
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-black/5"
                title={isEn ? 'Bookmark chapter' : 'Marcar capítulo'}
              >
                <Bookmark
                  className="size-4"
                  style={{
                    color: isBookmarked ? palette.accent : palette.muted,
                    fill: isBookmarked ? palette.accent : 'none',
                  }}
                />
              </button>
            )}

            {manifest.availableLanguages.length > 1 && (
              <label
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs"
                style={{ border: `1px solid ${palette.border}` }}
              >
                <Globe className="size-3.5 opacity-65" />
                <select
                  value={activeLang}
                  onChange={(e) =>
                    updateProgress((prev) => ({ ...prev, lang: e.target.value }))
                  }
                  className="cursor-pointer bg-transparent text-xs outline-none"
                >
                  {manifest.availableLanguages.map((l) => (
                    <option key={l.code} value={l.code} className="text-stone-900">
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => {
                setTocOpen(false)
                setAppearanceOpen((v) => !v)
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors"
              style={{
                backgroundColor: appearanceOpen ? palette.surface : 'transparent',
                border: `1px solid ${palette.border}`,
              }}
              title={isEn ? 'Reading appearance' : 'Aparência de leitura'}
            >
              <Type className="size-3.5" />
              <span className="font-serif text-xs">Aa</span>
            </button>

            {onOpenStudio && (
              <button
                type="button"
                onClick={() => onOpenStudio(meta.id)}
                className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-opacity hover:opacity-85 md:inline-flex"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <BookOpen className="size-3.5" />
                <span>{isEn ? 'Studio' : 'Estúdio'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Hairline reading progress bar */}
        {!showCoverLanding && (
          <div className="h-[2px] w-full bg-transparent">
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${Math.round(scrollRatio * 100)}%`,
                backgroundColor: palette.accent,
                opacity: 0.75,
              }}
            />
          </div>
        )}
      </header>

      {/* Appearance Popover */}
      {appearanceOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setAppearanceOpen(false)}
          />
          <div
            className="fixed top-16 right-4 z-40 w-76 space-y-4 rounded-2xl p-4 shadow-xl"
            style={{
              backgroundColor: palette.isDark ? '#1c1a18' : '#ffffff',
              color: palette.isDark ? '#e7e1d6' : '#1f1c18',
              border: `1px solid ${palette.border}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide uppercase opacity-65">
                {isEn ? 'Reading comfort' : 'Conforto de leitura'}
              </span>
              <button
                type="button"
                onClick={() => setAppearanceOpen(false)}
                className="cursor-pointer opacity-60 hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Theme swatches */}
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: 'book', label: isEn ? 'Book' : 'Livro', swatch: typography.paperColor },
                  { id: 'light', label: isEn ? 'Light' : 'Claro', swatch: '#ffffff' },
                  { id: 'sepia', label: isEn ? 'Sepia' : 'Sépia', swatch: '#f2e8d5' },
                  { id: 'night', label: isEn ? 'Night' : 'Noite', swatch: '#181715' },
                ] as Array<{ id: ReaderThemeId; label: string; swatch: string }>
              ).map((item) => {
                const active = progress.theme === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateProgress((p) => ({ ...p, theme: item.id }))}
                    className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl p-2 text-[11px] transition-all"
                    style={{
                      border: active
                        ? `2px solid ${palette.accent}`
                        : `1px solid ${palette.border}`,
                    }}
                  >
                    <span
                      className="size-6 rounded-full border border-black/15 shadow-xs"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span className={active ? 'font-semibold' : 'opacity-75'}>{item.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Font family */}
            <div className="space-y-1.5">
              <span className="text-xs opacity-70">
                {isEn ? 'Font family' : 'Tipo de fonte'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      id: 'book' as ReaderFontChoice,
                      label: isEn ? 'Book default' : 'Padrão do livro',
                      cssFamily: typography.fontFamilyCss,
                    },
                    ...DOCUMENT_FONT_OPTIONS.map((f) => ({
                      id: f.id as ReaderFontChoice,
                      label: f.label,
                      cssFamily: f.cssFamily,
                    })),
                  ]
                ).map((item) => {
                  const active = (progress.fontFamily || 'book') === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateProgress((p) => ({ ...p, fontFamily: item.id }))}
                      className="cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors"
                      style={{
                        fontFamily: item.cssFamily,
                        border: active
                          ? `1.5px solid ${palette.accent}`
                          : `1px solid ${palette.border}`,
                        backgroundColor: active ? palette.surface : 'transparent',
                        fontWeight: active ? 600 : 400,
                      }}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Font size */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-70">{isEn ? 'Text size' : 'Tamanho da fonte'}</span>
                <span className="font-mono text-[11px] opacity-70">{progress.fontSize}px</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateProgress((p) => ({
                      ...p,
                      fontSize: Math.max(14, p.fontSize - 1),
                    }))
                  }
                  className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl text-xs font-medium"
                  style={{ border: `1px solid ${palette.border}` }}
                >
                  <Minus className="size-3.5" /> A
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateProgress((p) => ({
                      ...p,
                      fontSize: Math.min(26, p.fontSize + 1),
                    }))
                  }
                  className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl text-xs font-medium"
                  style={{ border: `1px solid ${palette.border}` }}
                >
                  <Plus className="size-3.5" /> A
                </button>
              </div>
            </div>

            {/* Reading width */}
            <div className="space-y-1.5">
              <span className="text-xs opacity-70">
                {isEn ? 'Line width' : 'Largura da coluna'}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'compact', label: isEn ? 'Narrow' : 'Estreita' },
                    { id: 'comfortable', label: isEn ? 'Medium' : 'Confortável' },
                    { id: 'wide', label: isEn ? 'Wide' : 'Ampla' },
                  ] as Array<{ id: ReaderMeasureId; label: string }>
                ).map((m) => {
                  const active = progress.measure === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateProgress((p) => ({ ...p, measure: m.id }))}
                      className="cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors"
                      style={{
                        border: active
                          ? `1.5px solid ${palette.accent}`
                          : `1px solid ${palette.border}`,
                        backgroundColor: active ? palette.surface : 'transparent',
                      }}
                    >
                      {m.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Reading mode */}
            <div className="space-y-1.5">
              <span className="text-xs opacity-70">
                {isEn ? 'Reading mode' : 'Modo de leitura'}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'chapter', label: isEn ? 'Chapter' : 'Capítulo' },
                    { id: 'continuous', label: isEn ? 'Continuous' : 'Corrida' },
                    { id: 'paged', label: isEn ? 'Paged' : 'Página' },
                  ] as Array<{ id: ReaderReadingMode; label: string }>
                ).map((modeOption) => {
                  const active = readingMode === modeOption.id
                  return (
                    <button
                      key={modeOption.id}
                      type="button"
                      onClick={() =>
                        updateProgress((p) => ({ ...p, readingMode: modeOption.id }))
                      }
                      className="cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors"
                      style={{
                        border: active
                          ? `1.5px solid ${palette.accent}`
                          : `1px solid ${palette.border}`,
                        backgroundColor: active ? palette.surface : 'transparent',
                      }}
                    >
                      {modeOption.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Slide-over Table of Contents & Bookmarks Drawer */}
      {tocOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setTocOpen(false)}
          />
          <aside
            className="fixed inset-y-0 left-0 z-40 flex w-full max-w-sm flex-col shadow-2xl"
            style={{
              backgroundColor: palette.isDark ? '#181715' : '#fdfbf7',
              color: palette.fg,
              borderRight: `1px solid ${palette.border}`,
            }}
          >
            <div
              className="flex items-start justify-between gap-3 px-5 py-4"
              style={{ borderBottom: `1px solid ${palette.border}` }}
            >
              <div className="min-w-0">
                <p className="truncate font-serif text-base font-semibold">{displayBookTitle}</p>
                <p className="mt-0.5 text-xs" style={{ color: palette.muted }}>
                  {meta.author} · {bookProgressPct}% {isEn ? 'read' : 'lido'}
                </p>
                <div
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: palette.surface }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${bookProgressPct}%`,
                      backgroundColor: palette.accent,
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="cursor-pointer rounded-full p-1.5 opacity-60 hover:opacity-100"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Drawer tabs */}
            <div
              className="grid grid-cols-2 px-5 pt-3 pb-2 text-xs font-medium"
              style={{ borderBottom: `1px solid ${palette.border}` }}
            >
              <button
                type="button"
                onClick={() => setTocTab('chapters')}
                className="cursor-pointer pb-2 text-center transition-opacity"
                style={{
                  borderBottom:
                    tocTab === 'chapters' ? `2px solid ${palette.accent}` : '2px solid transparent',
                  opacity: tocTab === 'chapters' ? 1 : 0.55,
                }}
              >
                {isEn ? 'Contents' : 'Sumário'} ({readableChapters.length})
              </button>
              <button
                type="button"
                onClick={() => setTocTab('bookmarks')}
                className="cursor-pointer pb-2 text-center transition-opacity"
                style={{
                  borderBottom:
                    tocTab === 'bookmarks'
                      ? `2px solid ${palette.accent}`
                      : '2px solid transparent',
                  opacity: tocTab === 'bookmarks' ? 1 : 0.55,
                }}
              >
                {isEn ? 'Bookmarks' : 'Marcadores'} ({progress.bookmarks.length})
              </button>
            </div>

            <ScrollArea className="min-h-0 flex-1">
              <div className="px-4 py-4">
              {tocTab === 'chapters' ? (
                <div className="space-y-5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCoverLanding(true)
                      setTocOpen(false)
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: showCoverLanding ? palette.surface : 'transparent',
                    }}
                  >
                    <BookOpen className="size-3.5 opacity-70" />
                    <span>{isEn ? 'Cover & Overview' : 'Capa & Apresentação'}</span>
                  </button>

                  {groupedToc.map((group, groupIdx) => (
                    <div
                      key={group.id}
                      className="space-y-1"
                      style={
                        groupIdx > 0 && !group.label
                          ? { borderTop: `1px solid ${palette.border}`, paddingTop: '0.85rem' }
                          : undefined
                      }
                    >
                      {group.label && (
                        <p
                          className="px-3 pb-1 text-[10px] font-semibold tracking-[0.18em] uppercase"
                          style={{ color: palette.muted }}
                        >
                          {group.label}
                        </p>
                      )}
                      {group.chapters.map((ch) => {
                        const isActive = !showCoverLanding && ch.id === activeChapterId
                        const isDone = progress.completedChapters.includes(ch.id)
                        const mins = estimateReadingMinutes(manifest.chapterWordCounts[ch.id] || 0)
                        const toggleLabel = isDone
                          ? isEn
                            ? 'Mark as unread'
                            : 'Marcar como não lida'
                          : isEn
                            ? 'Mark as read'
                            : 'Marcar como lida'
                        return (
                          <div
                            key={ch.id}
                            className="flex w-full items-center gap-1 rounded-xl pr-2 transition-colors"
                            style={{
                              backgroundColor: isActive ? palette.surface : 'transparent',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleChapterCompleted(ch.id)}
                              title={toggleLabel}
                              aria-label={`${toggleLabel}: ${ch.title}`}
                              className="flex shrink-0 cursor-pointer items-center justify-center rounded-lg p-2 transition-opacity hover:opacity-80"
                            >
                              {isDone ? (
                                <CheckCircle2 className="size-3.5 text-emerald-600" />
                              ) : (
                                <Circle
                                  className="size-3.5"
                                  style={{
                                    color: isActive ? palette.accent : palette.muted,
                                    opacity: isActive ? 0.85 : 0.4,
                                  }}
                                />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => navigateToChapter(ch.id)}
                              className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 py-2.5 text-left"
                              style={{
                                fontWeight: isActive ? 600 : 400,
                              }}
                            >
                              <span
                                className={cn(
                                  'truncate font-serif text-sm',
                                  isDone && !isActive && 'opacity-75',
                                )}
                              >
                                {ch.title}
                              </span>
                              {mins > 0 && (
                                <span
                                  className="shrink-0 font-mono text-[10px]"
                                  style={{ color: palette.muted }}
                                >
                                  {mins}m
                                </span>
                              )}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  ))}
                </div>
              ) : progress.bookmarks.length === 0 ? (
                <div className="py-12 text-center text-xs" style={{ color: palette.muted }}>
                  <Bookmark className="mx-auto mb-2 size-6 opacity-35" />
                  <p>
                    {isEn
                      ? 'No bookmarks yet. Tap the bookmark icon in the top bar while reading.'
                      : 'Nenhum marcador salvo ainda. Toque no ícone de marcador no topo durante a leitura.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {progress.bookmarks.map((bm) => (
                    <div
                      key={bm.chapterId}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => navigateToChapter(bm.chapterId)}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <p className="truncate font-serif text-sm font-medium">
                          {bm.chapterTitle}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateProgress((prev) => ({
                            ...prev,
                            bookmarks: prev.bookmarks.filter((b) => b.chapterId !== bm.chapterId),
                          }))
                        }
                        className="cursor-pointer p-1 opacity-55 hover:opacity-100"
                        title={isEn ? 'Remove bookmark' : 'Remover marcador'}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </ScrollArea>
          </aside>
        </>
      )}

      {/* Main Reading Stage */}
      {!showCoverLanding && readingMode === 'paged' && activeChapter ? (
        <main className="min-h-0 flex-1">
          <PagedReaderView
            meta={meta}
            chapter={activeChapter}
            content={activeDisplayPayload?.content || ''}
            loading={isActiveChapterLoading}
            isRead={isActiveChapterRead}
            completedPages={progress.completedPages || []}
            onToggleRead={() => toggleChapterCompleted(activeChapter.id)}
            onMarkPageRead={markPageCompleted}
            onTogglePageRead={togglePageCompleted}
            hasPrevChapter={Boolean(prevChapter)}
            hasNextChapter={Boolean(nextChapter)}
            onPrevChapter={() => prevChapter && navigateToChapter(prevChapter.id, false)}
            onNextChapter={() => nextChapter && navigateToChapter(nextChapter.id, true)}
            onSelectChapter={(id) => navigateToChapter(id)}
            startPage={bookPagination.startPages[activeChapter.id] || 1}
            chapterStartPages={bookPagination.startPages}
            bookTotalPages={bookPagination.totalPages}
            initialRatio={progress.scrollRatio}
            onProgressRatioChange={setScrollRatio}
            dataSource={dataSource}
            palette={palette}
            isEn={isEn}
          />
        </main>
      ) : (
      <ScrollArea
        ref={(el) => {
          scrollRef.current =
            el?.querySelector<HTMLDivElement>('[data-slot="scroll-area-viewport"]') ?? null
        }}
        onScrollCapture={handleScroll}
        className="min-h-0 flex-1"
      >
        <main className="min-h-full">
        {showCoverLanding ? (
          /* Luxury Cover Landing Stage */
          <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center px-6 py-12 sm:py-16">
            <div className="grid w-full items-center gap-10 md:grid-cols-[minmax(0,260px)_1fr]">
              {/* Book Cover Frame */}
              <div className="mx-auto w-full max-w-[260px]">
                {manifest.coverImageUrl ? (
                  <div
                    className="overflow-hidden rounded-xl shadow-2xl"
                    style={{ border: `1px solid ${palette.border}` }}
                  >
                    <EditorialImage
                      src={manifest.coverImageUrl}
                      alt={displayBookTitle}
                      isDark={palette.isDark}
                      imageStyle={
                        effectiveImageStyle.applyToCover
                          ? effectiveImageStyle
                          : { ...effectiveImageStyle, mode: 'none', border: 'none' }
                      }
                      disableFrame
                      className="aspect-[148/210] w-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="flex aspect-[148/210] flex-col items-center justify-center rounded-xl p-8 text-center font-serif shadow-xl"
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <p
                      className="text-[10px] tracking-[0.25em] uppercase"
                      style={{ color: palette.muted }}
                    >
                      {meta.author}
                    </p>
                    <h2 className="mt-4 text-2xl font-semibold text-balance">{displayBookTitle}</h2>
                  </div>
                )}
              </div>

              {/* Book Details & Resume CTA */}
              <div className="space-y-5 text-center md:text-left">
                {meta.author && (
                  <p
                    className="text-xs font-medium tracking-[0.24em] uppercase"
                    style={{ color: palette.muted }}
                  >
                    {meta.author}
                  </p>
                )}

                <div className="space-y-2">
                  <h1 className="font-serif text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
                    {displayBookTitle}
                  </h1>
                  {displayBookSubtitle && (
                    <p
                      className="font-serif text-lg italic sm:text-xl"
                      style={{ color: palette.muted }}
                    >
                      {displayBookSubtitle}
                    </p>
                  )}
                </div>

                {displayBookDescription && (
                  <p
                    className="mx-auto max-w-xl text-sm leading-relaxed md:mx-0 sm:text-base"
                    style={{ color: palette.muted }}
                  >
                    {displayBookDescription}
                  </p>
                )}

                <div
                  className="flex flex-wrap items-center justify-center gap-3 text-xs md:justify-start"
                  style={{ color: palette.muted }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="size-3.5" />
                    {readableChapters.length} {isEn ? 'chapters' : 'capítulos'}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5" />~{totalReadingMin}{' '}
                    {isEn ? 'min read' : 'min de leitura'}
                  </span>
                  {bookProgressPct > 0 && (
                    <>
                      <span>·</span>
                      <span className="font-medium" style={{ color: palette.accent }}>
                        {bookProgressPct}% {isEn ? 'completed' : 'concluído'}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2 md:justify-start">
                  {hasSavedProgress && savedResumeChapter ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          pendingRestoreRatioRef.current = progress.scrollRatio
                          setActiveChapterId(savedResumeChapter.id)
                          setShowCoverLanding(false)
                        }}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-sm font-medium text-white shadow-md transition-transform hover:-translate-y-0.5"
                        style={{ backgroundColor: palette.accent }}
                      >
                        <span>
                          {isEn ? 'Continue reading' : 'Continuar leitura'} ·{' '}
                          {savedResumeChapter.title}
                        </span>
                        <ArrowRight className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          readableChapters[0] && navigateToChapter(readableChapters[0].id)
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-3 text-xs font-medium transition-opacity hover:opacity-80"
                        style={{ border: `1px solid ${palette.border}` }}
                      >
                        <RotateCcw className="size-3.5" />
                        {isEn ? 'Start from beginning' : 'Começar do início'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        readableChapters[0] && navigateToChapter(readableChapters[0].id)
                      }
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full px-7 py-3 text-sm font-medium text-white shadow-md transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: palette.accent }}
                    >
                      <span>{isEn ? 'Start reading' : 'Começar a leitura'}</span>
                      <ArrowRight className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : readingMode === 'continuous' ? (
          /* Continuous Full-Book Reading Canvas */
          <div className={cn('mx-auto px-5 py-10 sm:px-8 sm:py-16', MEASURE_CLASS[progress.measure])}>
            {loadingContinuous &&
            readableChapters.every((ch) => !chapterCache[`${activeLang}:${ch.id}`]) ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="size-5 animate-spin opacity-50" />
              </div>
            ) : (
              <div className="space-y-20">
                {readableChapters.map((ch, idx) => {
                  const payload = chapterCache[`${activeLang}:${ch.id}`]
                  const chPart =
                    populatedBodyPartCount > 1 && (!ch.kind || ch.kind === 'chapter')
                      ? meta.parts.find((p) => p.id === ch.partId)
                      : undefined
                  const chMin = estimateReadingMinutes(
                    payload?.wordCount || manifest.chapterWordCounts[ch.id] || 0,
                  )
                  const isChRead = progress.completedChapters.includes(ch.id)
                  const chTitle = payload?.title || ch.title
                  const chAlignment = resolveChapterPageAlignment(ch)
                  return (
                    <section
                      key={ch.id}
                      data-chapter-id={ch.id}
                      ref={(el) => {
                        continuousSectionRefs.current[ch.id] = el
                      }}
                      className="scroll-mt-16"
                      style={
                        idx > 0
                          ? { borderTop: `1px solid ${palette.border}`, paddingTop: '4rem' }
                          : undefined
                      }
                    >
                      <header className="mb-10 space-y-3 text-center sm:mb-12">
                        {chPart && (
                          <p
                            className="text-[11px] font-medium tracking-[0.24em] uppercase"
                            style={{ color: palette.muted }}
                          >
                            {chPart.title}
                          </p>
                        )}
                        <h1 className="font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                          {chTitle}
                        </h1>
                        <div
                          className="flex flex-wrap items-center justify-center gap-2.5 text-xs"
                          style={{ color: palette.muted }}
                        >
                          {chMin > 0 && (
                            <span>
                              ~{chMin} {isEn ? 'min read' : 'min de leitura'}
                            </span>
                          )}
                          {chMin > 0 && <span aria-hidden="true">·</span>}
                          <button
                            type="button"
                            onClick={() => toggleChapterCompleted(ch.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80"
                            style={{
                              backgroundColor: isChRead
                                ? 'rgba(16, 185, 129, 0.12)'
                                : palette.surface,
                              color: isChRead ? '#059669' : palette.muted,
                              border: `1px solid ${
                                isChRead ? 'rgba(16, 185, 129, 0.3)' : palette.border
                              }`,
                            }}
                          >
                            {isChRead ? (
                              <CheckCircle2 className="size-3" />
                            ) : (
                              <Circle className="size-3" />
                            )}
                            <span>
                              {isChRead
                                ? isEn
                                  ? 'Read'
                                  : 'Lida'
                                : isEn
                                  ? 'Mark as read'
                                  : 'Marcar como lida'}
                            </span>
                          </button>
                        </div>
                        <div
                          className="mx-auto mt-5 h-px w-16"
                          style={{ backgroundColor: palette.border }}
                        />
                      </header>

                      {payload ? (
                        <ChapterProse
                          content={payload.content}
                          chapterTitle={chTitle}
                          dataSource={dataSource}
                          alignClass={typography.alignClass}
                          proseStyle={typography.proseStyle}
                          fontFamily={activeFontCss}
                          fontSize={progress.fontSize}
                          firstLineIndent={meta.layoutConfig?.firstLineIndent ?? 24}
                          imageStyle={effectiveImageStyle}
                          showCaptions={showCaptions}
                          palette={palette}
                          overrideTextAlign={chAlignment.textAlign}
                        />
                      ) : (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="size-4 animate-spin opacity-40" />
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            )}

            <footer
              className="mt-16 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
              style={{
                backgroundColor: palette.surface,
                border: `1px solid ${palette.border}`,
              }}
            >
              <span className="font-medium">
                {completedCount}/{readableChapters.length}{' '}
                <span style={{ color: palette.muted }}>
                  {isEn ? 'chapters' : 'capítulos'} · {bookProgressPct}%
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: palette.bg,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <ArrowUp className="size-3.5" />
                  <span>{isEn ? 'Top' : 'Topo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCoverLanding(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: palette.bg,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <BookOpen className="size-3.5" />
                  <span>{isEn ? 'Cover' : 'Voltar à capa'}</span>
                </button>
              </div>
            </footer>
          </div>
        ) : (
          /* Editorial Chapter Reading Canvas */
          <div
            className={cn(
              'mx-auto flex min-h-full flex-col px-5 py-10 sm:px-8 sm:py-16',
              MEASURE_CLASS[progress.measure],
            )}
          >
            <div className={cn('flex flex-1 flex-col', activeAlignment.verticalClass)}>
            {/* Chapter Header */}
            {activeChapter && (
              <header className="mb-10 space-y-3 text-center sm:mb-12">
                {activePart && (
                  <p
                    className="text-[11px] font-medium tracking-[0.24em] uppercase"
                    style={{ color: palette.muted }}
                  >
                    {activePart.title}
                  </p>
                )}
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                  {chapterPayload?.title || activeChapter.title}
                </h1>
                <div
                  className="flex flex-wrap items-center justify-center gap-2.5 text-xs"
                  style={{ color: palette.muted }}
                >
                  {chapterReadingMin > 0 && (
                    <span>
                      ~{chapterReadingMin} {isEn ? 'min read' : 'min de leitura'}
                    </span>
                  )}
                  {chapterReadingMin > 0 && <span aria-hidden="true">·</span>}
                  <button
                    type="button"
                    onClick={() => toggleChapterCompleted(activeChapter.id)}
                    title={
                      isActiveChapterRead
                        ? isEn
                          ? 'Click to mark as unread'
                          : 'Clique para marcar como não lida'
                        : isEn
                          ? 'Click to mark as read'
                          : 'Clique para marcar como lida'
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: isActiveChapterRead
                        ? 'rgba(16, 185, 129, 0.12)'
                        : palette.surface,
                      color: isActiveChapterRead ? '#059669' : palette.muted,
                      border: `1px solid ${
                        isActiveChapterRead ? 'rgba(16, 185, 129, 0.3)' : palette.border
                      }`,
                    }}
                  >
                    {isActiveChapterRead ? (
                      <CheckCircle2 className="size-3" />
                    ) : (
                      <Circle className="size-3" />
                    )}
                    <span>
                      {isActiveChapterRead
                        ? isEn
                          ? 'Read'
                          : 'Lida'
                        : isEn
                          ? 'Mark as read'
                          : 'Marcar como lida'}
                    </span>
                  </button>
                </div>
                <div
                  className="mx-auto mt-5 h-px w-16"
                  style={{ backgroundColor: palette.border }}
                />
              </header>
            )}

            {/* Chapter Prose */}
            {isActiveChapterLoading ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="size-5 animate-spin opacity-50" />
              </div>
            ) : (
              <ChapterProse
                content={activeDisplayPayload?.content || ''}
                chapterTitle={activeDisplayPayload?.title || activeChapter?.title || ''}
                dataSource={dataSource}
                alignClass={typography.alignClass}
                proseStyle={typography.proseStyle}
                fontFamily={activeFontCss}
                fontSize={progress.fontSize}
                firstLineIndent={meta.layoutConfig?.firstLineIndent ?? 24}
                imageStyle={effectiveImageStyle}
                showCaptions={showCaptions}
                palette={palette}
                overrideTextAlign={activeAlignment.textAlign}
              />
            )}
            </div>

            {/* Bottom Editorial Chapter Transition */}
            <footer
              className="mt-16 space-y-6 pt-8 pb-6"
              style={{ borderTop: `1px solid ${palette.border}` }}
            >
              <div className="grid gap-3.5 sm:grid-cols-2">
                {prevChapter ? (
                  <button
                    type="button"
                    onClick={() => navigateToChapter(prevChapter.id)}
                    className="group flex cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full transition-transform group-hover:-translate-x-0.5"
                      style={{ border: `1px solid ${palette.border}` }}
                    >
                      <ChevronLeft className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <span
                        className="block text-[10px] font-semibold tracking-[0.16em] uppercase"
                        style={{ color: palette.muted }}
                      >
                        {isEn ? 'Previous chapter' : 'Capítulo anterior'}
                      </span>
                      <span className="mt-0.5 block truncate font-serif text-[15px] font-medium">
                        {prevChapter.title}
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {nextChapter ? (
                  <button
                    type="button"
                    onClick={() => navigateToChapter(nextChapter.id, true)}
                    className="group flex cursor-pointer items-center justify-between gap-3.5 rounded-2xl px-4 py-4 text-right transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:justify-end"
                    style={{
                      backgroundColor: palette.isDark
                        ? 'rgba(217, 155, 82, 0.12)'
                        : 'rgba(124, 45, 18, 0.06)',
                      border: `1px solid ${
                        palette.isDark
                          ? 'rgba(217, 155, 82, 0.35)'
                          : 'rgba(124, 45, 18, 0.28)'
                      }`,
                    }}
                  >
                    <div className="min-w-0 flex-1 text-left sm:text-right">
                      <span
                        className="block text-[10px] font-semibold tracking-[0.16em] uppercase"
                        style={{ color: palette.accent }}
                      >
                        {isEn ? 'Next chapter' : 'Próximo capítulo'}
                      </span>
                      <span className="mt-0.5 block truncate font-serif text-[15px] font-semibold">
                        {nextChapter.title}
                      </span>
                    </div>
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-transform group-hover:translate-x-0.5"
                      style={{ backgroundColor: palette.accent }}
                    >
                      <ChevronRight className="size-4" />
                    </span>
                  </button>
                ) : (
                  <div
                    className="flex items-center justify-center gap-2 rounded-2xl px-4 py-4 text-xs font-medium"
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    <span>{isEn ? 'End of book' : 'Fim da obra'}</span>
                  </div>
                )}
              </div>

              {/* Clean bottom progress & quick actions bar */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="h-1.5 w-20 overflow-hidden rounded-full"
                    style={{ backgroundColor: palette.border }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${bookProgressPct}%`,
                        backgroundColor: palette.accent,
                      }}
                    />
                  </div>
                  <span className="font-medium">
                    {completedCount}/{readableChapters.length}{' '}
                    <span style={{ color: palette.muted }}>
                      {isEn ? 'chapters' : 'capítulos'} · {bookProgressPct}%
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeChapter && (
                    <button
                      type="button"
                      onClick={() => toggleChapterCompleted(activeChapter.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                      style={{
                        backgroundColor: isActiveChapterRead
                          ? 'rgba(16, 185, 129, 0.12)'
                          : palette.bg,
                        color: isActiveChapterRead ? '#059669' : undefined,
                        border: `1px solid ${
                          isActiveChapterRead ? 'rgba(16, 185, 129, 0.3)' : palette.border
                        }`,
                      }}
                    >
                      {isActiveChapterRead ? (
                        <CheckCircle2 className="size-3.5" />
                      ) : (
                        <Circle className="size-3.5 opacity-60" />
                      )}
                      <span>
                        {isActiveChapterRead
                          ? isEn
                            ? 'Read (unmark)'
                            : 'Lida (desmarcar)'
                          : isEn
                            ? 'Mark as read'
                            : 'Marcar como lida'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: palette.bg,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <ArrowUp className="size-3.5" />
                    <span>{isEn ? 'Top' : 'Topo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCoverLanding(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: palette.bg,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <BookOpen className="size-3.5" />
                    <span>{isEn ? 'Cover' : 'Voltar à capa'}</span>
                  </button>
                </div>
              </div>
            </footer>
          </div>
        )}
        </main>
      </ScrollArea>
      )}
    </div>
  )
}
