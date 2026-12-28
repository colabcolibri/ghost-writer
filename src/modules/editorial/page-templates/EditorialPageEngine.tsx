import { manuscriptStyle } from '@/lib/manuscript-style'
import { FootnoteContext, Footnotes, paginateWithFootnotes } from '@ghost/ui/base'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  groupEditorialBlocks,
  splitMarkdownParagraphs,
  renderInlineMarkdown,
  resolveBookAssetUrl,
  resolveImageSizePresentation,
  stripMarkdownFormatting,
  TEXT_ALIGN_CLASS,
  type EditorialBlock,
} from '@/lib/markdown-utils'
import {
  buildEditorialTocGroups,
  flattenEditorialTocEntries,
  paginateMeasuredTocEntries,
  resolveChapterPageAlignment,
  resolveDropCap,
  type FlatTocEntry,
} from '@/lib/editorial-sections'
import { getEditorialStrings } from '@/lib/editorial-strings'
import { getElementOuterHeight, prepareFootnotes, type DocumentFootnote } from '@ghost/docs'
import {
  resolveEditorialRules,
  resolveParagraphTypography,
} from '@/lib/book-layout'
import { resolveBookImageStyle } from '@/lib/image-filter-engine'
import { cn } from '@ghost/ui/base'
import { CoverPageRenderer } from '@/modules/editorial/CoverPageRenderer'
import { CatalogPageRenderer } from '@/modules/editorial/CatalogPageRenderer'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import { EditorialTable } from '@/modules/editorial/EditorialTable'
import { shouldOmitPageChrome, type BookChapter, type BookLayoutConfig } from '@/types/book'
import type { PageTemplateProps, PageTemplateSpec } from './types'

const DROP_CAP_CLASS =
  'first-letter:float-left first-letter:mr-2 first-letter:mt-0.5 first-letter:font-serif first-letter:type-dropcap first-letter:leading-[0.82] first-letter:font-semibold'

function shouldSuppressParagraphIndent(
  prevBlockType: EditorialBlock['type'] | null,
  isFirstBlockOfChapter: boolean,
  noIndentAfterHeading: boolean,
): boolean {
  if (!noIndentAfterHeading) return false
  if (isFirstBlockOfChapter) return true
  return prevBlockType !== null && prevBlockType !== 'paragraph'
}

export function openingDropCapIndex(blocks: EditorialBlock[], chapter: BookChapter, bookEnabled: boolean) {
  if (!resolveDropCap(chapter, bookEnabled)) return -1
  // Never move the initial into a later paragraph when the opening is unsuitable.
  const index = blocks.findIndex(block => block.type === 'paragraph')
  const block = blocks[index]
  if (block?.type !== 'paragraph' || block.continued) return -1
  const plain = stripMarkdownFormatting(block.text)
  if (!/^\p{L}/u.test(plain)) return -1
  if (chapter.dropCap === true) return index
  return plain.length >= 24 && block.align !== 'center' && block.align !== 'right' ? index : -1
}

function renderSingleBlock(
  block: EditorialBlock,
  idx: number,
  bookId: string,
  layoutConfig: BookLayoutConfig,
  spec: PageTemplateSpec,
  bookLanguage?: string,
  options?: {
    suppressIndent?: boolean
    applyDropCap?: boolean
    overrideTextAlign?: 'left' | 'center' | 'right'
    resolveAssetUrl?: (rawSrc: string) => string
  },
) {
  const imageStyle = resolveBookImageStyle(layoutConfig)
  const typography = resolveParagraphTypography(layoutConfig)
  const overrideAlignClass = options?.overrideTextAlign
    ? TEXT_ALIGN_CLASS[options.overrideTextAlign]
    : undefined
  const showCaptions = imageStyle.showCaptions !== false
  const { styles } = spec
  const resolveAsset = (rawSrc: string) =>
    options?.resolveAssetUrl ? options.resolveAssetUrl(rawSrc) : resolveBookAssetUrl(bookId, rawSrc)

  if (block.type === 'image-beside') {
    const { image, paragraphs } = block
    const src = resolveAsset(image.rawSrc)
    const isRight = image.mode === 'right'
    const sizePres = resolveImageSizePresentation(image, 'editorial')
    return (
      <div key={idx} data-full-page="0" className="my-3 flow-root">
        <figure
          style={sizePres.style}
          className={cn(
            'mb-2 max-w-full text-center',
            isRight ? 'float-right ml-4' : 'float-left mr-4',
            sizePres.className,
          )}
        >
          <EditorialImage
            src={src}
            alt={image.caption}
            imageStyle={imageStyle}
            frameClassName="w-full"
            className="mx-auto w-full object-contain"
          />
          {showCaptions && image.caption && (
            <figcaption className="text-muted-foreground mt-1.5 type-running italic">
              {image.caption}
            </figcaption>
          )}
        </figure>
        {paragraphs.map((pText, pIdx) => (
          <p
            key={pIdx}
            className="text-left"
            style={{
              textIndent: `${layoutConfig.firstLineIndent}px`,
              marginTop: pIdx === 0 ? 0 : `${layoutConfig.paragraphGap}px`,
            }}
          >
            {renderInlineMarkdown(pText)}
          </p>
        ))}
      </div>
    )
  }

  if (block.type === 'image') {
    const { image } = block
    const src = resolveAsset(image.rawSrc)
    const isFull = image.mode === 'full-page'
    const isOpening = image.mode === 'opening'
    const sizePres = resolveImageSizePresentation(image, 'editorial')
    return (
      <figure
        key={idx}
        data-full-page={isFull ? '1' : '0'}
        className={cn(
          'flex flex-col items-center justify-center text-center',
          isFull ? 'h-full py-2' : isOpening ? 'my-4' : 'my-3',
        )}
      >
        <EditorialImage
          src={src}
          alt={image.caption}
          imageStyle={imageStyle}
          disableFrame={isFull}
          style={!isFull ? sizePres.style : undefined}
          className={cn(
            'mx-auto object-contain',
            isFull ? 'max-h-[15.5cm] w-full' : sizePres.className,
          )}
        />
        {showCaptions && image.caption && (
          <figcaption className="text-muted-foreground mt-2 text-xs italic">
            {image.caption}
          </figcaption>
        )}
      </figure>
    )
  }

  if (block.type === 'divider') {
    return (
      <div key={idx} className="w-full">
        {styles.renderDivider()}
      </div>
    )
  }

  if (block.type === 'heading' && block.level === 1) {
    return (
      <div
        key={idx}
        className={cn(
          'w-full',
          options?.overrideTextAlign === 'center' && 'flex flex-col items-center',
          options?.overrideTextAlign === 'right' && 'flex flex-col items-end',
        )}
      >
        <h1
          className={cn(
            styles.h1,
            block.align
              ? TEXT_ALIGN_CLASS[block.align]
              : (overrideAlignClass ?? styles.h1DefaultAlign),
          )}
        >
          {renderInlineMarkdown(block.text)}
        </h1>
        {styles.renderH1Ornament?.()}
      </div>
    )
  }
  if (block.type === 'heading' && block.level === 2) {
    return (
      <h2
        key={idx}
        className={cn(
          styles.h2,
          block.align
            ? TEXT_ALIGN_CLASS[block.align]
            : (overrideAlignClass ?? styles.h2DefaultAlign),
        )}
      >
        {renderInlineMarkdown(block.text)}
      </h2>
    )
  }
  if (block.type === 'heading' && block.level === 3) {
    return (
      <h3
        key={idx}
        className={cn(
          styles.h3,
          block.align
            ? TEXT_ALIGN_CLASS[block.align]
            : (overrideAlignClass ?? styles.h3DefaultAlign),
        )}
      >
        {renderInlineMarkdown(block.text)}
      </h3>
    )
  }
  if (block.type === 'heading' && block.level === 4) {
    return (
      <h4
        key={idx}
        className={cn(
          styles.h4,
          block.align
            ? TEXT_ALIGN_CLASS[block.align]
            : (overrideAlignClass ?? styles.h4DefaultAlign),
        )}
      >
        {renderInlineMarkdown(block.text)}
      </h4>
    )
  }

  if (block.type === 'callout') {
    const toneClass =
      block.tone === 'tip'
        ? 'border-emerald-600/40 bg-emerald-500/10'
        : block.tone === 'warning'
          ? 'border-amber-600/45 bg-amber-500/10'
          : block.tone === 'danger'
            ? 'border-red-600/40 bg-red-500/10'
            : 'border-sky-600/40 bg-sky-500/10'
    return (
      <aside
        key={idx}
        className={cn(
          'my-3 space-y-1.5 rounded-lg border px-3.5 py-2.5 font-sans text-sm leading-relaxed',
          toneClass,
        )}
        style={{
          textIndent: 0,
          breakInside: 'avoid',
          pageBreakInside: 'avoid',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        {block.lines.map((line, lineIdx) => (
          <p key={lineIdx} className="my-0">
            {renderInlineMarkdown(line)}
          </p>
        ))}
      </aside>
    )
  }

  if (block.type === 'blockquote') {
    const alignClass = block.align
      ? TEXT_ALIGN_CLASS[block.align]
      : (overrideAlignClass ?? typography.alignClass)
    return (
      <blockquote key={idx} className={styles.blockquote}>
        {block.lines.map((line, lineIdx) => (
          <p key={lineIdx} className={alignClass}>
            {renderInlineMarkdown(line)}
          </p>
        ))}
      </blockquote>
    )
  }

  if (block.type === 'table') {
    return (
      <EditorialTable
        key={idx}
        variant="print"
        headers={block.headers}
        alignments={block.alignments}
        rows={block.rows}
        continued={block.continued}
        continuesNext={block.continuesNext}
        bookLanguage={bookLanguage}
      />
    )
  }

  if (block.type === 'list') {
    const listAlignClass = overrideAlignClass ?? typography.alignClass
    const centeredList = options?.overrideTextAlign === 'center'
    if (block.ordered) {
      return (
        <ol
          key={idx}
          start={block.start || 1}
          className={cn(
            'my-2.5 w-full list-decimal space-y-1',
            centeredList ? 'list-inside pl-0' : 'pl-6',
            listAlignClass,
          )}
        >
          {block.items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      )
    }
    return (
      <ul
        key={idx}
        className={cn(
          'my-2.5 w-full list-disc space-y-1',
          centeredList ? 'list-inside pl-0' : 'pl-5',
          listAlignClass,
        )}
      >
        {block.items.map((item, itemIdx) => (
          <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    )
  }

  const isContinued = block.type === 'paragraph' && Boolean(block.continued)
  const continuesNext = block.type === 'paragraph' && Boolean(block.continuesNext)
  const effectiveAlign = block.align ?? options?.overrideTextAlign
  const applyDropCap = Boolean(options?.applyDropCap) && !isContinued
  const indentPx =
    applyDropCap ||
    isContinued ||
    options?.suppressIndent ||
    effectiveAlign === 'center' ||
    effectiveAlign === 'right'
      ? 0
      : layoutConfig.firstLineIndent
  const shouldJustifyLastLine =
    continuesNext && !effectiveAlign && layoutConfig.textAlign !== 'left'
  return (
    <p
      key={idx}
      className={cn(
        effectiveAlign ? TEXT_ALIGN_CLASS[effectiveAlign] : typography.alignClass,
        'w-full',
        applyDropCap && (effectiveAlign === 'center' || effectiveAlign === 'right'
          ? 'first-letter:font-serif first-letter:type-dropcap first-letter:font-semibold'
          : DROP_CAP_CLASS),
      )}
      style={{
        textIndent: `${indentPx}px`,
        ...(shouldJustifyLastLine ? { textAlignLast: 'justify' as const } : {}),
      }}
    >
      {renderInlineMarkdown(block.text)}
    </p>
  )
}

export function renderProseBlocks(
  blocks: EditorialBlock[],
  bookId: string,
  layoutConfig: BookLayoutConfig,
  spec: PageTemplateSpec,
  bookLanguage?: string,
  options?: {
    dropCapIndex?: number
    isFirstPageOfChapter?: boolean
    prevPageLastBlockType?: EditorialBlock['type'] | null
    overrideTextAlign?: 'left' | 'center' | 'right'
    resolveAssetUrl?: (rawSrc: string) => string
  },
) {
  const typography = resolveParagraphTypography(layoutConfig)
  const rules = resolveEditorialRules(layoutConfig)
  const isFirstPage = options?.isFirstPageOfChapter ?? true
  const dropCapIdx = isFirstPage ? options?.dropCapIndex : undefined

  return (
    <div
      className={cn(
        'type-manuscript flex w-full flex-col font-serif',
        options?.overrideTextAlign === 'center' && 'items-center text-center',
        options?.overrideTextAlign === 'right' && 'items-end text-right',
        options?.overrideTextAlign === 'left' && 'items-start text-left',
      )}
      style={{
        ...typography.proseStyle,
        ...manuscriptStyle(layoutConfig.fontSize),
        lineHeight: layoutConfig.lineHeight,
        gap: `${layoutConfig.paragraphGap}px`,
      }}
    >
      {blocks.map((block, idx) => {
        const prevType =
          idx > 0 ? blocks[idx - 1].type : (options?.prevPageLastBlockType ?? null)
        const suppressIndent = shouldSuppressParagraphIndent(
          prevType,
          isFirstPage && idx === 0,
          rules.noIndentAfterHeading,
        )
        return renderSingleBlock(block, idx, bookId, layoutConfig, spec, bookLanguage, {
          suppressIndent,
          applyDropCap: idx === dropCapIdx,
          overrideTextAlign: options?.overrideTextAlign,
          resolveAssetUrl: options?.resolveAssetUrl,
        })
      })}
    </div>
  )
}

interface EditorialPageEngineProps extends PageTemplateProps {
  spec: PageTemplateSpec
}

/**
 * Shared editorial layout & pagination engine.
 * All PageTemplateSpec definitions delegate DOM measurement, TOC pagination,
 * table/list/paragraph splitting, and print geometry to this single component.
 */
export function EditorialPageEngine({
  spec,
  bookId,
  bookTitle,
  bookSubtitle,
  bookAuthor,
  bookLanguage,
  parts,
  allChapters,
  chapter,
  paragraphs,
  layoutMode,
  layoutConfig,
  coverConfig,
  catalogData,
  startPage = 1,
  chapterStartPages = {},
  onSelectChapter,
  resolveAssetUrl,
  activePageIndex,
  onPageCountChange,
}: EditorialPageEngineProps) {
  const isCover = chapter.kind === 'cover'
  const isToc = chapter.kind === 'toc'
  const isCatalog = chapter.kind === 'catalog'
  const omitChrome = shouldOmitPageChrome(chapter)
  const needsPagination = !isCover && !isToc && !isCatalog && layoutMode === 'paginated'
  const needsTocPagination = isToc && layoutMode === 'paginated'
  const { editorialBlocks, notes } = useMemo(() => {
    const prepared = prepareFootnotes(paragraphs.join('\n\n'))
    return {
      editorialBlocks: groupEditorialBlocks(prepared.notes.length ? splitMarkdownParagraphs(prepared.content) : paragraphs),
      notes: prepared.notes,
    }
  }, [paragraphs])
  const [footers, setFooters] = useState<DocumentFootnote[][]>([])
  const flatTocEntries = useMemo(
    () => (needsTocPagination ? flattenEditorialTocEntries(parts, allChapters) : []),
    [needsTocPagination, parts, allChapters],
  )

  const slotMeasureRef = useRef<HTMLDivElement>(null)
  const blocksMeasureRef = useRef<HTMLDivElement>(null)
  const tocSlotMeasureRef = useRef<HTMLDivElement>(null)
  const tocListMeasureRef = useRef<HTMLDivElement>(null)
  const [paginatedPages, setPaginatedPages] = useState<EditorialBlock[][]>([editorialBlocks])
  const [tocPages, setTocPages] = useState<FlatTocEntry<(typeof allChapters)[number]>[][]>([
    flatTocEntries,
  ])

  const { geometry, styles } = spec
  const editorialRules = resolveEditorialRules(layoutConfig)
  const dropCapIndex = openingDropCapIndex(editorialBlocks, chapter, editorialRules.dropCap)
  const tocFirstReserve = geometry.tocFirstPageHeaderReservePx ?? 108
  const tocNextReserve = geometry.tocNextPageHeaderReservePx ?? 68

  const renderPageHeader = (ctx: Parameters<PageTemplateSpec['renderHeader']>[0]) => {
    const headerNode = spec.renderHeader(ctx)
    const hidden =
      omitChrome || (editorialRules.hideOpeningHeader && ctx.pageIndex === 0 && !ctx.isToc)
    if (hidden) {
      return (
        <div aria-hidden="true" className="invisible pointer-events-none select-none">
          {headerNode}
        </div>
      )
    }
    return headerNode
  }

  const renderPageFooter = (ctx: Parameters<PageTemplateSpec['renderFooter']>[0]) => {
    const footerNode = spec.renderFooter(ctx)
    if (omitChrome) {
      return (
        <div aria-hidden="true" className="invisible pointer-events-none select-none">
          {footerNode}
        </div>
      )
    }
    return footerNode
  }

  useLayoutEffect(() => {
    if (!needsTocPagination) return
    const slotEl = tocSlotMeasureRef.current
    const listEl = tocListMeasureRef.current
    if (!slotEl || !listEl) return

    const paginateToc = () => {
      const maxSlotH = Math.floor(slotEl.clientHeight) - 6
      const children = Array.from(listEl.children) as HTMLElement[]
      if (children.length === 0 || maxSlotH <= 0) {
        setTocPages([flatTocEntries])
        return
      }
      const heights = children.map((el) => getElementOuterHeight(el))
      setTocPages(
        paginateMeasuredTocEntries({
          entries: flatTocEntries,
          heights,
          firstPageAvailableHeight: Math.max(120, maxSlotH - tocFirstReserve),
          nextPageAvailableHeight: Math.max(120, maxSlotH - tocNextReserve),
        }),
      )
    }

    paginateToc()
    const observer = new ResizeObserver(paginateToc)
    observer.observe(slotEl)
    observer.observe(listEl)
    return () => observer.disconnect()
  }, [needsTocPagination, flatTocEntries, spec.id, tocFirstReserve, tocNextReserve])

  useLayoutEffect(() => {
    if (!needsPagination) return
    const slotEl = slotMeasureRef.current
    const blocksEl = blocksMeasureRef.current
    if (!slotEl || !blocksEl) return

    const paginate = () => {
      // Match the inside of the bordered A5 sheet, including fractional CSS pixels.
      blocksEl.style.width = getComputedStyle(slotEl).width
      const maxBodyHeight = Math.floor(slotEl.clientHeight) - 4
      const children = Array.from(blocksEl.children) as HTMLElement[]
      const result = paginateWithFootnotes({
        blocks: editorialBlocks,
        elements: children,
        maxBodyHeight,
        paragraphGap: layoutConfig.paragraphGap,
        avoidOrphanHeadings: editorialRules.avoidOrphanHeadings,
        avoidOrphanDividers: editorialRules.avoidOrphanDividers,
        allowParagraphSplit: editorialRules.allowParagraphSplit,
      }, notes, blocksEl)
      setPaginatedPages(result.pages)
      setFooters(result.footers)
    }

    paginate()

    let cancelled = false
    const observer = new ResizeObserver(() => {
      if (!cancelled) paginate()
    })
    observer.observe(blocksEl)
    Array.from(blocksEl.querySelectorAll('img')).forEach((img) => {
      if (!img.complete) {
        img.addEventListener('load', paginate, { once: true })
        img.addEventListener('error', paginate, { once: true })
      }
    })
    void document.fonts?.ready.then(() => {
      if (!cancelled) paginate()
    })

    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [needsPagination, notes, editorialBlocks, layoutConfig, bookTitle, chapter.title, spec.id, dropCapIndex, chapter.pageTextAlign])

  const effectiveLang = bookLanguage?.trim() || 'pt-BR'
  const pageTypography = resolveParagraphTypography(layoutConfig)
  const pageAlignment = resolveChapterPageAlignment(chapter)

  const reportedCount = isCover || isCatalog
    ? 1
    : needsTocPagination
      ? Math.max(1, tocPages.length)
      : needsPagination
        ? Math.max(1, paginatedPages.length)
        : 1

  useEffect(() => {
    onPageCountChange?.(reportedCount)
  }, [onPageCountChange, reportedCount])

  if (isCover) {
    return (
      <CoverPageRenderer
        bookId={bookId}
        bookTitle={bookTitle}
        bookSubtitle={bookSubtitle}
        bookAuthor={bookAuthor}
        paragraphs={paragraphs}
        coverConfig={coverConfig}
        imageStyle={resolveBookImageStyle(layoutConfig)}
        paperColor={pageTypography.paperColor}
        resolveAssetUrl={resolveAssetUrl}
      />
    )
  }

  if (isCatalog) {
    return (
      <CatalogPageRenderer
        bookTitle={bookTitle}
        bookSubtitle={bookSubtitle}
        bookAuthor={bookAuthor}
        catalogData={catalogData}
        layoutConfig={layoutConfig}
        isEn={effectiveLang.toLowerCase().startsWith('en')}
      />
    )
  }

  if (needsTocPagination) {
    const tocTitle = getEditorialStrings(effectiveLang).tocTitle
    const measureChromeCtx = {
      bookTitle,
      chapterTitle: tocTitle,
      pageNumber: startPage,
      pageIndex: 1,
      isEvenPage: startPage % 2 === 0,
      isToc: true,
    }
    const tocMeasurer = (
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed -left-[9999px] top-0 invisible"
      >
        <article
          className={cn(
            'flex h-[21cm] w-[14.8cm] flex-col justify-between border',
            geometry.pagePaddingClass,
          )}
        >
          {renderPageHeader(measureChromeCtx)}
          <div ref={tocSlotMeasureRef} className="min-h-0 flex-1" />
            {renderPageFooter(measureChromeCtx)}
          </article>
          <div ref={tocListMeasureRef} className={cn('font-serif', geometry.measureWidthClass)}>
            {flatTocEntries.map((entry) =>
              entry.type === 'group-header' ? (
                <div key={entry.id} className={cn('mt-4', styles.tocGroupHeaderClass)}>
                  {entry.label}
                </div>
              ) : entry.type === 'divider' ? (
                <div key={entry.id} className="my-2.5 border-t" />
              ) : (
                <div key={entry.id} className={cn('relative block w-full py-0.5 pr-8', styles.tocItemClass)}>
                  <span>{entry.chapter.title}</span>
                </div>
              ),
            )}
          </div>
        </div>
    )

    return (
      <>
        {typeof document !== 'undefined' ? createPortal(tocMeasurer, document.body) : tocMeasurer}

        {/* Rendered A5 TOC pages */}
        <div className="space-y-8">
          {tocPages.map((pageEntries, pageIdx) => {
            if (activePageIndex !== undefined && pageIdx !== activePageIndex) return null
            const pageNumber = startPage + pageIdx
            const chromeCtx = {
              bookTitle,
              chapterTitle: tocTitle,
              pageNumber,
              pageIndex: pageIdx,
              isEvenPage: pageNumber % 2 === 0,
              isToc: true,
            }
            return (
              <article
                key={pageIdx}
                lang={effectiveLang}
                style={{
                backgroundColor: pageTypography.paperColor,
                color: 'var(--paper-foreground, #1f1c18)',
              }}
                className={cn(
                  'book-page editorial-sheet bg-paper dark:!bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border',
                  geometry.pagePaddingClass,
                )}
              >
                {renderPageHeader(chromeCtx)}

                <div className="min-h-0 flex-1 overflow-hidden font-serif">
                  {pageIdx === 0 ? (
                    <div className={styles.tocHeaderWrapperClass}>
                      <p className={styles.tocBookTitleClass}>{bookTitle}</p>
                      <h1 className={styles.tocTitleClass}>{tocTitle}</h1>
                    </div>
                  ) : (
                    <div className={styles.tocContinuedHeaderClass}>
                      <p className={styles.tocBookTitleClass}>{tocTitle}</p>
                    </div>
                  )}

                  <div>
                    {pageEntries.map((entry, idx) =>
                      entry.type === 'group-header' ? (
                        <h2
                          key={entry.id}
                          className={cn(styles.tocGroupHeaderClass, idx > 0 && 'mt-4')}
                        >
                          {entry.label}
                        </h2>
                      ) : entry.type === 'divider' ? (
                        <div key={entry.id} className="border-border/60 my-2.5 border-t" />
                      ) : (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => onSelectChapter(entry.chapter.id)}
                          className={cn(
                            'hover:text-primary relative block w-full py-0.5 pr-8 text-left cursor-pointer',
                            styles.tocItemClass,
                          )}
                        >
                          <span
                            className="bg-paper dark:!bg-paper relative z-10 pr-1.5"
                            style={{
                backgroundColor: pageTypography.paperColor,
                color: 'var(--paper-foreground, #1f1c18)',
              }}
                          >
                            {entry.chapter.title}
                          </span>
                          <span
                            aria-hidden="true"
                            className="border-border/70 pointer-events-none absolute inset-x-0 bottom-[6px] border-b border-dotted"
                          />
                          <span
                            className="bg-paper dark:!bg-paper text-muted-foreground absolute right-0 bottom-0.5 z-10 pl-1.5 text-xs leading-snug tabular-nums"
                            style={{
                backgroundColor: pageTypography.paperColor,
                color: 'var(--paper-foreground, #1f1c18)',
              }}
                          >
                            {chapterStartPages[entry.chapter.id] || entry.chapter.order}
                          </span>
                        </button>
                      ),
                    )}
                  </div>
                </div>

                {renderPageFooter(chromeCtx)}
              </article>
            )
          })}
        </div>
      </>
    )
  }

  if (isToc || layoutMode === 'continuous') {
    const continuousChromeCtx = {
      bookTitle,
      chapterTitle: chapter.title,
      pageNumber: startPage,
      pageIndex: 0,
      isEvenPage: startPage % 2 === 0,
      isToc,
    }
    return (
      <article
        lang={effectiveLang}
        style={{ backgroundColor: pageTypography.paperColor }}
        className={cn(
          'book-page editorial-sheet bg-paper dark:!bg-paper text-paper-foreground mx-auto flex min-h-[21cm] w-[14.8cm] max-w-full flex-col justify-between rounded-sm border',
          geometry.pagePaddingClass,
        )}
      >
        {renderPageHeader(continuousChromeCtx)}

        <div className={cn('flex flex-1 flex-col', !isToc && pageAlignment.verticalClass)}>
          {isToc ? (
            <div className="space-y-8 font-serif">
              <div className={styles.tocHeaderWrapperClass}>
                <p className={styles.tocBookTitleClass}>{bookTitle}</p>
                <h1 className={styles.tocTitleClass}>
                  {getEditorialStrings(effectiveLang).tocTitle}
                </h1>
              </div>
              <div className="space-y-5">
                {buildEditorialTocGroups(parts, allChapters).map((group, groupIdx) => (
                  <div
                    key={group.id}
                    className={cn(
                      'space-y-2',
                      groupIdx > 0 && !group.label && 'border-border/60 border-t pt-4',
                    )}
                  >
                    {group.label && <h2 className={styles.tocGroupHeaderClass}>{group.label}</h2>}
                    <div className="space-y-1.5">
                      {group.chapters.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => onSelectChapter(ch.id)}
                          className={cn(
                            'hover:text-primary relative block w-full py-0.5 pr-8 text-left cursor-pointer',
                            styles.tocItemClass,
                          )}
                        >
                          <span
                            className="bg-paper dark:!bg-paper relative z-10 pr-1.5"
                            style={{
                backgroundColor: pageTypography.paperColor,
                color: 'var(--paper-foreground, #1f1c18)',
              }}
                          >
                            {ch.title}
                          </span>
                          <span
                            aria-hidden="true"
                            className="border-border/70 pointer-events-none absolute inset-x-0 bottom-[6px] border-b border-dotted"
                          />
                          <span
                            className="bg-paper dark:!bg-paper text-muted-foreground absolute right-0 bottom-0.5 z-10 pl-1.5 text-xs leading-snug tabular-nums"
                            style={{
                backgroundColor: pageTypography.paperColor,
                color: 'var(--paper-foreground, #1f1c18)',
              }}
                          >
                            {chapterStartPages[ch.id] || ch.order}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <FootnoteContext.Provider value={notes}>
              {renderProseBlocks(editorialBlocks, bookId, layoutConfig, spec, effectiveLang, {
                dropCapIndex,
                isFirstPageOfChapter: true,
                prevPageLastBlockType: null,
                overrideTextAlign: pageAlignment.textAlign,
                resolveAssetUrl,
              })}
            </FootnoteContext.Provider>
          )}
        </div>

        {!isToc && <Footnotes notes={notes} />}
        {renderPageFooter(continuousChromeCtx)}
      </article>
    )
  }

  // Standard paginated prose mode
  const measureChromeCtx = {
    bookTitle,
    chapterTitle: chapter.title,
    pageNumber: startPage + 1,
    pageIndex: 1,
    isEvenPage: (startPage + 1) % 2 === 0,
  }

  const proseMeasurer = (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed -left-[9999px] top-0 invisible"
    >
      <article
        className={cn(
          'flex h-[21cm] w-[14.8cm] flex-col justify-between border',
          geometry.pagePaddingClass,
        )}
      >
        {renderPageHeader(measureChromeCtx)}
        <div ref={slotMeasureRef} className="min-h-0 flex-1" />
        {renderPageFooter(measureChromeCtx)}
      </article>
      <div className={geometry.measureWidthClass} lang={effectiveLang}>
        <div
          ref={blocksMeasureRef}
          className="type-manuscript flex flex-col font-serif"
          style={{
            ...pageTypography.proseStyle,
            ...manuscriptStyle(layoutConfig.fontSize),
            lineHeight: layoutConfig.lineHeight,
            gap: `${layoutConfig.paragraphGap}px`,
          }}
        >
          {editorialBlocks.map((b, idx) => {
              const prevType = idx > 0 ? editorialBlocks[idx - 1].type : null
              return renderSingleBlock(b, idx, bookId, layoutConfig, spec, effectiveLang, {
                suppressIndent: shouldSuppressParagraphIndent(
                  prevType,
                  idx === 0,
                  editorialRules.noIndentAfterHeading,
                ),
                applyDropCap: idx === dropCapIndex,
                overrideTextAlign: pageAlignment.textAlign,
                resolveAssetUrl,
              })
            })}
            <Footnotes notes={notes} />
          </div>
        </div>
      </div>
  )

  return (
    <FootnoteContext.Provider value={notes}>
      {typeof document !== 'undefined' ? createPortal(proseMeasurer, document.body) : proseMeasurer}

      {/* Rendered A5 pages */}
      <div className="space-y-8">
        {paginatedPages.map((pageBlocks, pageIdx) => {
          if (activePageIndex !== undefined && pageIdx !== activePageIndex) return null
          const pageNumber = startPage + pageIdx
          const chromeCtx = {
            bookTitle,
            chapterTitle: chapter.title,
            pageNumber,
            pageIndex: pageIdx,
            isEvenPage: pageNumber % 2 === 0,
          }
          return (
            <article
              key={pageIdx}
              lang={effectiveLang}
              style={{
                backgroundColor: pageTypography.paperColor,
                color: 'var(--paper-foreground, #1f1c18)',
              }}
              className={cn(
                'book-page editorial-sheet bg-paper dark:!bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border',
                geometry.pagePaddingClass,
              )}
            >
              {renderPageHeader(chromeCtx)}

              <div className={cn('min-h-0 flex flex-1 flex-col overflow-hidden', pageAlignment.verticalClass)}>
                {renderProseBlocks(pageBlocks, bookId, layoutConfig, spec, effectiveLang, {
                  dropCapIndex,
                isFirstPageOfChapter: pageIdx === 0,
                  prevPageLastBlockType:
                    pageIdx > 0 && paginatedPages[pageIdx - 1]?.length
                      ? paginatedPages[pageIdx - 1][paginatedPages[pageIdx - 1].length - 1].type
                      : null,
                  overrideTextAlign: pageAlignment.textAlign,
                  resolveAssetUrl,
                })}
              </div>

              <Footnotes notes={footers[pageIdx]} />
              {renderPageFooter(chromeCtx)}
            </article>
          )
        })}
      </div>
    </FootnoteContext.Provider>
  )
}
