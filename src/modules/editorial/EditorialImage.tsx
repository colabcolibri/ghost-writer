import { useId, type CSSProperties } from 'react'
import {
  buildDuotoneColorMatrix,
  getEditorialFrameClasses,
} from '@/lib/image-filter-engine'
import { cn } from '@/lib/utils'
import type { BookImageStyleConfig } from '@/types/book'

interface EditorialImageProps {
  src: string
  alt: string
  imageStyle: BookImageStyleConfig
  className?: string
  frameClassName?: string
  disableFrame?: boolean
  loading?: 'eager' | 'lazy'
}

/**
 * Renders a book illustration with optional non-destructive SVG duotone/grayscale
 * luminance mapping, contrast tuning, paper blend, and editorial border framing.
 * Embeds its own scoped <svg> <filter> so it works identically in screen preview and PDF print.
 */
export function EditorialImage({
  src,
  alt,
  imageStyle,
  className,
  frameClassName,
  disableFrame = false,
  loading = 'eager',
}: EditorialImageProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const filterId = `gw-img-filter-${rawId}`
  const matrix = buildDuotoneColorMatrix(imageStyle)
  const { frameClass, imgClass } = getEditorialFrameClasses(imageStyle)

  const filterParts: string[] = []
  if (matrix) filterParts.push(`url(#${filterId})`)
  if (imageStyle.mode !== 'none' && imageStyle.contrast !== 100) {
    filterParts.push(`contrast(${imageStyle.contrast}%)`)
  }
  const filterStyle: CSSProperties | undefined =
    filterParts.length > 0 ? { filter: filterParts.join(' ') } : undefined

  const svgFilter = matrix ? (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
    >
      <defs>
        <filter id={filterId} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={matrix} />
        </filter>
      </defs>
    </svg>
  ) : null

  if (disableFrame) {
    return (
      <>
        {svgFilter}
        <img
          src={src}
          alt={alt}
          loading={loading}
          style={filterStyle}
          className={cn(imageStyle.blendWithPaper && 'mix-blend-multiply', className)}
        />
      </>
    )
  }

  return (
    <span className={cn('relative max-w-full', frameClass, frameClassName)}>
      {svgFilter}
      <img
        src={src}
        alt={alt}
        loading={loading}
        style={filterStyle}
        className={cn('block', imgClass, className)}
      />
    </span>
  )
}
