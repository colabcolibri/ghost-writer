import type { BookFontFamilyId, BookMeta } from '@/types/book'

export interface ReaderLanguageOption {
  code: string
  label: string
  isDefault: boolean
}

export interface ReaderBookManifest {
  meta: BookMeta
  totalWords: number
  chapterWordCounts: Record<string, number>
  availableLanguages: ReaderLanguageOption[]
  coverImageUrl?: string | null
  protectCopy?: boolean
}

export interface ReaderChapterPayload {
  id: string
  title: string
  content: string
  wordCount: number
  bookTitle?: string
  bookSubtitle?: string
  bookDescription?: string
}

export interface ReaderDataSource {
  readonly id: string
  loadBook(): Promise<
    | { status: 'ready'; manifest: ReaderBookManifest }
    | { status: 'locked'; bookTitle?: string; bookAuthor?: string; coverImageUrl?: string | null }
  >
  loadChapter(chapterId: string, lang?: string): Promise<ReaderChapterPayload>
  resolveAssetUrl(rawSrc: string): string
  unlock?(code: string): Promise<{ ok: boolean; error?: string }>
}

export type ReaderThemeId = 'book' | 'light' | 'sepia' | 'night'
export type ReaderMeasureId = 'compact' | 'comfortable' | 'wide'
export type ReaderFontChoice = 'book' | BookFontFamilyId
export type ReaderReadingMode = 'chapter' | 'continuous' | 'paged'

export interface ReaderBookmark {
  chapterId: string
  chapterTitle: string
  savedAt: string
}

export interface ReaderProgressState {
  chapterId: string | null
  scrollRatio: number
  completedChapters: string[]
  completedPages?: string[]
  bookmarks: ReaderBookmark[]
  theme: ReaderThemeId
  fontFamily: ReaderFontChoice
  fontSize: number
  measure: ReaderMeasureId
  readingMode: ReaderReadingMode
  lang?: string
  updatedAt: string
}
