import type { CSSProperties } from 'react'
import type { BookLayoutConfig, BookTextAlign } from '@/types/book'

export interface ResolvedParagraphTypography {
  textAlign: BookTextAlign
  alignClass: 'text-justify' | 'text-left'
  hyphenation: boolean
  proseStyle: CSSProperties
}

export function resolveParagraphTypography(
  layoutConfig?: BookLayoutConfig | null,
): ResolvedParagraphTypography {
  const textAlign: BookTextAlign = layoutConfig?.textAlign === 'left' ? 'left' : 'justify'
  const hyphenation =
    layoutConfig?.hyphenation !== undefined ? Boolean(layoutConfig.hyphenation) : true

  const proseStyle: CSSProperties = {
    textWrap: 'pretty',
    ...(hyphenation
      ? {
          hyphens: 'auto',
          WebkitHyphens: 'auto',
        }
      : {
          hyphens: 'none',
          WebkitHyphens: 'none',
        }),
  }

  return {
    textAlign,
    alignClass: textAlign === 'left' ? 'text-left' : 'text-justify',
    hyphenation,
    proseStyle,
  }
}
