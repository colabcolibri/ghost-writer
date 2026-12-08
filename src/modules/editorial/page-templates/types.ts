import type { BookChapter, BookPart, PageTemplateId } from '@/types/book'

export type PreviewLayoutMode = 'paginated' | 'continuous'

export interface PageTemplateProps {
  bookId: string
  bookTitle: string
  bookSubtitle: string
  bookAuthor: string
  parts: BookPart[]
  allChapters: BookChapter[]
  chapter: BookChapter
  paragraphs: string[]
  layoutMode: PreviewLayoutMode
  onSelectChapter: (chapterId: string) => void
}

export interface PageTemplateDefinition {
  id: PageTemplateId
  name: string
  description: string
  Component: React.ComponentType<PageTemplateProps>
}
