import type {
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
  startPage?: number
  chapterStartPages?: Record<string, number>
  onSelectChapter: (chapterId: string) => void
}

export interface PageTemplateDefinition {
  id: PageTemplateId
  name: string
  description: string
  Component: React.ComponentType<PageTemplateProps>
}
