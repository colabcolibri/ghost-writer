import { parseImageBlock, renderInlineMarkdown, resolveBookAssetUrl } from '@/lib/markdown-utils'
import { cn } from '@/lib/utils'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import type { BookCoverConfig, BookImageStyleConfig } from '@/types/book'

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
  const paperBgStyle = paperColor ? { backgroundColor: paperColor } : undefined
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
  const isLightText = (coverConfig?.textTone || 'light') === 'light'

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
            isLightText
              ? 'bg-gradient-to-b from-black/65 via-black/25 to-black/75'
              : 'bg-gradient-to-b from-white/75 via-white/30 to-white/80',
          )}
        />
        <div
          className={cn(
            'relative z-10 flex h-full flex-col justify-between px-[1.4cm] py-[1.4cm] text-center font-serif',
            isLightText ? 'text-white' : 'text-stone-900',
          )}
        >
          <div className="space-y-3 pt-4">
            <p className="text-xs tracking-[0.25em] uppercase opacity-85">{author}</p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance hyphens-none">{title}</h1>
            {subtitle && <p className="mx-auto max-w-md text-lg italic opacity-90 text-balance">{subtitle}</p>}
          </div>
          {taglineParagraphs.length > 0 && (
            <div className="mx-auto max-w-md space-y-2 pb-2 text-sm leading-relaxed opacity-90">
              {taglineParagraphs.map((line, idx) => (
                <p key={idx}>{renderInlineMarkdown(line)}</p>
              ))}
            </div>
          )}
        </div>
      </article>
    )
  }

  if (layout === 'imagem-topo' && imageSrc) {
    return (
      <article
        style={paperBgStyle}
        className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col overflow-hidden rounded-sm border"
      >
        <div className="h-[12.2cm] w-full shrink-0 overflow-hidden bg-muted">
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
        <div className="flex flex-1 flex-col items-center justify-between px-[1.4cm] py-[0.9cm] text-center font-serif">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="text-muted-foreground text-base italic">{subtitle}</p>}
          </div>
          {taglineParagraphs.length > 0 && (
            <div className="text-muted-foreground max-w-md space-y-1.5 text-xs leading-relaxed">
              {taglineParagraphs.map((line, idx) => (
                <p key={idx}>{renderInlineMarkdown(line)}</p>
              ))}
            </div>
          )}
          <p className="text-muted-foreground text-xs tracking-[0.22em] uppercase">{author}</p>
        </div>
      </article>
    )
  }

  if (layout === 'tipografico' || !imageSrc) {
    return (
      <article
        style={paperBgStyle}
        className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col items-center justify-center rounded-sm border px-[1.6cm] py-[1.6cm] text-center font-serif"
      >
        <div className="space-y-6">
          <p className="text-muted-foreground text-xs tracking-[0.25em] uppercase">{author}</p>
          <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="text-muted-foreground mx-auto max-w-md text-lg italic">{subtitle}</p>}
          <div className="bg-border mx-auto my-4 h-px w-20" />
          {taglineParagraphs.length > 0 && (
            <div className="text-muted-foreground mx-auto max-w-md space-y-2 text-sm leading-relaxed">
              {taglineParagraphs.map((line, idx) => (
                <p key={idx}>{renderInlineMarkdown(line)}</p>
              ))}
            </div>
          )}
        </div>
      </article>
    )
  }

  // Padrão: 'imagem-central' com imagem bem maior
  return (
    <article
      style={paperBgStyle}
      className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[21cm] w-[14.8cm] max-w-full flex-col items-center justify-between rounded-sm border px-[1.3cm] py-[1.1cm] text-center font-serif"
    >
      <div className="space-y-2 pt-2">
        <p className="text-muted-foreground text-xs tracking-[0.25em] uppercase">{author}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-muted-foreground mx-auto max-w-md text-base italic">{subtitle}</p>}
      </div>

      <div className="my-3 flex min-h-0 flex-1 items-center justify-center">
        {effectiveCoverStyle ? (
          <EditorialImage
            src={imageSrc}
            alt={title}
            imageStyle={effectiveCoverStyle}
            className="max-h-[11.2cm] w-auto object-contain shadow-xs"
          />
        ) : (
          <img
            src={imageSrc}
            alt={title}
            className="max-h-[11.2cm] w-auto rounded-md object-contain shadow-xs"
          />
        )}
      </div>

      {taglineParagraphs.length > 0 ? (
        <div className="text-muted-foreground max-w-md space-y-1.5 pb-1 text-xs leading-relaxed">
          {taglineParagraphs.map((line, idx) => (
            <p key={idx}>{renderInlineMarkdown(line)}</p>
          ))}
        </div>
      ) : (
        <div />
      )}
    </article>
  )
}
