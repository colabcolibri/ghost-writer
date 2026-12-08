export type ChapterStatus = 'ideia' | 'rascunho' | 'revisao' | 'pronto'
export type ChapterKind = 'cover' | 'toc' | 'frontmatter' | 'chapter' | 'backmatter'
export type PageTemplateId = 'editorial-classico'

export interface BookPart {
  id: string
  title: string
  order: number
}

export interface BookChapter {
  id: string
  partId: string
  kind?: ChapterKind
  title: string
  status: ChapterStatus
  order: number
  file: string
}

export interface BookMeta {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  targetWords: number
  pageTemplate?: PageTemplateId
  createdAt: string
  updatedAt: string
  parts: BookPart[]
  chapters: BookChapter[]
}

export interface BookSummary {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  targetWords: number
  updatedAt: string
  chapterCount: number
  characterCount: number
  totalWords: number
}

export interface CharacterProfile {
  id: string
  name: string
  aliases: string[]
  excludeContexts?: string[]
  caseSensitive?: boolean
  role: string
  color: string
  summary: string
  traits: string
  notes: string
}

export interface IgnoredMention {
  id: string
  chapterId: string
  characterId: string
  snippet: string
}

export interface TagCategory {
  id: string
  name: string
  color: string
  description: string
}

export interface PassageMark {
  id: string
  chapterId: string
  categoryId: string
  quote: string
  note: string
  createdAt: string
}

export interface BookTagsData {
  categories: TagCategory[]
  marks: PassageMark[]
  ignoredMentions?: IgnoredMention[]
}

export interface BookBundle {
  meta: BookMeta
  characters: CharacterProfile[]
  tags: BookTagsData
  chaptersContent: Record<string, string>
}

export interface CharacterMentionMatch {
  characterId: string
  matchedText: string
  start: number
  end: number
}

export interface CharacterOccurrenceDetail {
  id: string
  chapterId: string
  chapterTitle: string
  paragraphIndex: number
  matchedText: string
  before: string
  after: string
  snippet: string
}

export interface CharacterChapterPresence {
  chapterId: string
  chapterTitle: string
  count: number
  occurrences: CharacterOccurrenceDetail[]
}

export interface CharacterMapEntry {
  character: CharacterProfile
  totalMentions: number
  chapters: CharacterChapterPresence[]
}
