import {
  resolveDocumentEditorialRules,
  resolveDocumentPaperColor,
  resolveDocumentParagraphTypography,
  type DocumentLayoutConfig,
  type DocumentLayoutFeatures,
} from '@ghost/ui/base'
import {
  DEFAULT_BOOK_LAYOUT,
  DEFAULT_EDITORIAL_RULES,
  type BookEditorialRules,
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

export function resolveEditorialRules(
  layoutConfig?: BookLayoutConfig | null,
): Required<BookEditorialRules> {
  return resolveDocumentEditorialRules(layoutConfig, DEFAULT_EDITORIAL_RULES)
}

export function resolveParagraphTypography(layoutConfig?: BookLayoutConfig | null) {
  return resolveDocumentParagraphTypography(layoutConfig, {
    defaultAlign: 'justify',
    defaultPaperColor: DEFAULT_BOOK_PAPER_COLOR,
  })
}

export function bookLayoutToDocumentLayout(layout: BookLayoutConfig): DocumentLayoutConfig {
  return {
    fontFamily: layout.fontFamily ?? DEFAULT_BOOK_LAYOUT.fontFamily ?? 'newsreader',
    fontSize: layout.fontSize ?? DEFAULT_BOOK_LAYOUT.fontSize,
    lineHeight: layout.lineHeight ?? DEFAULT_BOOK_LAYOUT.lineHeight,
    paragraphSpacing: layout.paragraphGap ?? DEFAULT_BOOK_LAYOUT.paragraphGap,
    firstLineIndent: layout.firstLineIndent ?? DEFAULT_BOOK_LAYOUT.firstLineIndent,
    textAlign: layout.textAlign ?? DEFAULT_BOOK_LAYOUT.textAlign ?? 'justify',
    textWrap: layout.textWrap,
    hyphenation: layout.hyphenation ?? DEFAULT_BOOK_LAYOUT.hyphenation ?? true,
    paperColor: resolveBookPaperColor(layout),
    editorialRules: resolveEditorialRules(layout),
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
