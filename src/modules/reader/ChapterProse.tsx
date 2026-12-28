import { manuscriptStyle } from '@/lib/manuscript-style'
import { prepareFootnotes } from '@ghost/docs'
import type { CSSProperties } from 'react'
import {
  groupEditorialBlocks,
  renderInlineMarkdown,
  resolveImageSizePresentation,
  splitMarkdownParagraphs,
  stripMarkdownFormatting,
  TEXT_ALIGN_CLASS,
} from '@/lib/markdown-utils'
import { cn, FootnoteContext, Footnotes } from '@ghost/ui/base'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import { EditorialTable } from '@/modules/editorial/EditorialTable'
import type { BookImageStyleConfig } from '@/types/book'
import type { ReaderDataSource } from './reader-types'

export interface ReaderThemePalette {
  bg: string
  fg: string
  muted: string
  surface: string
  border: string
  accent: string
  isDark: boolean
}

interface ChapterProseProps {
  content: string
  chapterTitle: string
  dataSource: ReaderDataSource
  alignClass: string
  proseStyle: CSSProperties
  fontFamily: string
  fontSize: number
  firstLineIndent: number
  imageStyle: BookImageStyleConfig
  showCaptions: boolean
  palette: ReaderThemePalette
  /** Optional section-level text alignment override (e.g., frontmatter/backmatter) */
  overrideTextAlign?: 'left' | 'center' | 'right'
  /** When true, prevents awkward mid-element splits across CSS multi-columns */
  isPaged?: boolean
}

export function ChapterProse({
  content,
  chapterTitle,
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
  isPaged = false,
}: ChapterProseProps) {
  const prepared = prepareFootnotes(content)
  const blocks = groupEditorialBlocks(splitMarkdownParagraphs(prepared.content))
  const effectiveAlignClass = overrideTextAlign ? TEXT_ALIGN_CLASS[overrideTextAlign] : alignClass

  return (
    <article
      className={cn('type-manuscript leading-[1.82]', effectiveAlignClass)}
      style={{
        ...proseStyle,
        textAlign: overrideTextAlign || proseStyle.textAlign,
        fontFamily,
        ...manuscriptStyle(fontSize),
      }}
    >
      <FootnoteContext.Provider value={prepared.notes}>
      {blocks.map((block, idx) => {
        if (block.type === 'divider') {
          return (
            <div
              key={idx}
              className={cn(
                'my-10 text-center text-sm tracking-[0.55em]',
                isPaged && 'break-inside-avoid',
              )}
              style={{ color: palette.muted }}
            >
              * * *
            </div>
          )
        }

        if (block.type === 'image-beside') {
          const { image, paragraphs } = block
          const src = dataSource.resolveAssetUrl(image.rawSrc)
          const isRight = image.mode === 'right'
          const sizePres = resolveImageSizePresentation(image, 'web')
          return (
            <div
              key={idx}
              className={cn('my-7 flow-root sm:my-9', isPaged && 'break-inside-avoid')}
            >
              <figure
                style={sizePres.style}
                className={cn(
                  'mb-4 max-w-full space-y-2 text-center sm:mb-3',
                  isRight ? 'sm:float-right sm:ml-6' : 'sm:float-left sm:mr-6',
                  sizePres.className,
                )}
              >
                <EditorialImage
                  src={src}
                  alt={image.caption || chapterTitle}
                  imageStyle={imageStyle}
                  isDark={palette.isDark}
                  frameClassName="w-full"
                  className="mx-auto w-full object-contain"
                />
                {showCaptions && image.caption && (
                  <figcaption className="text-xs italic" style={{ color: palette.muted }}>
                    {image.caption}
                  </figcaption>
                )}
              </figure>
              {paragraphs.map((pText, pIdx) => (
                <p
                  key={pIdx}
                  className={cn('text-left', pIdx > 0 && 'mt-4')}
                  style={{ textIndent: `${firstLineIndent}px` }}
                >
                  {renderInlineMarkdown(pText)}
                </p>
              ))}
            </div>
          )
        }

        if (block.type === 'image') {
          const { image } = block
          const src = dataSource.resolveAssetUrl(image.rawSrc)
          const isFull = image.mode === 'full-page'
          const sizePres = resolveImageSizePresentation(image, 'web')
          return (
            <figure
              key={idx}
              className={cn(
                'my-8 space-y-2.5 text-center sm:my-10',
                isPaged && 'break-inside-avoid',
              )}
            >
              <EditorialImage
                src={src}
                alt={image.caption || chapterTitle}
                imageStyle={imageStyle}
                isDark={palette.isDark}
                disableFrame={isFull}
                style={!isFull ? sizePres.style : undefined}
                className={cn(
                  'mx-auto w-auto max-w-full object-contain',
                  !isFull && sizePres.className,
                  isPaged && 'max-h-[55vh]',
                )}
              />
              {showCaptions && image.caption && (
                <figcaption className="text-xs italic" style={{ color: palette.muted }}>
                  {image.caption}
                </figcaption>
              )}
            </figure>
          )
        }

        if (block.type === 'heading' && block.level === 1) {
          if (
            idx === 0 &&
            stripMarkdownFormatting(block.text).toLowerCase() === chapterTitle.toLowerCase()
          ) {
            return null
          }
          const h1Align = block.align || overrideTextAlign
          return (
            <h2
              key={idx}
              className={cn(
                'mt-10 mb-5 font-serif text-2xl font-semibold tracking-tight text-balance hyphens-none sm:text-3xl',
                isPaged && 'break-after-avoid',
                h1Align && TEXT_ALIGN_CLASS[h1Align],
              )}
            >
              {renderInlineMarkdown(block.text)}
            </h2>
          )
        }

        if (block.type === 'heading' && block.level === 2) {
          const h2Align = block.align || overrideTextAlign
          return (
            <h2
              key={idx}
              className={cn(
                'mt-9 mb-4 font-serif text-xl font-semibold tracking-tight text-balance hyphens-none sm:text-2xl',
                isPaged && 'break-after-avoid',
                h2Align && TEXT_ALIGN_CLASS[h2Align],
              )}
            >
              {renderInlineMarkdown(block.text)}
            </h2>
          )
        }

        if (block.type === 'heading' && block.level === 3) {
          const h3Align = block.align || overrideTextAlign
          return (
            <h3
              key={idx}
              className={cn(
                'mt-7 mb-3 font-serif text-lg font-semibold text-balance hyphens-none sm:text-xl',
                isPaged && 'break-after-avoid',
                h3Align && TEXT_ALIGN_CLASS[h3Align],
              )}
            >
              {renderInlineMarkdown(block.text)}
            </h3>
          )
        }

        if (block.type === 'heading' && block.level === 4) {
          const h4Align = block.align || overrideTextAlign
          return (
            <h4
              key={idx}
              className={cn(
                'mt-6 mb-2 font-serif text-base font-semibold tracking-wide text-balance hyphens-none sm:text-lg',
                isPaged && 'break-after-avoid',
                h4Align && TEXT_ALIGN_CLASS[h4Align],
              )}
            >
              {renderInlineMarkdown(block.text)}
            </h4>
          )
        }

        if (block.type === 'callout') {
          return (
            <aside
              key={idx}
              className={cn(
                'my-6 space-y-1.5 rounded-xl border px-4 py-3 font-sans text-sm leading-relaxed',
                isPaged && 'break-inside-avoid',
              )}
              style={{
                borderColor: palette.accent,
                backgroundColor: `color-mix(in srgb, ${palette.accent} 10%, transparent)`,
              }}
            >
              {block.lines.map((line, lIdx) => (
                <p key={lIdx}>{renderInlineMarkdown(line)}</p>
              ))}
            </aside>
          )
        }

        if (block.type === 'blockquote') {
          const bqAlign = block.align || overrideTextAlign
          return (
            <blockquote
              key={idx}
              className={cn(
                'my-7 space-y-2 border-l-2 pl-5 italic',
                isPaged && 'break-inside-avoid',
                bqAlign && TEXT_ALIGN_CLASS[bqAlign],
              )}
              style={{
                borderColor: palette.accent,
                color: palette.muted,
              }}
            >
              {block.lines.map((line, lIdx) => (
                <p key={lIdx}>{renderInlineMarkdown(line)}</p>
              ))}
            </blockquote>
          )
        }

        if (block.type === 'table') {
          return (
            <div key={idx} className={isPaged ? 'break-inside-avoid' : undefined}>
              <EditorialTable
                variant="reader"
                headers={block.headers}
                alignments={block.alignments}
                rows={block.rows}
              />
            </div>
          )
        }

        if (block.type === 'list') {
          if (block.ordered) {
            return (
              <ol
                key={idx}
                start={block.start || 1}
                className="my-5 list-decimal space-y-2 pl-6"
              >
                {block.items.map((item, iIdx) => (
                  <li key={iIdx}>{renderInlineMarkdown(item)}</li>
                ))}
              </ol>
            )
          }
          return (
            <ul key={idx} className="my-5 list-disc space-y-2 pl-6">
              {block.items.map((item, iIdx) => (
                <li key={iIdx}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
          )
        }

        const effectiveBlockAlign = block.align || overrideTextAlign
        const indentPx =
          effectiveBlockAlign === 'center' || effectiveBlockAlign === 'right'
            ? 0
            : firstLineIndent

        return (
          <p
            key={idx}
            className={cn('mb-4', effectiveBlockAlign && TEXT_ALIGN_CLASS[effectiveBlockAlign])}
            style={{ textIndent: `${indentPx}px` }}
          >
            {renderInlineMarkdown(block.text)}
          </p>
        )
      })}
      </FootnoteContext.Provider>
      <Footnotes notes={prepared.notes} />
    </article>
  )
}
