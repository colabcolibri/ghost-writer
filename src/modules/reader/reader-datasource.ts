import { parseImageBlock } from '@/lib/markdown-utils'
import {
  fetchPublishedStory,
  fetchPublishedStoryTranslation,
  resolvePublishedAssetUrl,
  type PublishedStoryBundle,
  type PublishedStoryTranslation,
} from '@/lib/published-stories'
import { countWords } from '@/lib/text-metrics'
import type {
  ReaderBookManifest,
  ReaderChapterPayload,
  ReaderDataSource,
} from './reader-types'

function extractCoverImageUrl(
  meta: PublishedStoryBundle['meta'],
  chaptersContent: Record<string, string>,
  resolveUrl: (raw: string) => string,
): string | null {
  if (meta.coverConfig?.imageName) {
    return resolveUrl(meta.coverConfig.imageName)
  }
  const coverChapter = meta.chapters.find((c) => c.kind === 'cover')
  if (coverChapter) {
    const content = chaptersContent[coverChapter.id] || ''
    for (const block of content.split(/\n{2,}/)) {
      const parsed = parseImageBlock(block)
      if (parsed) return resolveUrl(parsed.rawSrc)
    }
  }
  return null
}

/**
 * DataSource for GW's built-in public story preview (static published/ JSON).
 */
export function createPublishedStoryDataSource(storyId: string): ReaderDataSource {
  let cachedBundle: PublishedStoryBundle | null = null
  const translationCache = new Map<string, PublishedStoryTranslation | null>()

  const resolveAssetUrl = (rawSrc: string) =>
    resolvePublishedAssetUrl(storyId, rawSrc, cachedBundle?.source || 'published')

  return {
    id: `published:${storyId}`,

    async loadBook() {
      const bundle = await fetchPublishedStory(storyId)
      cachedBundle = bundle
      const chapterWordCounts: Record<string, number> = {}
      let totalWords = 0
      for (const ch of bundle.meta.chapters) {
        const w = countWords(bundle.chaptersContent[ch.id] || '')
        chapterWordCounts[ch.id] = w
        totalWords += w
      }
      const manifest: ReaderBookManifest = {
        meta: bundle.meta,
        totalWords,
        chapterWordCounts,
        availableLanguages: bundle.availableLanguages || [
          {
            code: bundle.meta.language || 'pt-BR',
            label: bundle.meta.language || 'pt-BR',
            isDefault: true,
          },
        ],
        coverImageUrl: extractCoverImageUrl(bundle.meta, bundle.chaptersContent, resolveAssetUrl),
      }
      return { status: 'ready', manifest }
    },

    async loadChapter(chapterId: string, lang?: string): Promise<ReaderChapterPayload> {
      const bundle = cachedBundle || (await fetchPublishedStory(storyId))
      cachedBundle = bundle
      const defaultLang = bundle.meta.language || 'pt-BR'
      let tr: PublishedStoryTranslation | null = null

      if (lang && lang !== defaultLang) {
        if (translationCache.has(lang)) {
          tr = translationCache.get(lang) || null
        } else if (bundle.source === 'studio' && bundle.translations?.[lang]) {
          tr = bundle.translations[lang]
          translationCache.set(lang, tr)
        } else {
          tr = await fetchPublishedStoryTranslation(storyId, lang)
          translationCache.set(lang, tr)
        }
      }

      const chapter = bundle.meta.chapters.find((c) => c.id === chapterId)
      const content =
        (tr && tr.chaptersContent[chapterId]) || bundle.chaptersContent[chapterId] || ''
      const title =
        (tr && tr.chapterTitles?.[chapterId]) || chapter?.title || chapterId

      return {
        id: chapterId,
        title,
        content,
        wordCount: countWords(content),
        bookTitle: tr?.title || bundle.meta.title,
        bookSubtitle: tr?.subtitle || bundle.meta.subtitle,
        bookDescription: tr?.description || bundle.meta.description,
      }
    },

    resolveAssetUrl,
  }
}

/**
 * DataSource for the standalone exported Web Reader micro-server.
 * Fetches metadata separately and loads only the active chapter on demand.
 */
export function createStandaloneApiDataSource(): ReaderDataSource {
  const resolveAssetUrl = (rawSrc: string) => {
    const clean = rawSrc.trim().replace(/^\.?\/?assets\//, '')
    if (/^https?:\/\//i.test(rawSrc) || rawSrc.startsWith('data:')) return rawSrc
    return `./api/assets/${encodeURIComponent(clean)}`
  }

  return {
    id: 'standalone-api',

    async loadBook() {
      const res = await fetch('./api/book', { credentials: 'same-origin' })
      if (res.status === 401) {
        const locked = (await res.json().catch(() => ({}))) as {
          bookTitle?: string
          bookAuthor?: string
          coverImageName?: string | null
        }
        return {
          status: 'locked',
          bookTitle: locked.bookTitle,
          bookAuthor: locked.bookAuthor,
          coverImageUrl: locked.coverImageName ? resolveAssetUrl(locked.coverImageName) : null,
        }
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const data = (await res.json()) as ReaderBookManifest & { coverImageName?: string | null }
      return {
        status: 'ready',
        manifest: {
          ...data,
          coverImageUrl: data.coverImageName ? resolveAssetUrl(data.coverImageName) : null,
        },
      }
    },

    async loadChapter(chapterId: string, lang?: string): Promise<ReaderChapterPayload> {
      const qs = lang ? `?lang=${encodeURIComponent(lang)}` : ''
      const res = await fetch(`./api/chapters/${encodeURIComponent(chapterId)}${qs}`, {
        credentials: 'same-origin',
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      return (await res.json()) as ReaderChapterPayload
    },

    resolveAssetUrl,

    async unlock(code: string) {
      const res = await fetch('./api/unlock', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      if (res.ok) return { ok: true }
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      return { ok: false, error: body.error || 'Código inválido.' }
    },
  }
}
