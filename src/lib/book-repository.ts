import type {
  BookAsset,
  BookBundle,
  BookIllustration,
  BookMeta,
  BookSummary,
  BookTagsData,
  CharacterProfile,
} from '@/types/book'

export interface CreateBookInput {
  title: string
  subtitle?: string
  author?: string
  description?: string
  targetWords?: number
}

export interface BookRepository {
  listBooks(): Promise<BookSummary[]>
  createBook(input: CreateBookInput): Promise<{ id: string }>
  getBook(bookId: string): Promise<BookBundle>
  saveMeta(bookId: string, meta: BookMeta): Promise<void>
  saveChapter(bookId: string, chapterId: string, content: string): Promise<void>
  deleteChapter(bookId: string, chapterId: string): Promise<void>
  saveCharacters(bookId: string, characters: CharacterProfile[]): Promise<void>
  saveTags(bookId: string, tags: BookTagsData): Promise<void>
  saveIllustrations(bookId: string, illustrations: BookIllustration[]): Promise<void>
  listAssets(bookId: string): Promise<BookAsset[]>
  uploadAsset(bookId: string, fileName: string, dataUrl: string): Promise<BookAsset>
  deleteAsset(bookId: string, fileName: string): Promise<void>
  listReferences(bookId: string): Promise<BookAsset[]>
  uploadReference(bookId: string, fileName: string, dataUrl: string): Promise<BookAsset>
  deleteReference(bookId: string, fileName: string): Promise<void>
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }))
    throw new Error(err.error || 'Falha na requisição')
  }
  return response.json() as Promise<T>
}

export const bookRepository: BookRepository = {
  async listBooks() {
    const data = await requestJson<{ books: BookSummary[] }>('/api/books')
    return data.books
  },
  async createBook(input) {
    return requestJson<{ id: string }>('/api/books', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  async getBook(bookId) {
    return requestJson<BookBundle>(`/api/books/${encodeURIComponent(bookId)}`)
  },
  async saveMeta(bookId, meta) {
    await requestJson(`/api/books/${encodeURIComponent(bookId)}/meta`, {
      method: 'PUT',
      body: JSON.stringify(meta),
    })
  },
  async saveChapter(bookId, chapterId, content) {
    await requestJson(
      `/api/books/${encodeURIComponent(bookId)}/chapters/${encodeURIComponent(chapterId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ content }),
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
    const data = await requestJson<{ assets: BookAsset[] }>(
      `/api/books/${encodeURIComponent(bookId)}/assets`,
    )
    return data.assets
  },
  async uploadAsset(bookId, fileName, dataUrl) {
    return requestJson<BookAsset>(`/api/books/${encodeURIComponent(bookId)}/assets`, {
      method: 'POST',
      body: JSON.stringify({ fileName, dataUrl }),
    })
  },
  async deleteAsset(bookId, fileName) {
    await requestJson(
      `/api/books/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(fileName)}`,
      { method: 'DELETE' },
    )
  },
  async listReferences(bookId) {
    const data = await requestJson<{ assets: BookAsset[] }>(
      `/api/books/${encodeURIComponent(bookId)}/references`,
    )
    return data.assets
  },
  async uploadReference(bookId, fileName, dataUrl) {
    return requestJson<BookAsset>(`/api/books/${encodeURIComponent(bookId)}/references`, {
      method: 'POST',
      body: JSON.stringify({ fileName, dataUrl }),
    })
  },
  async deleteReference(bookId, fileName) {
    await requestJson(
      `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(fileName)}`,
      { method: 'DELETE' },
    )
  },
}
