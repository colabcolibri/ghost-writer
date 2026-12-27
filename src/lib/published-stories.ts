import { isShowcase } from '@/lib/edition'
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
  source?: 'published' | 'studio'
  translations?: Record<string, PublishedStoryTranslation>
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

function isJsonResponse(res: Response): boolean {
  if (!res.ok) return false
  const ct = (res.headers.get('content-type') || '').toLowerCase()
  return ct.includes('application/json')
}

export async function fetchPublishedCatalog(): Promise<PublishedCatalogItem[]> {
  const res = await fetch('./published/catalog.json')
  if (!isJsonResponse(res)) return []
  return (await res.json()) as PublishedCatalogItem[]
}

export async function fetchPublishedStory(bookId: string): Promise<PublishedStoryBundle> {
  if (isShowcase) {
    const response = await fetch(`./published/${encodeURIComponent(bookId)}/story.json`)
    if (!isJsonResponse(response)) throw new Error('História não encontrada na biblioteca publicada.')
    return { ...await response.json(), source: 'published' }
  }

  const apiRes = await fetch(`/api/books/${encodeURIComponent(bookId)}`)
  if (isJsonResponse(apiRes)) {
    const data = (await apiRes.json()) as {
      meta: BookMeta
      chaptersContent: Record<string, string>
      translations?: Record<string, PublishedStoryTranslation>
    }
    const defaultCode = data.meta.language || 'pt-BR'
    const availableLanguages: PublishedStoryLanguage[] = [
      { code: defaultCode, label: defaultCode, isDefault: true },
      ...Object.values(data.translations || {}).map((tr) => ({
        code: tr.code,
        label: tr.label || tr.code,
        isDefault: false,
      })),
    ]
    return {
      meta: data.meta,
      chaptersContent: data.chaptersContent,
      availableLanguages,
      translations: data.translations,
      source: 'studio',
    }
  }

  throw new Error('História não encontrada na biblioteca publicada.')
}

export async function fetchPublishedStoryTranslation(
  bookId: string,
  langCode: string,
): Promise<PublishedStoryTranslation> {
  const res = await fetch(
    `./published/${encodeURIComponent(bookId)}/translations/${encodeURIComponent(langCode)}.json`,
  )
  if (!isJsonResponse(res)) {
    throw new Error('Tradução da história não encontrada.')
  }
  return (await res.json()) as PublishedStoryTranslation
}

export function resolvePublishedAssetUrl(
  bookId: string,
  rawSrc: string,
  source: 'published' | 'studio' = 'published',
): string {
  if (rawSrc.startsWith('http://') || rawSrc.startsWith('https://') || rawSrc.startsWith('data:')) {
    return rawSrc
  }
  const cleanName = rawSrc.replace(/^\.?\/?assets\//, '')
  if (source === 'studio') {
    return `/api/books/${encodeURIComponent(bookId)}/assets/${cleanName.split('/').map(encodeURIComponent).join('/')}`
  }
  return `./published/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(cleanName)}`
}
