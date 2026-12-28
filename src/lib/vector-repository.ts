export type VectorModelPresetId = 'bge-m3' | 'multilingual-e5-base' | 'multilingual-e5-small'

export interface VectorModelDownloadProgress {
  status: string
  file?: string
  progress?: number
  loaded?: number
  total?: number
}

export interface VectorModelStatus {
  id: VectorModelPresetId
  model: string
  dimensions: number
  cached: boolean
}

export interface VectorConceptCoverageHit {
  conceptId: string
  conceptName: string
  chapterId: string
  heading?: string
  score: number
}

export interface VectorUncoveredConcept {
  conceptId: string
  conceptName: string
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

export interface VectorChunkSummary {
  id: string
  sourceType: 'chapter' | 'concept' | 'knowledge'
  sourceId: string
  heading?: string
  preview: string
  charCount: number
  stale: boolean
  updatedAt: string
}

export interface VectorIndexProgress {
  phase: 'scanning' | 'embedding' | 'saving'
  current: number
  total: number
  label?: string
}

export interface VectorAnalysisReport {
  indexed: boolean
  model?: string
  dimensions?: number
  updatedAt?: string
  chunkCount: number
  redundancyTotal?: number
  staleCount: number
  activeJob?: {
    running: boolean
    phase: 'scanning' | 'embedding' | 'saving'
    current: number
    total: number
    label?: string
  }
  bySourceType: {
    chapter: number
    concept: number
    knowledge: number
  }
  conceptCoverage: VectorConceptCoverageHit[]
  uncoveredConcepts: VectorUncoveredConcept[]
  redundancies: VectorRedundancyPair[]
  chunks: VectorChunkSummary[]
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

const analysisClientCache = new Map<string, VectorAnalysisReport>()

export const vectorRepository = {
  getCachedAnalysis(bookId: string): VectorAnalysisReport | null {
    return analysisClientCache.get(bookId) ?? null
  },
  getModelsStatus(): Promise<{ activePreset: VectorModelPresetId; models: VectorModelStatus[] }> {
    return requestJson('/api/vectors/models')
  },
  prepareModel(presetId: VectorModelPresetId): Promise<{
    ok: true
    presetId: VectorModelPresetId
    model: string
    dimensions: number
  }> {
    return requestJson('/api/vectors/prepare', {
      method: 'POST',
      body: JSON.stringify({ presetId }),
    })
  },
  async prepareModelStream(
    presetId: VectorModelPresetId,
    onProgress: (event: VectorModelDownloadProgress) => void,
  ): Promise<void> {
    const response = await fetch(
      `/api/vectors/prepare-stream?presetId=${encodeURIComponent(presetId)}`,
    )
    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status} ao iniciar download do modelo`)
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const chunks = buffer.split('\n\n')
      buffer = chunks.pop() || ''
      for (const chunk of chunks) {
        const line = chunk
          .split('\n')
          .find((l) => l.startsWith('data: '))
          ?.slice(6)
        if (!line) continue
        const evt = JSON.parse(line) as
          | ({ type: 'progress' } & VectorModelDownloadProgress)
          | { type: 'done' }
          | { type: 'error'; message: string }
        if (evt.type === 'progress') {
          onProgress(evt)
        } else if (evt.type === 'error') {
          throw new Error(evt.message)
        }
      }
    }
  },
  async getAnalysis(bookId: string): Promise<VectorAnalysisReport> {
    const report = await requestJson<VectorAnalysisReport>(
      `/api/books/${encodeURIComponent(bookId)}/vectors`,
    )
    analysisClientCache.set(bookId, report)
    return report
  },
  async syncIndex(bookId: string, presetId?: VectorModelPresetId): Promise<VectorAnalysisReport> {
    const report = await requestJson<VectorAnalysisReport>(
      `/api/books/${encodeURIComponent(bookId)}/vectors/sync`,
      { method: 'POST', body: JSON.stringify(presetId ? { presetId } : {}) },
    )
    analysisClientCache.set(bookId, report)
    return report
  },
  async syncIndexStream(
    bookId: string,
    onProgress: (progress: VectorIndexProgress) => void,
  ): Promise<VectorAnalysisReport> {
    const response = await fetch(
      `/api/books/${encodeURIComponent(bookId)}/vectors/sync-stream`,
    )
    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status} ao indexar vetores`)
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let finalReport: VectorAnalysisReport | null = null
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const chunks = buffer.split('\n\n')
      buffer = chunks.pop() || ''
      for (const chunk of chunks) {
        const line = chunk
          .split('\n')
          .find((l) => l.startsWith('data: '))
          ?.slice(6)
        if (!line) continue
        const evt = JSON.parse(line) as
          | ({ type: 'progress' } & VectorIndexProgress)
          | { type: 'done'; report: VectorAnalysisReport }
          | { type: 'error'; message: string }
        if (evt.type === 'progress') {
          onProgress(evt)
        } else if (evt.type === 'done') {
          finalReport = evt.report
        } else if (evt.type === 'error') {
          throw new Error(evt.message)
        }
      }
    }
    if (!finalReport) {
      throw new Error("Index stream interrupted")
    }
    delete finalReport.activeJob
    analysisClientCache.set(bookId, finalReport)
    return finalReport
  },
  search(
    bookId: string,
    query: string,
    topK = 8,
    sourceTypes?: Array<'chapter' | 'concept' | 'knowledge'>,
  ): Promise<{ hits: VectorSearchHit[] }> {
    return requestJson<{ hits: VectorSearchHit[] }>(
      `/api/books/${encodeURIComponent(bookId)}/vectors/search`,
      {
        method: 'POST',
        body: JSON.stringify({
          query,
          topK,
          ...(sourceTypes && sourceTypes.length > 0 ? { sourceTypes } : {}),
        }),
      },
    )
  },
}
