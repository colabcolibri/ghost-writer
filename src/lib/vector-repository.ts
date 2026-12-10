export interface VectorConceptCoverageHit {
  conceptId: string
  conceptName: string
  chapterId: string
  heading?: string
  score: number
}

export interface VectorRedundancyPair {
  sourceChapterId: string
  sourceHeading?: string
  sourceSnippet: string
  targetChapterId: string
  targetHeading?: string
  targetSnippet: string
  score: number
}

export interface VectorAnalysisReport {
  indexed: boolean
  model?: string
  dimensions?: number
  updatedAt?: string
  chunkCount: number
  bySourceType: {
    chapter: number
    concept: number
    knowledge: number
  }
  conceptCoverage: VectorConceptCoverageHit[]
  redundancies: VectorRedundancyPair[]
}

export interface VectorSearchHit {
  chunk: {
    id: string
    sourceType: 'chapter' | 'concept' | 'knowledge'
    sourceId: string
    heading?: string
    text: string
  }
  score: number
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

export const vectorRepository = {
  getAnalysis(bookId: string): Promise<VectorAnalysisReport> {
    return requestJson<VectorAnalysisReport>(`/api/books/${encodeURIComponent(bookId)}/vectors`)
  },
  syncIndex(bookId: string): Promise<VectorAnalysisReport> {
    return requestJson<VectorAnalysisReport>(
      `/api/books/${encodeURIComponent(bookId)}/vectors/sync`,
      { method: 'POST', body: JSON.stringify({ presetId: 'bge-m3' }) },
    )
  },
  search(bookId: string, query: string, topK = 8): Promise<{ hits: VectorSearchHit[] }> {
    return requestJson<{ hits: VectorSearchHit[] }>(
      `/api/books/${encodeURIComponent(bookId)}/vectors/search`,
      { method: 'POST', body: JSON.stringify({ query, topK }) },
    )
  },
}
