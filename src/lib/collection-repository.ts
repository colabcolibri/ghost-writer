import type { BookKind } from '@/types/book'

export interface CollectionTomeSummary {
  bookId: string
  order: number
  label?: string
}

export interface CollectionSummary {
  id: string
  title: string
  subtitle: string
  description: string
  bookKind?: BookKind
  updatedAt: string
  sharedCharacterCount: number
  tomes: CollectionTomeSummary[]
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(body || `HTTP ${response.status} em ${url}`)
  }
  return response.json() as Promise<T>
}

export const collectionRepository = {
  async listCollections(): Promise<CollectionSummary[]> {
    const data = await requestJson<{ collections: CollectionSummary[] }>('/api/collections')
    return data.collections
  },

  async createCollection(input: {
    title: string
    subtitle?: string
    description?: string
    bookKind?: BookKind
  }): Promise<{ id: string }> {
    return requestJson<{ id: string }>('/api/collections', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async promoteBook(input: {
    bookId: string
    title: string
    subtitle?: string
    description?: string
    tomeLabel?: string
  }): Promise<{ collectionId: string; bookId: string }> {
    return requestJson<{ collectionId: string; bookId: string }>('/api/collections/promote', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async addTome(
    collectionId: string,
    input: {
      format?: 'linear' | 'interactive'
      title: string
      subtitle?: string
      author?: string
      description?: string
      targetWords?: number
      label?: string
    },
  ): Promise<{ collectionId: string; bookId: string; order: number }> {
    return requestJson<{ collectionId: string; bookId: string; order: number }>(
      `/api/collections/${encodeURIComponent(collectionId)}/tomes`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    )
  },

  async updateCollection(
    collectionId: string,
    input: { title?: string; subtitle?: string; description?: string },
  ): Promise<CollectionSummary> {
    return requestJson<CollectionSummary>(`/api/collections/${encodeURIComponent(collectionId)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  },

  async reorderBooks(collectionId: string, bookIds: string[]): Promise<CollectionSummary> {
    return requestJson<CollectionSummary>(
      `/api/collections/${encodeURIComponent(collectionId)}/order`,
      {
        method: 'PUT',
        body: JSON.stringify({ bookIds }),
      },
    )
  },

  async attachBook(
    collectionId: string,
    bookId: string,
    label?: string,
  ): Promise<{ collectionId: string; bookId: string; order: number }> {
    return requestJson<{ collectionId: string; bookId: string; order: number }>(
      `/api/collections/${encodeURIComponent(collectionId)}/attach`,
      {
        method: 'POST',
        body: JSON.stringify({ bookId, label }),
      },
    )
  },

  async detachBook(
    collectionId: string,
    bookId: string,
  ): Promise<{ bookId: string; removedEmptyCollection: boolean }> {
    return requestJson<{ bookId: string; removedEmptyCollection: boolean }>(
      `/api/collections/${encodeURIComponent(collectionId)}/detach`,
      {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      },
    )
  },
}
