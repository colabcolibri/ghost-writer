import { LockOpen } from 'lucide-react'
import { resolveParagraphTypography } from '@/lib/editorial-typography'
import { renderInlineMarkdown, splitMarkdownParagraphs } from '@/lib/markdown-utils'
import type { BookLayoutConfig, BookPromoPageConfig } from '@/types/book'

interface PromoPageRendererProps {
  bookTitle: string
  bookAuthor: string
  promoPage: BookPromoPageConfig
  layoutConfig?: BookLayoutConfig
}

/**
 * Unnumbered A5 invitation/promo page appended only during PDF preview/export
 * when enabled (e.g. at the end of a free sample or partial book release).
 */
export function PromoPageRenderer({
  bookTitle,
  bookAuthor,
  promoPage,
  layoutConfig,
}: PromoPageRendererProps) {
  const typography = resolveParagraphTypography(layoutConfig)
  const paragraphs = splitMarkdownParagraphs(promoPage.body || '')

  return (
    <article
      aria-label={promoPage.title || 'Página de convite'}
      style={{
        backgroundColor: typography.paperColor,
        fontFamily: typography.fontFamilyCss,
      }}
      className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border px-[1.6cm] py-[1.6cm]"
    >
      <div className="text-muted-foreground flex items-center justify-center gap-2 text-xs tracking-[0.2em] uppercase">
        <span className="bg-border/70 h-px w-8" />
        <LockOpen className="size-3.5" />
        <span className="bg-border/70 h-px w-8" />
      </div>

      <div className="mx-auto my-auto max-w-[10.8cm] space-y-5 text-center">
        {promoPage.eyebrow?.trim() && (
          <p className="text-muted-foreground text-xs font-medium tracking-[0.18em] uppercase">
            {promoPage.eyebrow.trim()}
          </p>
        )}

        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          {promoPage.title.trim() || bookTitle}
        </h1>

        {paragraphs.length > 0 && (
          <div className="text-foreground/90 space-y-3 text-sm leading-relaxed">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{renderInlineMarkdown(p)}</p>
            ))}
          </div>
        )}

        {(promoPage.ctaLabel?.trim() || promoPage.ctaUrl?.trim()) && (
          <div className="border-border/80 bg-muted/20 mx-auto mt-6 max-w-sm space-y-1.5 rounded-xl border px-5 py-4">
            {promoPage.ctaLabel?.trim() && (
              <p className="text-sm font-semibold">{promoPage.ctaLabel.trim()}</p>
            )}
            {promoPage.ctaUrl?.trim() && (
              <a
                href={promoPage.ctaUrl.trim()}
                target="_blank"
                rel="noreferrer"
                className="text-primary block font-mono text-xs break-all underline underline-offset-4"
              >
                {promoPage.ctaUrl.trim()}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="text-muted-foreground border-border/50 border-t pt-3 text-center text-xs">
        <span className="font-medium">{bookTitle}</span>
        {bookAuthor?.trim() ? ` · ${bookAuthor.trim()}` : ''}
      </div>
    </article>
  )
}
