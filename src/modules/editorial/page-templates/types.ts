import type { ReactNode } from 'react'
import type {
  BookCatalogData,
  BookChapter,
  BookCoverConfig,
  BookLayoutConfig,
  BookPart,
  PageTemplateId,
} from '@/types/book'

export type PreviewLayoutMode = 'paginated' | 'continuous'

export interface PageTemplateProps {
  bookId: string
  bookTitle: string
  bookSubtitle: string
  bookAuthor: string
  bookLanguage?: string
  parts: BookPart[]
  allChapters: BookChapter[]
  chapter: BookChapter
  paragraphs: string[]
  layoutMode: PreviewLayoutMode
  layoutConfig: BookLayoutConfig
  coverConfig?: BookCoverConfig
  catalogData?: BookCatalogData
  startPage?: number
  chapterStartPages?: Record<string, number>
  onSelectChapter: (chapterId: string) => void
  /** Optional custom asset URL resolver (used by standalone Web Reader) */
  resolveAssetUrl?: (rawSrc: string) => string
  /** When set in paginated mode, renders only this 0-based page index */
  activePageIndex?: number
  /** Reports total paginated page count whenever layout/content changes */
  onPageCountChange?: (count: number) => void
}

export interface PageChromeContext {
  bookTitle: string
  chapterTitle: string
  pageNumber: number
  /** Index of the page within the current chapter (0 = opening page of chapter) */
  pageIndex: number
  /** True when pageNumber is even (verso / left-hand page in print) */
  isEvenPage: boolean
  isToc?: boolean
}

export interface PageTemplateGeometry {
  /** Padding applied to the A5 page sheet (14.8cm x 21cm) */
  pagePaddingClass: string
  /** Exact inner text width matching 14.8cm minus horizontal padding, used for DOM measurement */
  measureWidthClass: string
  /** Vertical space reserved for TOC title header on page 1 (px) */
  tocFirstPageHeaderReservePx?: number
  /** Vertical space reserved for TOC header on continuation pages (px) */
  tocNextPageHeaderReservePx?: number
}

export interface PageTemplateStyles {
  /** Heading classes for levels 1-4 (default alignment included; overridden when block.align is set) */
  h1: string
  h1DefaultAlign: string
  h2: string
  h2DefaultAlign: string
  h3: string
  h3DefaultAlign: string
  h4: string
  h4DefaultAlign: string
  /** Optional decorative element rendered right under h1 */
  renderH1Ornament?: () => ReactNode
  /** Blockquote wrapper class */
  blockquote: string
  /** Divider (*** / ---) rendering */
  renderDivider: () => ReactNode
  /** TOC header styling */
  tocHeaderWrapperClass: string
  tocBookTitleClass: string
  tocTitleClass: string
  tocContinuedHeaderClass: string
  tocGroupHeaderClass: string
  tocItemClass: string
}

/**
 * Standardized editorial page template specification.
 *
 * To add a new editorial template:
 * 1. Add its ID to `PageTemplateId` in `src/types/book.ts`.
 * 2. Create a file in `src/modules/editorial/page-templates/templates/` exporting a `PageTemplateSpec`.
 * 3. Register it in `PAGE_TEMPLATES` in `src/modules/editorial/page-templates/index.tsx`.
 *
 * Pagination, TOC splitting, table continuation, image filters, and print geometry
 * are all handled automatically by `EditorialPageEngine` and `useBookPagination`.
 */
export type PageTemplateCategory = 'fiction' | 'nonfiction'

export interface PageTemplateSpec {
  id: PageTemplateId
  category: PageTemplateCategory
  name: string
  tagline: string
  description: string
  geometry: PageTemplateGeometry
  styles: PageTemplateStyles
  /** Running header slot rendered at the top of each page when chrome is enabled */
  renderHeader: (ctx: PageChromeContext) => ReactNode
  /** Running footer slot rendered at the bottom of each page when chrome is enabled */
  renderFooter: (ctx: PageChromeContext) => ReactNode
}

export interface PageTemplateDefinition extends PageTemplateSpec {
  Component: React.ComponentType<PageTemplateProps>
}
