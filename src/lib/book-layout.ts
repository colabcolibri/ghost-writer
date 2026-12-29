import { resolveBookLayout } from './editorial/layout'
import {
  resolveDocumentPaperColor,
  resolveDocumentParagraphTypography,
  type DocumentLayoutConfig,
  type DocumentLayoutFeatures,
} from '@ghost/ui/base'
import {
  DEFAULT_BOOK_LAYOUT,
  type BookLayoutConfig,
} from '@/types/book'

export const DEFAULT_BOOK_PAPER_COLOR = '#faf7f0'

export const BOOK_LAYOUT_FEATURES: DocumentLayoutFeatures = {
  margins: false,
  bookRules: true,
  lineWrapping: true,
  customPaperPicker: true,
}

export function resolveBookPaperColor(layoutConfig?: BookLayoutConfig | null): string {
  return resolveDocumentPaperColor(layoutConfig, DEFAULT_BOOK_PAPER_COLOR)
}

export { resolveEditorialRules } from './editorial/layout'

export function resolveParagraphTypography(layoutConfig?: BookLayoutConfig | null) {
  return resolveDocumentParagraphTypography(layoutConfig, {
    defaultAlign: 'justify',
    defaultPaperColor: DEFAULT_BOOK_PAPER_COLOR,
  })
}

export function bookLayoutToDocumentLayout(layout: BookLayoutConfig): DocumentLayoutConfig {
  const typography = resolveBookLayout(layout)
  return {
    fontFamily: typography.fontFamily,
    fontSize: typography.fontSize,
    lineHeight: typography.lineHeight,
    paragraphSpacing: typography.paragraphGap,
    firstLineIndent: typography.firstLineIndent,
    textAlign: typography.textAlign,
    textWrap: layout.textWrap,
    hyphenation: layout.hyphenation ?? DEFAULT_BOOK_LAYOUT.hyphenation ?? true,
    paperColor: resolveBookPaperColor(layout),
    editorialRules: typography.editorialRules,
  }
}

export const DEFAULT_BOOK_DOCUMENT_LAYOUT: DocumentLayoutConfig =
  bookLayoutToDocumentLayout(DEFAULT_BOOK_LAYOUT)

export function applyDocumentLayoutToBookLayout(
  next: DocumentLayoutConfig,
  prev: BookLayoutConfig,
): BookLayoutConfig {
  return {
    ...prev,
    fontFamily: next.fontFamily,
    fontSize: next.fontSize,
    lineHeight: next.lineHeight,
    paragraphGap: next.paragraphSpacing,
    firstLineIndent: next.firstLineIndent,
    textAlign: next.textAlign,
    textWrap: next.textWrap,
    hyphenation: next.hyphenation,
    paperColor: next.paperColor,
    editorialRules: next.editorialRules,
  }
}
