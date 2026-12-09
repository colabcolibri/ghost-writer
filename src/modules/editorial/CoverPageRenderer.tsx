import {
  COVER_LOGO_HEIGHT_CLASS,
  COVER_OVERLAY_CLASSES,
  resolveCoverTheme,
} from '@/lib/editorial-cover'
import { parseImageBlock, renderInlineMarkdown, resolveBookAssetUrl } from '@/lib/markdown-utils'
import { cn } from '@/lib/utils'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import type {
  BookCoverConfig,
  BookImageStyleConfig,
  CoverFrameStyle,
  CoverLogoSize,
} from '@/types/book'

interface CoverPageRendererProps {
  bookId: string
  bookTitle: string
  bookSubtitle: string
  bookAuthor: string
  paragraphs: string[]
  coverConfig?: BookCoverConfig
  imageStyle?: BookImageStyleConfig
  paperColor?: string
}

function CoverFrameOverlay({ frameStyle }: { frameStyle: CoverFrameStyle }) {
  if (frameStyle === 'none') return null
  if (frameStyle === 'double') {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[0.55cm] z-20 rounded-[1px] border border-current/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[0.7cm] z-20 rounded-[1px] border border-current/15"
        />
      </>
    )
  }
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-[0.6cm] z-20 rounded-[1px] border border-current/25"
    />
  )
}

function CoverFooterStamp({
  logoSrc,
  logoSize,
  logoInvert,
  publisher,
  compact = false,
}: {
  logoSrc: string | null
  logoSize: CoverLogoSize
  logoInvert: boolean
  publisher: string
  compact?: boolean
}) {
  if (!logoSrc && !publisher) return null
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-1 pt-1' : 'gap-1.5 pt-2',
      )}
    >
      {logoSrc && (
        <img
          src={logoSrc}
          alt={publisher || 'Logo'}
          className={cn(
            'mx-auto w-auto max-w-[4.5cm] object-contain',
            COVER_LOGO_HEIGHT_CLASS[logoSize],
            logoInvert && 'brightness-0 invert',
          )}
        />
      )}
      {publisher && (
        <p className="text-[10px] tracking-[0.22em] uppercase opacity-75">{publisher}</p>
      )}
    </div>
  )
}

export function CoverPageRenderer({
  bookId,
  bookTitle,
  bookSubtitle,
  bookAuthor,
  paragraphs,
  coverConfig,
  imageStyle,
  paperColor,
}: CoverPageRendererProps) {
  const effectiveCoverStyle = imageStyle?.applyToCover ? imageStyle : undefined
  const theme = resolveCoverTheme(coverConfig, paperColor)
  const surfaceStyle = {
    ...(theme.backgroundColor ? { backgroundColor: theme.backgroundColor } : {}),
    ...(theme.textColor ? { color: theme.textColor } : {}),
  }

  const fallbackImg = paragraphs
    .map((p) => parseImageBlock(p))
    .find((img) => Boolean(img))

  const fallbackTagline = paragraphs
    .filter((p) => !p.trim().startsWith('#') && !parseImageBlock(p))
    .map((p) => p.trim())
    .join('\n')

  const layout = coverConfig?.layout || 'imagem-central'
  const title = coverConfig?.title?.trim() || bookTitle
  const subtitle = coverConfig?.subtitle?.trim() || bookSubtitle
  const author = coverConfig?.author?.trim() || bookAuthor || 'Edição do Autor'
  const eyebrow = coverConfig?.eyebrow?.trim() || ''
  const publisher = coverConfig?.publisher?.trim() || ''
  const taglineText = coverConfig?.tagline?.trim() || fallbackTagline
  const taglineParagraphs = taglineText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

  const imageSrc = coverConfig?.imageName
    ? resolveBookAssetUrl(bookId, coverConfig.imageName)
    : fallbackImg
      ? resolveBookAssetUrl(bookId, fallbackImg.rawSrc)
      : null
  const logoSrc = coverConfig?.logoName ? resolveBookAssetUrl(bookId, coverConfig.logoName) : null
  const textTone: 'light' | 'dark' = (coverConfig?.textTone || 'light') === 'dark' ? 'dark' : 'light'

  // 1. Full-bleed ready artwork (Canva / Figma / AI cover with zero text overlay)
  if (layout === 'arte-pronta' && imageSrc) {
    return (
      <article
        style={surfaceStyle}
        className="book-page editorial-sheet relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full overflow-hidden rounded-sm border"
      >
        {effectiveCoverStyle ? (
          <EditorialImage
            src={imageSrc}
            alt={title}
            imageStyle={effectiveCoverStyle}
            disableFrame
            className="size-full object-cover"
          />
        ) : (
          <img src={imageSrc} alt={title} className="size-full object-cover" />
        )}
      </article>
    )
  }

  // 2. Full-bleed image with editorial text overlay
  if (layout === 'imagem-cheia' && imageSrc) {
    return (
      <article className="book-page editorial-sheet relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border">
        {effectiveCoverStyle ? (
          <EditorialImage
            src={imageSrc}
            alt={title}
            imageStyle={effectiveCoverStyle}
            disableFrame
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <img
            src={imageSrc}
            alt={title}
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <div
          className={cn(
            'absolute inset-0',
            COVER_OVERLAY_CLASSES[textTone][theme.overlayStrength],
          )}
        />
        <div
          className={cn(
            'relative z-10 flex h-full flex-col justify-between px-[1.4cm] py-[1.3cm] text-center font-serif',
            textTone === 'light' ? 'text-white' : 'text-stone-900',
          )}
        >
          <CoverFrameOverlay frameStyle={theme.frameStyle} />
          <div className="space-y-3 pt-4">
            {eyebrow && (
              <p className="text-[10px] font-sans tracking-[0.26em] uppercase opacity-80">
                {eyebrow}
              </p>
            )}
            <p className="text-xs tracking-[0.25em] uppercase opacity-85">{author}</p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance hyphens-none">
              {title}
            </h1>
            {subtitle && (
              <p className="mx-auto max-w-md text-lg italic opacity-90 text-balance">{subtitle}</p>
            )}
          </div>

          <div className="space-y-4 pb-1">
            {taglineParagraphs.length > 0 && (
              <div className="mx-auto max-w-md space-y-1.5 text-sm leading-relaxed opacity-90">
                {taglineParagraphs.map((line, idx) => (
                  <p key={idx}>{renderInlineMarkdown(line)}</p>
                ))}
              </div>
            )}
            <CoverFooterStamp
              logoSrc={logoSrc}
              logoSize={theme.logoSize}
              logoInvert={theme.logoInvert}
              publisher={publisher}
            />
          </div>
        </div>
      </article>
    )
  }

  // 3. Top banner image + lower editorial typography
  if (layout === 'imagem-topo' && imageSrc) {
    return (
      <article
        style={surfaceStyle}
        className="book-page editorial-sheet bg-paper text-paper-foreground relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col overflow-hidden rounded-sm border"
      >
        <CoverFrameOverlay frameStyle={theme.frameStyle} />
        <div className="h-[11.2cm] w-full shrink-0 overflow-hidden bg-muted">
          {effectiveCoverStyle ? (
            <EditorialImage
              src={imageSrc}
              alt={title}
              imageStyle={effectiveCoverStyle}
              disableFrame
              className="size-full object-cover"
            />
          ) : (
            <img src={imageSrc} alt={title} className="size-full object-cover" />
          )}
        </div>
        <div className="flex flex-1 flex-col items-center justify-between px-[1.4cm] py-[0.8cm] text-center font-serif">
          <div className="space-y-1.5">
            {eyebrow && (
              <p className="text-[10px] font-sans tracking-[0.24em] uppercase opacity-70">
                {eyebrow}
              </p>
            )}
            <h1 className="text-3xl font-semibold tracking-tight text-balance hyphens-none">
              {title}
            </h1>
            {subtitle && <p className="text-base italic opacity-80 text-balance">{subtitle}</p>}
          </div>
          {taglineParagraphs.length > 0 && (
            <div className="max-w-md space-y-1 text-xs leading-relaxed opacity-75">
              {taglineParagraphs.map((line, idx) => (
                <p key={idx}>{renderInlineMarkdown(line)}</p>
              ))}
            </div>
          )}
          <div className="space-y-2">
            <p className="text-xs tracking-[0.22em] uppercase opacity-80">{author}</p>
            <CoverFooterStamp
              logoSrc={logoSrc}
              logoSize={theme.logoSize}
              logoInvert={theme.logoInvert}
              publisher={publisher}
              compact
            />
          </div>
        </div>
      </article>
    )
  }

  // 4. Typographic cover (no image)
  if (layout === 'tipografico' || !imageSrc) {
    return (
      <article
        style={surfaceStyle}
        className="book-page editorial-sheet bg-paper text-paper-foreground relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col items-center justify-between rounded-sm border px-[1.6cm] py-[1.4cm] text-center font-serif"
      >
        <CoverFrameOverlay frameStyle={theme.frameStyle} />
        <div className="pt-2">
          {eyebrow ? (
            <p className="text-[10px] font-sans tracking-[0.26em] uppercase opacity-75">
              {eyebrow}
            </p>
          ) : (
            <p className="text-xs tracking-[0.25em] uppercase opacity-80">{author}</p>
          )}
        </div>

        <div className="space-y-5">
          {eyebrow && <p className="text-xs tracking-[0.25em] uppercase opacity-80">{author}</p>}
          <h1 className="text-4xl font-semibold tracking-tight text-balance hyphens-none">
            {title}
          </h1>
          {subtitle && (
            <p className="mx-auto max-w-md text-lg italic opacity-80 text-balance">{subtitle}</p>
          )}
          <div className="mx-auto my-4 h-px w-20 bg-current/25" />
          {taglineParagraphs.length > 0 && (
            <div className="mx-auto max-w-md space-y-2 text-sm leading-relaxed opacity-80">
              {taglineParagraphs.map((line, idx) => (
                <p key={idx}>{renderInlineMarkdown(line)}</p>
              ))}
            </div>
          )}
        </div>

        <CoverFooterStamp
          logoSrc={logoSrc}
          logoSize={theme.logoSize}
          logoInvert={theme.logoInvert}
          publisher={publisher}
        />
      </article>
    )
  }

  // 5. Default: 'imagem-central' (classic framed illustration)
  return (
    <article
      style={surfaceStyle}
      className="book-page editorial-sheet bg-paper text-paper-foreground relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col items-center justify-between rounded-sm border px-[1.3cm] py-[1.05cm] text-center font-serif"
    >
      <CoverFrameOverlay frameStyle={theme.frameStyle} />
      <div className="space-y-1.5 pt-2">
        {eyebrow && (
          <p className="text-[10px] font-sans tracking-[0.24em] uppercase opacity-70">{eyebrow}</p>
        )}
        <p className="text-xs tracking-[0.25em] uppercase opacity-80">{author}</p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance hyphens-none">{title}</h1>
        {subtitle && (
          <p className="mx-auto max-w-md text-base italic opacity-80 text-balance">{subtitle}</p>
        )}
      </div>

      <div className="my-2.5 flex min-h-0 flex-1 items-center justify-center">
        {effectiveCoverStyle ? (
          <EditorialImage
            src={imageSrc}
            alt={title}
            imageStyle={effectiveCoverStyle}
            className="max-h-[10.4cm] w-auto object-contain shadow-xs"
          />
        ) : (
          <img
            src={imageSrc}
            alt={title}
            className="max-h-[10.4cm] w-auto rounded-md object-contain shadow-xs"
          />
        )}
      </div>

      <div className="space-y-2 pb-1">
        {taglineParagraphs.length > 0 && (
          <div className="max-w-md space-y-1 text-xs leading-relaxed opacity-80">
            {taglineParagraphs.map((line, idx) => (
              <p key={idx}>{renderInlineMarkdown(line)}</p>
            ))}
          </div>
        )}
        <CoverFooterStamp
          logoSrc={logoSrc}
          logoSize={theme.logoSize}
          logoInvert={theme.logoInvert}
          publisher={publisher}
          compact
        />
      </div>
    </article>
  )
}
