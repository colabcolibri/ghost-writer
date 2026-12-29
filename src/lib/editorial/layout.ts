import {
  DOCUMENT_FONT_NAMES as printFamilies,
  DOCUMENT_TYPOGRAPHY_LIMITS,
  resolveDocumentEditorialRules,
} from '@ghost/docs'
import {
  DEFAULT_BOOK_LAYOUT,
  DEFAULT_EDITORIAL_RULES,
  type BookLayoutConfig,
} from '../../types/book.ts'

export { printFamilies }

export function resolveEditorialRules(layout?: Partial<BookLayoutConfig> | null) {
  return resolveDocumentEditorialRules(layout, DEFAULT_EDITORIAL_RULES)
}

// Match the bounds of the Writer's DocumentLayoutSettingsForm. Keep zero gap and zero indent.
export function resolveBookLayout(layout?: Partial<BookLayoutConfig> | null) {
  const bounded = (field: 'fontSize' | 'paragraphGap' | 'lineHeight' | 'firstLineIndent') => {
    const n = layout?.[field]
    const { min, max } =
      DOCUMENT_TYPOGRAPHY_LIMITS[field === 'paragraphGap' ? 'paragraphSpacing' : field]
    return typeof n === 'number' && Number.isFinite(n)
      ? Math.min(max, Math.max(min, n))
      : DEFAULT_BOOK_LAYOUT[field]
  }
  const family = layout?.fontFamily
  return {
    ...layout,
    editorialRules: resolveEditorialRules(layout),
    fontFamily:
      typeof family === 'string' && Object.hasOwn(printFamilies, family)
        ? family
        : DEFAULT_BOOK_LAYOUT.fontFamily!,
    fontSize: bounded('fontSize'),
    lineHeight: bounded('lineHeight'),
    paragraphGap: bounded('paragraphGap'),
    firstLineIndent: bounded('firstLineIndent'),
    textAlign: layout?.textAlign === 'left' ? 'left' : 'justify',
  } satisfies BookLayoutConfig
}
