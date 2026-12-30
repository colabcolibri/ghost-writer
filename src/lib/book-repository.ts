import { libraryUrl, imageUrl, type LibraryTarget } from './library-target'
import {withBookStructure} from './book-structure'
import { isShowcase } from '@/lib/edition'
import { markStaticPublishedBook } from '@/lib/markdown-utils'
import type {
  BookAsset,
  BookBundle,
  BookIllustration,
  BookKind,
  BookMeta,
  BookSummary,
  BookTagsData,
  CharacterProfile,
} from '@/types/book'

export interface CreateBookInput {
  format?: 'linear' | 'interactive'
  adaptFrom?: string
  title: string
  subtitle?: string
  author?: string
  description?: string
  bookKind?: BookKind
  targetWords?: number
}

export interface GwAppConfig {
  booksDir?: string
  defaultAuthor?: string
  defaultTargetWords?: number
  vectorModelPreset?: 'bge-m3' | 'multilingual-e5-base' | 'multilingual-e5-small'
}

export interface StudioRuntimeConfig {
  booksRoot: string | null
  defaultBooksRoot?: string
  envOverride?: boolean
  config: GwAppConfig
}

export interface BookHistoryEntry {
  hash: string
  shortHash: string
  date: string
  message: string
}

export interface BookRepository {
  getConfig(): Promise<StudioRuntimeConfig>
  saveConfig(config: GwAppConfig): Promise<StudioRuntimeConfig>
  pickFolder(): Promise<{ path: string | null; unsupported?: boolean }>
  getHistory(bookId: string): Promise<{
    scope: 'book' | 'collection'
    entries: BookHistoryEntry[]
    workingChanges?: { dirtyCount: number; diff: string }
  }>
  createSnapshot(bookId: string, message: string): Promise<{ committed: boolean; hash?: string }>
  getHistoryDiff(
    bookId: string,
    fromRef: string,
    toRef?: string,
    filePath?: string,
  ): Promise<{ diff: string }>
  restoreHistory(bookId: string, ref: string, filePath?: string): Promise<{ ok: boolean }>
  listBooks(): Promise<BookSummary[]>
  createBook(input: CreateBookInput): Promise<{ id: string }>
  deleteBook(bookId: string): Promise<void>
  getBook(bookId: string): Promise<BookBundle>
  saveMeta(bookId: string, meta: BookMeta): Promise<void>
  saveChapter(bookId: string, chapterId: string, content: string, base?: string): Promise<void>
  deleteChapter(bookId: string, chapterId: string): Promise<void>
  saveCharacters(bookId: string, characters: CharacterProfile[]): Promise<void>
  saveTags(bookId: string, tags: BookTagsData): Promise<void>
  saveIllustrations(bookId: string, illustrations: BookIllustration[]): Promise<void>
  listAssets(bookId: string): Promise<BookAsset[]>
  uploadAsset(bookId: string, fileName: string, dataUrl: string): Promise<BookAsset>
  deleteAsset(bookId: string, fileName: string): Promise<void>
  listReferences(bookId: LibraryTarget): Promise<BookAsset[]>
  uploadReference(bookId: string, fileName: string, dataUrl: string): Promise<BookAsset>
  deleteReference(bookId: string, fileName: string): Promise<void>
}

export class ChapterConflict extends Error {
  current: string
  constructor(current: string) {
    super('Chapter revision changed')
    this.current = current
  }
}

async function revisionOf(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const contentType = response.headers.get('content-type') || ''
  if (!response.ok || !contentType.includes('application/json')) {
    const err = await response.json().catch(() => ({ error: response.statusText }))
    if (response.status === 409 && typeof err.current === 'string') throw new ChapterConflict(err.current)
    throw new Error(err.error || 'Falha na requisição')
  }
  const data = await response.json()
  if (typeof data?.gitWarning === 'string' && typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('writer:git-warning', {detail:data.gitWarning}))
  return data as T
}

async function fetchStaticCatalogFallback(): Promise<BookSummary[]> {
  const res = await fetch('./published/catalog.json')
  if (!res.ok) return []
  const items = (await res.json()) as Array<{
    id: string
    title: string
    subtitle: string
    author: string
    description: string
    chapterCount: number
    totalWords: number
    updatedAt: string
  }>
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    subtitle: item.subtitle,
    author: item.author,
    description: item.description,
    targetWords: 0,
    updatedAt: item.updatedAt,
    chapterCount: item.chapterCount,
    characterCount: 0,
    totalWords: item.totalWords,
  }))
}

async function fetchStaticBundleFallback(bookId: string): Promise<
  BookBundle & { assets?: BookAsset[] }
> {
  const res = await fetch(`./published/${encodeURIComponent(bookId)}/story.json`)
  if (!res.ok) throw new Error('Livro não encontrado')
  markStaticPublishedBook(bookId)
  const data = (await res.json()) as BookBundle & { assets?: BookAsset[] }
  return {
    meta: withBookStructure(data.meta),
    characters: data.characters || [],
    tags: data.tags || { categories: [], marks: [] },
    illustrations: data.illustrations || [],
    chaptersContent: data.chaptersContent || {},
    assets: data.assets || [],
  }
}

export const bookRepository: BookRepository = {
  async getConfig() {
    try {
      return await requestJson<StudioRuntimeConfig>('/api/books/config')
    } catch {
      return { booksRoot: null, config: {} }
    }
  },
  async saveConfig(config) {
    return requestJson<StudioRuntimeConfig>('/api/books/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    })
  },
  async pickFolder() {
    try {
      return await requestJson<{ path: string | null; unsupported?: boolean }>(
        '/api/books/pick-folder',
        { method: 'POST' },
      )
    } catch {
      return { path: null, unsupported: true }
    }
  },
  async getHistory(bookId) {
    return requestJson<{
      scope: 'book' | 'collection'
      entries: BookHistoryEntry[]
      workingChanges?: { dirtyCount: number; diff: string }
    }>(`/api/books/${encodeURIComponent(bookId)}/history`)
  },
  async createSnapshot(bookId, message) {
    return requestJson<{ committed: boolean; hash?: string }>(
      `/api/books/${encodeURIComponent(bookId)}/history/snapshot`,
      { method: 'POST', body: JSON.stringify({ message }) },
    )
  },
  async getHistoryDiff(bookId, fromRef, toRef, filePath) {
    const params = new URLSearchParams({ from: fromRef })
    if (toRef) params.set('to', toRef)
    if (filePath) params.set('file', filePath)
    return requestJson<{ diff: string }>(
      `/api/books/${encodeURIComponent(bookId)}/history/diff?${params.toString()}`,
    )
  },
  async restoreHistory(bookId, ref, filePath) {
    return requestJson<{ ok: boolean }>(
      `/api/books/${encodeURIComponent(bookId)}/history/restore`,
      { method: 'POST', body: JSON.stringify({ ref, filePath }) },
    )
  },
  async listBooks() {
    if (isShowcase) return fetchStaticCatalogFallback()
    return (await requestJson<{ books: BookSummary[] }>('/api/books')).books
  },
  async createBook(input) {
    return requestJson<{ id: string }>('/api/books', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  async deleteBook(bookId) {
    // An older API's DELETE is irreversible. Only issue the explicit trash operation.
    await requestJson('/api/recovery/trash', { method: 'POST', body: JSON.stringify({ id: bookId }) })
  },
  async getBook(bookId) {
    if (isShowcase) return fetchStaticBundleFallback(bookId)
    const data=await requestJson<BookBundle>(`/api/books/${encodeURIComponent(bookId)}`)
    return {...data,meta:withBookStructure(data.meta)}
  },
  async saveMeta(bookId, meta) {
    await requestJson(`/api/books/${encodeURIComponent(bookId)}/meta`, {
      method: 'PUT',
      body: JSON.stringify(meta),
    })
  },
  async saveChapter(bookId, chapterId, content, base) {
    await requestJson(
      `/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ content, expectedRevision: base === undefined ? undefined : await revisionOf(base) }),
      },
    )
  },
  async deleteChapter(bookId, chapterId) {
    await requestJson(
      `/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}`,
      { method: 'DELETE' },
    )
  },
  async saveCharacters(bookId, characters) {
    await requestJson(`/api/books/${encodeURIComponent(bookId)}/characters`, {
      method: 'PUT',
      body: JSON.stringify(characters),
    })
  },
  async saveTags(bookId, tags) {
    await requestJson(`/api/books/${encodeURIComponent(bookId)}/tags`, {
      method: 'PUT',
      body: JSON.stringify(tags),
    })
  },
  async saveIllustrations(bookId, illustrations) {
    await requestJson(`/api/books/${encodeURIComponent(bookId)}/illustrations`, {
      method: 'PUT',
      body: JSON.stringify(illustrations),
    })
  },
  async listAssets(bookId) {
    if (isShowcase) return (await fetchStaticBundleFallback(bookId)).assets || []
    const { assets } = await requestJson<{ assets: BookAsset[] }>(
      `/api/books/${encodeURIComponent(bookId)}/assets`,
    )
    return assets
  },
  async uploadAsset(bookId, fileName, dataUrl) {
    return requestJson<BookAsset>(`/api/books/${encodeURIComponent(bookId)}/assets`, {
      method: 'POST',
      body: JSON.stringify({ fileName, dataUrl }),
    })
  },
  async deleteAsset(bookId, fileName) {
    await requestJson(
      imageUrl(bookId, 'assets', fileName),
      { method: 'DELETE' },
    )
  },
  async listReferences(bookId) {
    try {
      const data = await requestJson<{ assets: BookAsset[] }>(
        libraryUrl(bookId) + '/references',
      )
      return data.assets
    } catch {
      return []
    }
  },
  async uploadReference(bookId, fileName, dataUrl) {
    return requestJson<BookAsset>(libraryUrl(bookId) + '/references', {
      method: 'POST',
      body: JSON.stringify({ fileName, dataUrl }),
    })
  },
  async deleteReference(bookId, fileName) {
    await requestJson(
      imageUrl(bookId, 'references', fileName),
      { method: 'DELETE' },
    )
  },
}
