export interface CollectionTomeSummary {
  id: string
  order: number
  label?: string
  title: string
  subtitle?: string
  updatedAt: string
  chapterCount: number
  totalWords: number
  targetWords: number
}

export interface CollectionSummary {
  id: string
  title: string
  subtitle: string
  description: string
  sharedCharacters: number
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
}
