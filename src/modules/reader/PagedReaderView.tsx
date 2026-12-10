import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, Circle, Loader2 } from 'lucide-react'
import { splitMarkdownParagraphs } from '@/lib/markdown-utils'
import { BookPageRenderer } from '@/modules/editorial/page-templates'
import { DEFAULT_BOOK_LAYOUT, type BookChapter, type BookLayoutConfig, type BookMeta } from '@/types/book'
import type { ReaderThemePalette } from './ChapterProse'
import type { ReaderDataSource } from './reader-types'

// A5 sheet dimensions in CSS pixels at 96dpi (14.8cm x 21cm)
const A5_WIDTH_PX = 559
const A5_HEIGHT_PX = 794

interface PagedReaderViewProps {
  meta: BookMeta
  chapter: BookChapter
  content: string
  loading: boolean
  isRead: boolean
  completedPages: string[]
  onToggleRead: () => void
  onMarkPageRead: (chapterId: string, pageIndex: number) => void
  onTogglePageRead: (chapterId: string, pageIndex: number) => void
  hasPrevChapter: boolean
  hasNextChapter: boolean
  onPrevChapter: () => void
  onNextChapter: () => void
  onSelectChapter: (chapterId: string) => void
  startPage?: number
  chapterStartPages?: Record<string, number>
  bookTotalPages?: number
  initialRatio?: number
  onProgressRatioChange?: (ratio: number) => void
  dataSource: ReaderDataSource
  layoutConfigOverride?: BookLayoutConfig
  palette: ReaderThemePalette
  isEn: boolean
}

export function PagedReaderView({
  meta,
  chapter,
  content,
  loading,
  isRead,
  completedPages,
  onToggleRead,
  onMarkPageRead,
  onTogglePageRead,
  hasPrevChapter,
  hasNextChapter,
  onPrevChapter,
  onNextChapter,
  onSelectChapter,
  startPage = 1,
  chapterStartPages,
  bookTotalPages,
  initialRatio = 0,
  onProgressRatioChange,
  dataSource,
  layoutConfigOverride,
  palette,
  isEn,
}: PagedReaderViewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageIndex, setPageIndex] = useState(0)
  const [trackedChapterId, setTrackedChapterId] = useState(chapter.id)
  const appliedInitialRef = useRef<string | null>(null)

  const paragraphs = useMemo(() => splitMarkdownParagraphs(content), [content])

  // Synchronously reset pageIndex when chapter changes to prevent flicker
  if (trackedChapterId !== chapter.id) {
    setTrackedChapterId(chapter.id)
    setPageIndex(0)
    appliedInitialRef.current = null
  }

  const handlePageCountChange = useCallback(
    (count: number) => {
      const safeCount = Math.max(1, count)
      setTotalPages(safeCount)
      setPageIndex((prev) => {
        if (appliedInitialRef.current !== chapter.id) {
          appliedInitialRef.current = chapter.id
          if (initialRatio > 0.02 && safeCount > 1) {
            return Math.min(safeCount - 1, Math.round(initialRatio * (safeCount - 1)))
          }
          return 0
        }
        return Math.min(prev, safeCount - 1)
      })
    },
    [chapter.id, initialRatio],
  )

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp) return
    const updateScale = () => {
      const availW = vp.clientWidth
      const availH = vp.clientHeight
      if (availW <= 0 || availH <= 0) return
      const nextScale = Math.max(
        0.4,
        Math.min(1.12, (availW - 32) / A5_WIDTH_PX, (availH - 24) / A5_HEIGHT_PX),
      )
      setScale(nextScale)
    }
    updateScale()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateScale)
    observer.observe(vp)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!onProgressRatioChange) return
    const ratio = totalPages > 1 ? pageIndex / (totalPages - 1) : 1
    onProgressRatioChange(ratio)
  }, [pageIndex, totalPages, onProgressRatioChange])

  const goPrevPage = useCallback(() => {
    if (pageIndex > 0) {
      setPageIndex((p) => Math.max(0, p - 1))
    } else if (hasPrevChapter) {
      onPrevChapter()
    }
  }, [pageIndex, hasPrevChapter, onPrevChapter])

  const goNextPage = useCallback(() => {
    onMarkPageRead(chapter.id, pageIndex)
    if (pageIndex < totalPages - 1) {
      setPageIndex((p) => Math.min(totalPages - 1, p + 1))
    } else if (hasNextChapter) {
      onNextChapter()
    } else {
      // Last page of the last chapter: mark chapter as read too
      if (!isRead) onToggleRead()
    }
  }, [
    chapter.id,
    pageIndex,
    totalPages,
    hasNextChapter,
    isRead,
    onMarkPageRead,
    onNextChapter,
    onToggleRead,
  ])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault()
        goNextPage()
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        goPrevPage()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNextPage, goPrevPage])

  const isCurrentPageRead =
    isRead || completedPages.includes(`${chapter.id}:${pageIndex}`)
  const canGoPrev = pageIndex > 0 || hasPrevChapter
  const canGoNext = pageIndex < totalPages - 1 || hasNextChapter

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Print-accurate scaled A5 sheet viewport */}
      <div
        ref={viewportRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3"
      >
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={goPrevPage}
          aria-label={isEn ? 'Previous page' : 'Página anterior'}
          className="group absolute inset-y-0 left-0 z-10 hidden w-12 cursor-pointer items-center justify-center opacity-0 transition-opacity hover:opacity-100 disabled:pointer-events-none md:flex lg:w-20"
        >
          <span
            className="flex size-9 items-center justify-center rounded-full shadow-sm"
            style={{
              backgroundColor: palette.surface,
              border: `1px solid ${palette.border}`,
              color: palette.fg,
            }}
          >
            <ChevronLeft className="size-4" />
          </span>
        </button>

        <button
          type="button"
          disabled={!canGoNext}
          onClick={goNextPage}
          aria-label={isEn ? 'Next page' : 'Próxima página'}
          className="group absolute inset-y-0 right-0 z-10 hidden w-12 cursor-pointer items-center justify-center opacity-0 transition-opacity hover:opacity-100 disabled:pointer-events-none md:flex lg:w-20"
        >
          <span
            className="flex size-9 items-center justify-center rounded-full shadow-sm"
            style={{
              backgroundColor: palette.surface,
              border: `1px solid ${palette.border}`,
              color: palette.fg,
            }}
          >
            <ChevronRight className="size-4" />
          </span>
        </button>

        {loading ? (
          <div className="flex items-center justify-center">
            <Loader2 className="size-5 animate-spin opacity-50" />
          </div>
        ) : (
          <div
            className="relative shrink-0 shadow-xl"
            style={{
              width: Math.round(A5_WIDTH_PX * scale),
              height: Math.round(A5_HEIGHT_PX * scale),
            }}
          >
            <div
              style={{
                width: A5_WIDTH_PX,
                height: A5_HEIGHT_PX,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }}
            >
              <BookPageRenderer
                templateId={meta.pageTemplate}
                bookId={meta.id}
                bookTitle={meta.title}
                bookSubtitle={meta.subtitle || ''}
                bookAuthor={meta.author || ''}
                bookLanguage={meta.language}
                parts={meta.parts}
                allChapters={meta.chapters}
                chapter={chapter}
                paragraphs={paragraphs}
                layoutMode="paginated"
                layoutConfig={layoutConfigOverride || meta.layoutConfig || DEFAULT_BOOK_LAYOUT}
                coverConfig={meta.coverConfig}
                catalogData={meta.catalogData}
                startPage={startPage}
                chapterStartPages={chapterStartPages}
                onSelectChapter={onSelectChapter}
                resolveAssetUrl={(raw) => dataSource.resolveAssetUrl(raw)}
                activePageIndex={pageIndex}
                onPageCountChange={handlePageCountChange}
              />
            </div>
          </div>
        )}
      </div>

      {/* Compact paged footer bar */}
      <footer
        className="shrink-0 px-4 py-2.5"
        style={{ borderTop: `1px solid ${palette.border}` }}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 text-xs">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={goPrevPage}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 font-medium transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-30"
            style={{
              backgroundColor: palette.surface,
              border: `1px solid ${palette.border}`,
            }}
          >
            <ChevronLeft className="size-3.5" />
            <span>{isEn ? 'Prev' : 'Anterior'}</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px]" style={{ color: palette.muted }}>
              {bookTotalPages && bookTotalPages > 0 && startPage > 0
                ? `${isEn ? 'Page' : 'Página'} ${startPage + pageIndex} / ${bookTotalPages}`
                : `${isEn ? 'Page' : 'Página'} ${pageIndex + 1} / ${totalPages}`}
            </span>
            <button
              type="button"
              onClick={() => onTogglePageRead(chapter.id, pageIndex)}
              title={
                isCurrentPageRead
                  ? isEn
                    ? 'Click to mark page as unread'
                    : 'Clique para marcar página como não lida'
                  : isEn
                    ? 'Click to mark page as read'
                    : 'Clique para marcar página como lida'
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-80"
              style={{
                backgroundColor: isCurrentPageRead ? 'rgba(16, 185, 129, 0.12)' : palette.surface,
                color: isCurrentPageRead ? '#059669' : palette.muted,
                border: `1px solid ${
                  isCurrentPageRead ? 'rgba(16, 185, 129, 0.3)' : palette.border
                }`,
              }}
            >
              {isCurrentPageRead ? <CheckCircle2 className="size-3" /> : <Circle className="size-3" />}
              <span className="hidden sm:inline">
                {isCurrentPageRead
                  ? isEn
                    ? 'Read'
                    : 'Lida'
                  : isEn
                    ? 'Mark read'
                    : 'Marcar lida'}
              </span>
            </button>
          </div>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={goNextPage}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 font-medium transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-30"
            style={{
              backgroundColor: palette.surface,
              border: `1px solid ${palette.border}`,
            }}
          >
            <span>
              {pageIndex < totalPages - 1
                ? isEn
                  ? 'Next'
                  : 'Próxima'
                : isEn
                  ? 'Next ch.'
                  : 'Próx. cap.'}
            </span>
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </footer>
    </div>
  )
}
