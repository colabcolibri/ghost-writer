import type { CSSProperties } from 'react'
import type { BookLayoutConfig, BookTextAlign } from '@/types/book'

export const DEFAULT_PAPER_COLOR = '#faf7f0'

export interface PaperColorPreset {
  id: string
  labelPt: string
  labelEn: string
  hex: string
}

export const PAPER_COLOR_PRESETS: PaperColorPreset[] = [
  { id: 'pure-white', labelPt: 'Branco Puro', labelEn: 'Pure White', hex: '#ffffff' },
  { id: 'soft-ivory', labelPt: 'Marfim Suave', labelEn: 'Soft Ivory', hex: '#faf7f0' },
  { id: 'pollen', labelPt: 'Papel Pólen', labelEn: 'Pollen Cream', hex: '#f5efe2' },
  { id: 'parchment', labelPt: 'Pergaminho', labelEn: 'Parchment', hex: '#efe4ce' },
]

export function resolveBookPaperColor(layoutConfig?: BookLayoutConfig | null): string {
  const raw = layoutConfig?.paperColor?.trim()
  if (raw && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw)) {
    return raw
  }
  return DEFAULT_PAPER_COLOR
}

export interface ResolvedParagraphTypography {
  textAlign: BookTextAlign
  alignClass: 'text-justify' | 'text-left'
  hyphenation: boolean
  paperColor: string
  proseStyle: CSSProperties
}

export function resolveParagraphTypography(
  layoutConfig?: BookLayoutConfig | null,
): ResolvedParagraphTypography {
  const textAlign: BookTextAlign = layoutConfig?.textAlign === 'left' ? 'left' : 'justify'
  const hyphenation =
    layoutConfig?.hyphenation !== undefined ? Boolean(layoutConfig.hyphenation) : true
  const paperColor = resolveBookPaperColor(layoutConfig)

  const proseStyle: CSSProperties = {
    textWrap: 'pretty',
    ...(hyphenation
      ? ({
          hyphens: 'auto',
          WebkitHyphens: 'auto',
          hyphenateLimitChars: '6 3 2',
          hyphenateLimitLast: 'always',
        } as CSSProperties)
      : {
          hyphens: 'none',
          WebkitHyphens: 'none',
        }),
  }

  return {
    textAlign,
    alignClass: textAlign === 'left' ? 'text-left' : 'text-justify',
    hyphenation,
    paperColor,
    proseStyle,
  }
}
