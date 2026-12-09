import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  EDITORIAL_BESIDE_WIDTH_CLASS,
  EDITORIAL_IMAGE_HEIGHT_CLASS,
  groupEditorialBlocks,
  parseImageBlock,
  renderInlineMarkdown,
  resolveBookAssetUrl,
  TEXT_ALIGN_CLASS,
  type EditorialBlock,
} from '@/lib/markdown-utils'
import {
  buildEditorialTocGroups,
  flattenEditorialTocEntries,
  paginateMeasuredTocEntries,
  type FlatTocEntry,
} from '@/lib/editorial-sections'
import { getEditorialStrings } from '@/lib/editorial-strings'
import {
  getElementOuterHeight,
  paginateMeasuredBlocks,
} from '@/lib/editorial-table-pagination'
import { resolveParagraphTypography } from '@/lib/editorial-typography'
import { resolveBookImageStyle } from '@/lib/image-filter-engine'
import { cn } from '@/lib/utils'
import { CoverPageRenderer } from '@/modules/editorial/CoverPageRenderer'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import { EditorialTable } from '@/modules/editorial/EditorialTable'
import { shouldOmitPageChrome, type BookLayoutConfig } from '@/types/book'
import type { PageTemplateProps } from './types'

function renderSingleBlock(
  block: EditorialBlock,
  idx: number,
  bookId: string,
  layoutConfig: BookLayoutConfig,
  bookLanguage?: string,
) {
  const imageStyle = resolveBookImageStyle(layoutConfig)
  const typography = resolveParagraphTypography(layoutConfig)
  const showCaptions = imageStyle.showCaptions !== false

  if (block.type === 'image-beside') {
    const { image, paragraphs } = block
    const src = resolveBookAssetUrl(bookId, image.rawSrc)
    const isRight = image.mode === 'right'
    return (
      <div
        key={idx}
        data-full-page="0"
        className="my-3 flow-root"
      >
        <figure
          className={cn(
            'mb-2 text-center',
            isRight ? 'float-right ml-4' : 'float-left mr-4',
            EDITORIAL_BESIDE_WIDTH_CLASS[image.size],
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
            <figcaption className="text-muted-foreground mt-1.5 text-[11px] italic">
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
    const src = resolveBookAssetUrl(bookId, image.rawSrc)
    const isFull = image.mode === 'full-page'
    const isOpening = image.mode === 'opening'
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
          className={cn(
            'mx-auto object-contain',
            isFull ? 'max-h-[15.5cm] w-full' : EDITORIAL_IMAGE_HEIGHT_CLASS[image.size],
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
      <div key={idx} className="text-muted-foreground py-2 text-center text-sm tracking-[0.5em]">
        * * *
      </div>
    )
  }

  if (block.type === 'heading' && block.level === 1) {
    return (
      <h1
        key={idx}
        className={cn(
          'mt-1 mb-3 text-2xl font-semibold text-balance hyphens-none',
          block.align ? TEXT_ALIGN_CLASS[block.align] : 'text-center',
        )}
      >
        {renderInlineMarkdown(block.text)}
      </h1>
    )
  }
  if (block.type === 'heading' && block.level === 2) {
    return (
      <h2
        key={idx}
        className={cn(
          'mt-2 mb-1.5 text-lg font-medium italic text-balance hyphens-none',
          block.align ? TEXT_ALIGN_CLASS[block.align] : 'text-center',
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
          'mt-1.5 mb-1 text-base font-medium text-balance hyphens-none',
          block.align ? TEXT_ALIGN_CLASS[block.align] : 'text-center',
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
          'mt-2 mb-1 text-sm font-semibold tracking-wide text-balance hyphens-none',
          block.align ? TEXT_ALIGN_CLASS[block.align] : 'text-left',
        )}
      >
        {renderInlineMarkdown(block.text)}
      </h4>
    )
  }

  if (block.type === 'blockquote') {
    const alignClass = block.align ? TEXT_ALIGN_CLASS[block.align] : typography.alignClass
    return (
      <blockquote
        key={idx}
        className="text-muted-foreground border-border my-3 space-y-1.5 border-l-2 pl-3.5 italic"
      >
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
    if (block.ordered) {
      return (
        <ol
          key={idx}
          start={block.start || 1}
          className={cn('my-2.5 list-decimal space-y-1 pl-6', typography.alignClass)}
        >
          {block.items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      )
    }
    return (
      <ul key={idx} className={cn('my-2.5 list-disc space-y-1 pl-5', typography.alignClass)}>
        {block.items.map((item, itemIdx) => (
          <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    )
  }

  const indentPx =
    block.align === 'center' || block.align === 'right' ? 0 : layoutConfig.firstLineIndent
  return (
    <p
      key={idx}
      className={block.align ? TEXT_ALIGN_CLASS[block.align] : typography.alignClass}
      style={{ textIndent: `${indentPx}px` }}
    >
      {renderInlineMarkdown(block.text)}
    </p>
  )
}

function renderProseBlocks(
  blocks: EditorialBlock[],
  bookId: string,
  layoutConfig: BookLayoutConfig,
  bookLanguage?: string,
) {
  const typography = resolveParagraphTypography(layoutConfig)
  return (
    <div
      className="flex flex-col font-serif"
      style={{
        ...typography.proseStyle,
        fontSize: `${layoutConfig.fontSize}px`,
        lineHeight: layoutConfig.lineHeight,
        gap: `${layoutConfig.paragraphGap}px`,
      }}
    >
      {blocks.map((block, idx) =>
        renderSingleBlock(block, idx, bookId, layoutConfig, bookLanguage),
      )}
    </div>
  )
}

/**
 * Template Padrão ("Editorial Clássico"):
 * Cabeçalho corrente acima, corpo literário serifado no centro, número da página abaixo.
 * Usa medição real no DOM para paginar sem nunca cortar ou comer palavras.
 */
export function EditorialClassicTemplate({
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
  startPage = 1,
  chapterStartPages = {},
  onSelectChapter,
}: PageTemplateProps) {
  const isCover = chapter.kind === 'cover'
  const isToc = chapter.kind === 'toc'
  const omitChrome = shouldOmitPageChrome(chapter)
  const needsPagination = !isCover && !isToc && layoutMode === 'paginated'
  const needsTocPagination = isToc && layoutMode === 'paginated'
  const editorialBlocks = useMemo(() => groupEditorialBlocks(paragraphs), [paragraphs])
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
          firstPageAvailableHeight: Math.max(120, maxSlotH - 108),
          nextPageAvailableHeight: Math.max(120, maxSlotH - 68),
        }),
      )
    }

    paginateToc()
    const observer = new ResizeObserver(paginateToc)
    observer.observe(slotEl)
    observer.observe(listEl)
    return () => observer.disconnect()
  }, [needsTocPagination, flatTocEntries])

  useLayoutEffect(() => {
    if (!needsPagination) return
    const slotEl = slotMeasureRef.current
    const blocksEl = blocksMeasureRef.current
    if (!slotEl || !blocksEl) return

    const paginate = () => {
      const maxBodyHeight = Math.floor(slotEl.clientHeight) - 4
      const children = Array.from(blocksEl.children) as HTMLElement[]
      const nextPages = paginateMeasuredBlocks({
        blocks: editorialBlocks,
        elements: children,
        maxBodyHeight,
        paragraphGap: layoutConfig.paragraphGap,
      })
      setPaginatedPages(nextPages)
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
  }, [needsPagination, editorialBlocks, layoutConfig, bookTitle, chapter.title])

  const effectiveLang = bookLanguage?.trim() || 'pt-BR'
  const pageTypography = resolveParagraphTypography(layoutConfig)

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
      />
    )
  }

  if (needsTocPagination) {
    const tocTitle = getEditorialStrings(effectiveLang).tocTitle
    return (
      <>
        {/* Hidden DOM measurer matching exact A5 TOC geometry */}
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed -left-[9999px] top-0 invisible"
        >
          <article className="flex h-[21cm] w-[14.8cm] flex-col justify-between border px-[1.35cm] pt-[0.45cm] pb-[0.45cm]">
            {!omitChrome ? (
              <header className="mb-5 flex shrink-0 items-center justify-center border-b pb-1 text-[11px] tracking-widest uppercase">
                <span className="truncate">{tocTitle}</span>
              </header>
            ) : (
              <div />
            )}
            <div ref={tocSlotMeasureRef} className="min-h-0 flex-1" />
            {!omitChrome ? (
              <footer className="mt-5 shrink-0 border-t pt-1 text-center font-serif text-[11px]">
                — 1 —
              </footer>
            ) : (
              <div />
            )}
          </article>
          <div ref={tocListMeasureRef} className="w-[12.1cm] font-serif">
            {flatTocEntries.map((entry) =>
              entry.type === 'group-header' ? (
                <div
                  key={entry.id}
                  className="mt-4 mb-1.5 border-b pb-1 font-sans text-xs font-semibold tracking-wider uppercase"
                >
                  {entry.label}
                </div>
              ) : entry.type === 'divider' ? (
                <div key={entry.id} className="my-2.5 border-t" />
              ) : (
                <div
                  key={entry.id}
                  className="flex w-full items-baseline justify-between gap-2 py-0.5 text-[15px] leading-snug"
                >
                  <span>{entry.chapter.title}</span>
                  <span className="min-w-4 flex-1 border-b border-dotted" />
                  <span className="shrink-0 text-xs tabular-nums">
                    {chapterStartPages[entry.chapter.id] || entry.chapter.order}
                  </span>
                </div>
              ),
            )}
          </div>
        </div>

        {/* Rendered A5 TOC pages */}
        <div className="space-y-8">
          {tocPages.map((pageEntries, pageIdx) => (
            <article
              key={pageIdx}
              lang={effectiveLang}
              style={{ backgroundColor: pageTypography.paperColor }}
              className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border px-[1.35cm] pt-[0.45cm] pb-[0.45cm]"
            >
              {!omitChrome ? (
                <header className="text-muted-foreground mb-5 flex shrink-0 items-center justify-center border-b pb-1 text-[11px] tracking-widest uppercase">
                  <span className="truncate">{tocTitle}</span>
                </header>
              ) : (
                <div />
              )}

              <div className="min-h-0 flex-1 overflow-hidden font-serif">
                {pageIdx === 0 ? (
                  <div className="mb-5 border-b pt-2 pb-3.5 text-center">
                    <p className="text-muted-foreground text-xs tracking-widest uppercase">
                      {bookTitle}
                    </p>
                    <h1 className="mt-2 text-2xl font-semibold text-balance hyphens-none">
                      {tocTitle}
                    </h1>
                  </div>
                ) : (
                  <div className="mb-5 border-b pt-2 pb-2.5 text-center">
                    <p className="text-muted-foreground text-xs tracking-widest uppercase">
                      {tocTitle}
                    </p>
                  </div>
                )}

                <div>
                  {pageEntries.map((entry, idx) =>
                    entry.type === 'group-header' ? (
                      <h2
                        key={entry.id}
                        className={cn(
                          'text-muted-foreground mb-1.5 border-b pb-1 font-sans text-xs font-semibold tracking-wider uppercase',
                          idx > 0 && 'mt-4',
                        )}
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
                        className="hover:text-primary flex w-full items-baseline justify-between gap-2 py-0.5 text-left text-[15px] leading-snug cursor-pointer"
                      >
                        <span>{entry.chapter.title}</span>
                        <span className="border-border/70 min-w-4 flex-1 border-b border-dotted" />
                        <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                          {chapterStartPages[entry.chapter.id] || entry.chapter.order}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>

              {!omitChrome ? (
                <footer className="text-muted-foreground mt-5 shrink-0 border-t pt-1 text-center font-serif text-[11px]">
                  — {startPage + pageIdx} —
                </footer>
              ) : (
                <div />
              )}
            </article>
          ))}
        </div>
      </>
    )
  }

  if (isToc || layoutMode === 'continuous') {
    return (
      <article
        lang={effectiveLang}
        style={{ backgroundColor: pageTypography.paperColor }}
        className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex min-h-[21cm] w-[14.8cm] max-w-full flex-col justify-between rounded-sm border px-[1.35cm] pt-[0.45cm] pb-[0.45cm]"
      >
        {!omitChrome ? (
          <header className="text-muted-foreground mb-5 flex items-center justify-center border-b pb-1 text-[11px] tracking-widest uppercase">
            <span className="truncate">{chapter.title}</span>
          </header>
        ) : (
          <div />
        )}

        <div className="flex-1">
          {isCover ? (
            <div className="flex h-full flex-col items-center justify-center space-y-5 py-8 text-center font-serif">
              <p className="text-muted-foreground text-xs tracking-[0.25em] uppercase">
                {bookAuthor || 'Edição do Autor'}
              </p>
              <h1 className="text-4xl font-semibold tracking-tight">{bookTitle}</h1>
              {bookSubtitle && (
                <p className="text-muted-foreground max-w-md text-lg italic">{bookSubtitle}</p>
              )}
              {paragraphs
                .map((p) => parseImageBlock(p))
                .filter((img): img is NonNullable<typeof img> => Boolean(img))
                .slice(0, 1)
                .map((img, idx) => (
                  <img
                    key={idx}
                    src={resolveBookAssetUrl(bookId, img.rawSrc)}
                    alt={img.caption || bookTitle}
                    className="mx-auto max-h-72 rounded-md object-contain"
                  />
                ))}
              <div className="bg-border my-2 h-px w-20" />
              <div className="text-muted-foreground max-w-md space-y-3 text-sm leading-relaxed">
                {paragraphs
                  .filter((p) => !p.trim().startsWith('#') && !parseImageBlock(p))
                  .map((p, idx) => (
                    <p key={idx}>{renderInlineMarkdown(p.trim())}</p>
                  ))}
              </div>
            </div>
          ) : isToc ? (
            <div className="space-y-8 font-serif">
              <div className="text-center">
                <p className="text-muted-foreground text-xs tracking-[0.2em] uppercase">
                  {bookTitle}
                </p>
                <h1 className="mt-2 text-2xl font-semibold">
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
                    {group.label && (
                      <h2 className="text-muted-foreground border-b pb-1 font-sans text-xs font-semibold tracking-wider uppercase">
                        {group.label}
                      </h2>
                    )}
                    <div className="space-y-1.5">
                      {group.chapters.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => onSelectChapter(ch.id)}
                          className="hover:text-primary flex w-full items-baseline justify-between gap-2 text-left text-base cursor-pointer"
                        >
                          <span>{ch.title}</span>
                          <span className="border-border/70 flex-1 border-b border-dotted" />
                          <span className="text-muted-foreground text-xs tabular-nums">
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
            renderProseBlocks(editorialBlocks, bookId, layoutConfig, effectiveLang)
          )}
        </div>

        {!omitChrome ? (
          <footer className="text-muted-foreground mt-5 border-t pt-1 text-center font-serif text-[11px]">
            — {startPage} —
          </footer>
        ) : (
          <div />
        )}
      </article>
    )
  }

  return (
    <>
      {/* Hidden DOM measurement box matching exact A5 page geometry */}
      <div aria-hidden="true" className="no-print pointer-events-none fixed -left-[9999px] top-0 invisible">
        <article className="flex h-[21cm] w-[14.8cm] flex-col justify-between border px-[1.35cm] pt-[0.45cm] pb-[0.45cm]">
          {!omitChrome ? (
            <header className="mb-5 flex shrink-0 items-center justify-center border-b pb-1 text-[11px] tracking-widest uppercase">
              <span className="truncate">{chapter.title}</span>
            </header>
          ) : (
            <div />
          )}
          <div ref={slotMeasureRef} className="min-h-0 flex-1" />
          {!omitChrome ? (
            <footer className="mt-5 shrink-0 border-t pt-1 text-center font-serif text-[11px]">— 1 —</footer>
          ) : (
            <div />
          )}
        </article>
        <div className="w-[12.1cm]" lang={effectiveLang}>
          <div
            ref={blocksMeasureRef}
            className="flex flex-col font-serif"
            style={{
              ...pageTypography.proseStyle,
              fontSize: `${layoutConfig.fontSize}px`,
              lineHeight: layoutConfig.lineHeight,
              gap: `${layoutConfig.paragraphGap}px`,
            }}
          >
            {editorialBlocks.map((b, idx) =>
              renderSingleBlock(b, idx, bookId, layoutConfig, effectiveLang),
            )}
          </div>
        </div>
      </div>

      {/* Rendered A5 pages */}
      <div className="space-y-8">
        {paginatedPages.map((pageBlocks, pageIdx) => (
          <article
            key={pageIdx}
            lang={effectiveLang}
            style={{ backgroundColor: pageTypography.paperColor }}
            className={cn(
              'book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border px-[1.35cm] pt-[0.45cm] pb-[0.45cm]',
            )}
          >
            {!omitChrome ? (
              <header className="text-muted-foreground mb-5 flex shrink-0 items-center justify-center border-b pb-1 text-[11px] tracking-widest uppercase">
                <span className="truncate">{chapter.title}</span>
              </header>
            ) : (
              <div />
            )}

            <div className="min-h-0 flex-1 overflow-hidden">
              {renderProseBlocks(pageBlocks, bookId, layoutConfig, effectiveLang)}
            </div>

            {!omitChrome ? (
              <footer className="text-muted-foreground mt-5 shrink-0 border-t pt-1 text-center font-serif text-[11px]">
                — {startPage + pageIdx} —
              </footer>
            ) : (
              <div />
            )}
          </article>
        ))}
      </div>
    </>
  )
}
