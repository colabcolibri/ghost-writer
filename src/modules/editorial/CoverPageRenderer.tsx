import type { ReactNode } from 'react'
import {
  COVER_LOGO_HEIGHT_CLASS,
  COVER_OVERLAY_CLASSES,
  resolveCoverSlots,
  resolveCoverTheme,
  type ResolvedCoverSlot,
} from '@/lib/editorial-cover'
import { parseImageBlock, renderInlineMarkdown, resolveBookAssetUrl } from '@/lib/markdown-utils'
import { cn } from '@ghost/ui/base'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import type {
  BookCoverConfig,
  BookImageStyleConfig,
  CoverFrameStyle,
  CoverLogoSize,
  CoverSlotAlign,
  CoverSlotZone,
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
  resolveAssetUrl?: (rawSrc: string) => string
}

const SLOT_TEXT_ALIGN_CLASS: Record<CoverSlotAlign, string> = {
  left: 'text-left items-start',
  center: 'text-center items-center',
  right: 'text-right items-end',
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
  align = 'center',
  compact = false,
}: {
  logoSrc: string | null
  logoSize: CoverLogoSize
  logoInvert: boolean
  publisher: string
  align?: CoverSlotAlign
  compact?: boolean
}) {
  if (!logoSrc && !publisher) return null
  return (
    <div
      className={cn(
        'flex flex-col justify-center',
        SLOT_TEXT_ALIGN_CLASS[align],
        compact ? 'gap-1 pt-1' : 'gap-1.5 pt-2',
      )}
    >
      {logoSrc && (
        <img
          src={logoSrc}
          alt={publisher || 'Logo'}
          className={cn(
            'w-auto max-w-[4.5cm] object-contain',
            COVER_LOGO_HEIGHT_CLASS[logoSize],
            logoInvert && 'brightness-0 invert',
          )}
        />
      )}
      {publisher && (
        <p className="type-folio tracking-[0.22em] uppercase opacity-75">{publisher}</p>
      )}
    </div>
  )
}

function SlotWrapper({
  slot,
  children,
}: {
  slot: ResolvedCoverSlot
  children: ReactNode
}) {
  return (
    <div
      className={cn('flex w-full flex-col', SLOT_TEXT_ALIGN_CLASS[slot.align])}
      style={slot.offsetY ? { transform: `translateY(${slot.offsetY}px)` } : undefined}
    >
      {children}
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
  resolveAssetUrl,
}: CoverPageRendererProps) {
  const effectiveCoverStyle = imageStyle?.applyToCover ? imageStyle : undefined
  const theme = resolveCoverTheme(coverConfig, paperColor)
  const slots = resolveCoverSlots(coverConfig)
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

  const resolveImg = (rawSrc: string) =>
    resolveAssetUrl ? resolveAssetUrl(rawSrc) : resolveBookAssetUrl(bookId, rawSrc)

  const imageSrc = coverConfig?.imageName
    ? resolveImg(coverConfig.imageName)
    : fallbackImg
      ? resolveImg(fallbackImg.rawSrc)
      : null
  const logoSrc = coverConfig?.logoName ? resolveImg(coverConfig.logoName) : null
  const textTone: 'light' | 'dark' =
    (coverConfig?.textTone || 'light') === 'dark' ? 'dark' : 'light'

  const isCompactLayout = layout === 'imagem-topo' || layout === 'imagem-central'

  const renderBlocksForZones = (zones: CoverSlotZone[]) => {
    const matches = (zone: CoverSlotZone) => zones.includes(zone)
    const nodes: ReactNode[] = []

    if (slots.author.visible && matches(slots.author.zone) && author) {
      nodes.push(
        <SlotWrapper key="author" slot={slots.author}>
          <p className="text-xs tracking-[0.25em] uppercase opacity-85">{author}</p>
        </SlotWrapper>,
      )
    }

    if (slots.titleBlock.visible && matches(slots.titleBlock.zone)) {
      nodes.push(
        <SlotWrapper key="titleBlock" slot={slots.titleBlock}>
          <div className={cn('flex w-full flex-col space-y-2', SLOT_TEXT_ALIGN_CLASS[slots.titleBlock.align])}>
            {eyebrow && (
              <p className="font-sans type-folio tracking-[0.26em] uppercase opacity-80">
                {eyebrow}
              </p>
            )}
            <h1
              className={cn(
                'font-semibold tracking-tight text-balance hyphens-none',
                isCompactLayout ? 'text-3xl' : 'text-4xl',
              )}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                className={cn(
                  'max-w-md italic opacity-85 text-balance',
                  isCompactLayout ? 'text-base' : 'text-lg',
                )}
              >
                {subtitle}
              </p>
            )}
          </div>
        </SlotWrapper>,
      )
    }

    if (slots.tagline.visible && matches(slots.tagline.zone) && taglineParagraphs.length > 0) {
      nodes.push(
        <SlotWrapper key="tagline" slot={slots.tagline}>
          <div
            className={cn(
              'max-w-md leading-relaxed opacity-85',
              isCompactLayout ? 'space-y-1 text-xs' : 'space-y-1.5 text-sm',
            )}
          >
            {taglineParagraphs.map((line, idx) => (
              <p key={idx}>{renderInlineMarkdown(line)}</p>
            ))}
          </div>
        </SlotWrapper>,
      )
    }

    if (slots.footer.visible && matches(slots.footer.zone) && (logoSrc || publisher)) {
      nodes.push(
        <SlotWrapper key="footer" slot={slots.footer}>
          <CoverFooterStamp
            logoSrc={logoSrc}
            logoSize={theme.logoSize}
            logoInvert={theme.logoInvert}
            publisher={publisher}
            align={slots.footer.align}
            compact={isCompactLayout}
          />
        </SlotWrapper>,
      )
    }

    return nodes.length > 0 ? <div className="flex w-full flex-col gap-3">{nodes}</div> : <div />
  }

  // 1. Full-bleed layouts: 'imagem-cheia' and 'arte-pronta' (with optional selective overlays)
  if ((layout === 'imagem-cheia' || layout === 'arte-pronta') && imageSrc) {
    const scrimClass =
      layout === 'arte-pronta' && theme.overlayStrength === 'medium' && !coverConfig?.overlayStrength
        ? ''
        : COVER_OVERLAY_CLASSES[textTone][theme.overlayStrength]

    const hasAnyVisibleSlot =
      slots.author.visible ||
      slots.titleBlock.visible ||
      slots.tagline.visible ||
      slots.footer.visible

    return (
      <article data-ghost-doc-sheet="true" data-word-cover="" className="book-page editorial-sheet relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between overflow-hidden rounded-sm border">
        {effectiveCoverStyle ? (
          <EditorialImage
            src={imageSrc}
            alt={title}
            imageStyle={effectiveCoverStyle}
            disableFrame
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <img src={imageSrc} alt={title} className="absolute inset-0 size-full object-cover" />
        )}

        {scrimClass && <div className={cn('absolute inset-0', scrimClass)} />}

        {hasAnyVisibleSlot && (
          <div
            className={cn(
              'relative z-10 flex h-full flex-col justify-between px-[1.4cm] py-[1.25cm] font-serif',
              textTone === 'light' ? 'text-white' : 'text-stone-900',
            )}
          >
            <CoverFrameOverlay frameStyle={theme.frameStyle} />
            <div className="pt-2">{renderBlocksForZones(['top'])}</div>
            <div className="my-auto">{renderBlocksForZones(['middle'])}</div>
            <div className="pb-1">{renderBlocksForZones(['bottom'])}</div>
          </div>
        )}
      </article>
    )
  }

  // 2. Top banner image + lower editorial typography
  if (layout === 'imagem-topo' && imageSrc) {
    return (
      <article
        style={surfaceStyle}
        data-ghost-doc-sheet="true"
        data-word-cover=""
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
        <div className="flex flex-1 flex-col justify-between px-[1.4cm] py-[0.75cm] font-serif">
          <div>{renderBlocksForZones(['top'])}</div>
          <div>{renderBlocksForZones(['middle'])}</div>
          <div>{renderBlocksForZones(['bottom'])}</div>
        </div>
      </article>
    )
  }

  // 3. Typographic cover (no image)
  if (layout === 'tipografico' || !imageSrc) {
    return (
      <article
        style={surfaceStyle}
        data-ghost-doc-sheet="true"
        data-word-cover=""
        className="book-page editorial-sheet bg-paper text-paper-foreground relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between rounded-sm border px-[1.6cm] py-[1.4cm] font-serif"
      >
        <CoverFrameOverlay frameStyle={theme.frameStyle} />
        <div className="pt-2">{renderBlocksForZones(['top'])}</div>
        <div className="my-auto">{renderBlocksForZones(['middle'])}</div>
        <div className="pb-1">{renderBlocksForZones(['bottom'])}</div>
      </article>
    )
  }

  // 4. Default: 'imagem-central' (classic framed illustration)
  return (
    <article
      style={surfaceStyle}
      data-ghost-doc-sheet="true"
      data-word-cover=""
      className="book-page editorial-sheet bg-paper text-paper-foreground relative mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col justify-between rounded-sm border px-[1.3cm] py-[1.05cm] font-serif"
    >
      <CoverFrameOverlay frameStyle={theme.frameStyle} />
      <div className="pt-2">{renderBlocksForZones(['top'])}</div>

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

      <div className="pb-1">{renderBlocksForZones(['middle', 'bottom'])}</div>
    </article>
  )
}
