import type { CSSProperties } from 'react'
import {
  DEFAULT_EDITORIAL_RULES,
  type BookEditorialRules,
  type BookFontFamilyId,
  type BookLayoutConfig,
  type BookTextAlign,
} from '@/types/book'

export const DEFAULT_PAPER_COLOR = '#faf7f0'

export interface BookFontOption {
  id: BookFontFamilyId
  label: string
  categoryPt: string
  categoryEn: string
  cssFamily: string
}

export const BOOK_FONT_OPTIONS: BookFontOption[] = [
  {
    id: 'newsreader',
    label: 'Newsreader',
    categoryPt: 'Editorial Clássica',
    categoryEn: 'Classic Editorial',
    cssFamily: "'Newsreader', Georgia, serif",
  },
  {
    id: 'eb-garamond',
    label: 'EB Garamond',
    categoryPt: 'Literária Tradicional',
    categoryEn: 'Traditional Literary',
    cssFamily: "'EB Garamond', Garamond, Georgia, serif",
  },
  {
    id: 'lora',
    label: 'Lora',
    categoryPt: 'Narrativa Contemporânea',
    categoryEn: 'Contemporary Serif',
    cssFamily: "'Lora', Georgia, serif",
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    categoryPt: 'Alta Legibilidade',
    categoryEn: 'High Legibility',
    cssFamily: "'Merriweather', Georgia, serif",
  },
  {
    id: 'inter',
    label: 'Inter',
    categoryPt: 'Moderna / Não-Ficção',
    categoryEn: 'Modern / Non-Fiction',
    cssFamily: "'Inter', system-ui, sans-serif",
  },
]

export function resolveBookFontOption(layoutConfig?: BookLayoutConfig | null): BookFontOption {
  const id = layoutConfig?.fontFamily
  return BOOK_FONT_OPTIONS.find((opt) => opt.id === id) || BOOK_FONT_OPTIONS[0]
}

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

export function resolveEditorialRules(
  layoutConfig?: BookLayoutConfig | null,
): Required<BookEditorialRules> {
  const raw = layoutConfig?.editorialRules
  return {
    avoidOrphanHeadings:
      raw?.avoidOrphanHeadings !== undefined
        ? Boolean(raw.avoidOrphanHeadings)
        : DEFAULT_EDITORIAL_RULES.avoidOrphanHeadings,
    noIndentAfterHeading:
      raw?.noIndentAfterHeading !== undefined
        ? Boolean(raw.noIndentAfterHeading)
        : DEFAULT_EDITORIAL_RULES.noIndentAfterHeading,
    avoidOrphanDividers:
      raw?.avoidOrphanDividers !== undefined
        ? Boolean(raw.avoidOrphanDividers)
        : DEFAULT_EDITORIAL_RULES.avoidOrphanDividers,
    hideOpeningHeader:
      raw?.hideOpeningHeader !== undefined
        ? Boolean(raw.hideOpeningHeader)
        : DEFAULT_EDITORIAL_RULES.hideOpeningHeader,
    dropCap:
      raw?.dropCap !== undefined ? Boolean(raw.dropCap) : DEFAULT_EDITORIAL_RULES.dropCap,
    startChaptersOnOddPage:
      raw?.startChaptersOnOddPage !== undefined
        ? Boolean(raw.startChaptersOnOddPage)
        : DEFAULT_EDITORIAL_RULES.startChaptersOnOddPage,
    allowParagraphSplit:
      raw?.allowParagraphSplit !== undefined
        ? Boolean(raw.allowParagraphSplit)
        : DEFAULT_EDITORIAL_RULES.allowParagraphSplit,
  }
}

export function resolveBookPaperColor(layoutConfig?: BookLayoutConfig | null): string {
  const raw = layoutConfig?.paperColor?.trim()
  if (raw && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw)) {
    return raw
  }
  return DEFAULT_PAPER_COLOR
}

export interface ResolvedParagraphTypography {
  fontFamily: BookFontFamilyId
  fontFamilyCss: string
  textAlign: BookTextAlign
  alignClass: 'text-justify' | 'text-left'
  hyphenation: boolean
  paperColor: string
  proseStyle: CSSProperties
}

export function resolveParagraphTypography(
  layoutConfig?: BookLayoutConfig | null,
): ResolvedParagraphTypography {
  const fontOption = resolveBookFontOption(layoutConfig)
  const textAlign: BookTextAlign = layoutConfig?.textAlign === 'left' ? 'left' : 'justify'
  const hyphenation =
    layoutConfig?.hyphenation !== undefined ? Boolean(layoutConfig.hyphenation) : true
  const paperColor = resolveBookPaperColor(layoutConfig)

  const proseStyle: CSSProperties = {
    fontFamily: fontOption.cssFamily,
    textWrap: 'pretty',
    overflowWrap: 'break-word',
    ...(textAlign === 'justify'
      ? ({
          textJustify: 'inter-word',
          hangingPunctuation: 'allow-end',
        } as CSSProperties)
      : {}),
    ...(hyphenation
      ? ({
          hyphens: 'auto',
          WebkitHyphens: 'auto',
          hyphenateLimitChars: '5 2 2',
          hyphenateLimitZone: '6%',
          hyphenateLimitLast: 'always',
        } as CSSProperties)
      : {
          hyphens: 'none',
          WebkitHyphens: 'none',
        }),
  }

  return {
    fontFamily: fontOption.id,
    fontFamilyCss: fontOption.cssFamily,
    textAlign,
    alignClass: textAlign === 'left' ? 'text-left' : 'text-justify',
    hyphenation,
    paperColor,
    proseStyle,
  }
}
