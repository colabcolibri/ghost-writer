import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, Circle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { BookImageStyleConfig } from '@/types/book'
import { ChapterProse, type ReaderThemePalette } from './ChapterProse'
import type { ReaderDataSource } from './reader-types'

const COLUMN_GAP = 48

interface PagedReaderViewProps {
  chapterId: string
  chapterTitle: string
  partTitle?: string
  content: string
  loading: boolean
  readingMin: number
  isRead: boolean
  onToggleRead: () => void
  hasPrevChapter: boolean
  hasNextChapter: boolean
  onPrevChapter: () => void
  onNextChapter: () => void
  initialRatio?: number
  onProgressRatioChange?: (ratio: number) => void
  measureClass: string
  dataSource: ReaderDataSource
  alignClass: string
  proseStyle: React.CSSProperties
  fontFamily: string
  fontSize: number
  firstLineIndent: number
  imageStyle: BookImageStyleConfig
  showCaptions: boolean
  palette: ReaderThemePalette
  overrideTextAlign?: 'left' | 'center' | 'right'
  isEn: boolean
}

export function PagedReaderView({
  chapterId,
  chapterTitle,
  partTitle,
  content,
  loading,
  readingMin,
  isRead,
  onToggleRead,
  hasPrevChapter,
  hasNextChapter,
  onPrevChapter,
  onNextChapter,
  initialRatio = 0,
  onProgressRatioChange,
  measureClass,
  dataSource,
  alignClass,
  proseStyle,
  fontFamily,
  fontSize,
  firstLineIndent,
  imageStyle,
  showCaptions,
  palette,
  overrideTextAlign,
  isEn,
}: PagedReaderViewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  const [pageWidth, setPageWidth] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [pageIndex, setPageIndex] = useState(0)
  const appliedInitialRef = useRef<string | null>(null)

  const measurePages = useCallback(() => {
    const vp = viewportRef.current
    const cols = columnsRef.current
    if (!vp || !cols) return
    const width = vp.clientWidth
    if (width <= 0) return
    setPageWidth(width)
    const stride = width + COLUMN_GAP
    const computedPages = Math.max(1, Math.round((cols.scrollWidth + COLUMN_GAP) / stride))
    setTotalPages(computedPages)
    setPageIndex((prev) => {
      if (appliedInitialRef.current !== chapterId) {
        appliedInitialRef.current = chapterId
        if (initialRatio > 0.02 && computedPages > 1) {
          return Math.min(computedPages - 1, Math.round(initialRatio * (computedPages - 1)))
        }
        return 0
      }
      return Math.min(prev, computedPages - 1)
    })
  }, [chapterId, initialRatio])

  useLayoutEffect(() => {
    if (loading) return
    const raf = requestAnimationFrame(() => {
      measurePages()
    })
    return () => cancelAnimationFrame(raf)
  }, [loading, content, fontSize, fontFamily, measureClass, measurePages])

  useEffect(() => {
    const vp = viewportRef.current
    if (!vp || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(measurePages)
    })
    observer.observe(vp)
    return () => observer.disconnect()
  }, [measurePages])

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
    if (pageIndex < totalPages - 1) {
      setPageIndex((p) => Math.min(totalPages - 1, p + 1))
    } else if (hasNextChapter) {
      onNextChapter()
    }
  }, [pageIndex, totalPages, hasNextChapter, onNextChapter])

  // Keyboard page turning in paged mode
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

  const stride = pageWidth + COLUMN_GAP
  const canGoPrev = pageIndex > 0 || hasPrevChapter
  const canGoNext = pageIndex < totalPages - 1 || hasNextChapter

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Paged viewport */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* Subtle edge click zones on desktop */}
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

        <div className={cn('mx-auto h-full px-5 pt-6 pb-2 sm:px-8 sm:pt-8', measureClass)}>
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="size-5 animate-spin opacity-50" />
            </div>
          ) : (
            <div ref={viewportRef} className="box-border h-full w-full overflow-hidden py-1.5">
              <div
                ref={columnsRef}
                className="h-full transition-transform duration-300 ease-out [&_p]:orphans-2 [&_p]:widows-2"
                style={{
                  width: pageWidth > 0 ? `${pageWidth}px` : undefined,
                  columnWidth: pageWidth > 0 ? `${pageWidth}px` : undefined,
                  columnGap: `${COLUMN_GAP}px`,
                  columnFill: 'auto',
                  transform: `translateX(-${pageIndex * stride}px)`,
                }}
              >
                <header className="mb-8 space-y-2.5 text-center break-inside-avoid break-after-avoid">
                  {partTitle && (
                    <p
                      className="text-[11px] font-medium tracking-[0.24em] uppercase"
                      style={{ color: palette.muted }}
                    >
                      {partTitle}
                    </p>
                  )}
                  <h1 className="font-serif text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                    {chapterTitle}
                  </h1>
                  {readingMin > 0 && (
                    <p className="text-xs" style={{ color: palette.muted }}>
                      ~{readingMin} {isEn ? 'min read' : 'min de leitura'}
                    </p>
                  )}
                  <div
                    className="mx-auto mt-4 h-px w-14"
                    style={{ backgroundColor: palette.border }}
                  />
                </header>

                <ChapterProse
                  content={content}
                  chapterTitle={chapterTitle}
                  dataSource={dataSource}
                  alignClass={alignClass}
                  proseStyle={proseStyle}
                  fontFamily={fontFamily}
                  fontSize={fontSize}
                  firstLineIndent={firstLineIndent}
                  imageStyle={imageStyle}
                  showCaptions={showCaptions}
                  palette={palette}
                  overrideTextAlign={overrideTextAlign}
                  isPaged
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact paged footer bar */}
      <footer
        className="shrink-0 px-4 py-2.5"
        style={{ borderTop: `1px solid ${palette.border}` }}
      >
        <div className={cn('mx-auto flex items-center justify-between gap-3 text-xs', measureClass)}>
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
              {isEn ? 'Page' : 'Página'} {pageIndex + 1} / {totalPages}
            </span>
            <button
              type="button"
              onClick={onToggleRead}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-80"
              style={{
                backgroundColor: isRead ? 'rgba(16, 185, 129, 0.12)' : palette.surface,
                color: isRead ? '#059669' : palette.muted,
                border: `1px solid ${isRead ? 'rgba(16, 185, 129, 0.3)' : palette.border}`,
              }}
            >
              {isRead ? <CheckCircle2 className="size-3" /> : <Circle className="size-3" />}
              <span className="hidden sm:inline">
                {isRead ? (isEn ? 'Read' : 'Lida') : isEn ? 'Mark read' : 'Marcar lida'}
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
