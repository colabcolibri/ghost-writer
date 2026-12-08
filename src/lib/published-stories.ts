import type { BookMeta } from '@/types/book'

export interface PublishedStoryLanguage {
  code: string
  label: string
  isDefault: boolean
}

export interface PublishedCatalogItem {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  language?: string
  availableLanguages?: PublishedStoryLanguage[]
  localizedMeta?: Record<string, { title: string; subtitle: string; description: string }>
  coverImage: string | null
  chapterCount: number
  totalWords: number
  updatedAt: string
}

export interface PublishedStoryBundle {
  meta: BookMeta
  chaptersContent: Record<string, string>
  availableLanguages?: PublishedStoryLanguage[]
}

export interface PublishedStoryTranslation {
  code: string
  label: string
  title?: string
  subtitle?: string
  description?: string
  chapterTitles?: Record<string, string>
  chaptersContent: Record<string, string>
}

export async function fetchPublishedCatalog(): Promise<PublishedCatalogItem[]> {
  const res = await fetch('./published/catalog.json')
  if (!res.ok) return []
  return (await res.json()) as PublishedCatalogItem[]
}

export async function fetchPublishedStory(bookId: string): Promise<PublishedStoryBundle> {
  const res = await fetch(`./published/${encodeURIComponent(bookId)}/story.json`)
  if (!res.ok) {
    throw new Error('História não encontrada na biblioteca publicada.')
  }
  return (await res.json()) as PublishedStoryBundle
}

export async function fetchPublishedStoryTranslation(
  bookId: string,
  langCode: string,
): Promise<PublishedStoryTranslation> {
  const res = await fetch(
    `./published/${encodeURIComponent(bookId)}/translations/${encodeURIComponent(langCode)}.json`,
  )
  if (!res.ok) {
    throw new Error('Tradução da história não encontrada.')
  }
  return (await res.json()) as PublishedStoryTranslation
}

export function resolvePublishedAssetUrl(bookId: string, rawSrc: string): string {
  if (rawSrc.startsWith('http://') || rawSrc.startsWith('https://')) {
    return rawSrc
  }
  const cleanName = rawSrc.replace(/^assets\//, '')
  return `./published/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(cleanName)}`
}
