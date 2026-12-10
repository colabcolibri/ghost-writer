export type VectorSourceType = 'chapter' | 'concept' | 'knowledge'

export interface VectorChunk {
  id: string
  bookId: string
  sourceType: VectorSourceType
  sourceId: string
  heading?: string
  text: string
  contentHash: string
  embedding?: number[]
  model?: string
  updatedAt: string
}

export interface VectorIndexFile {
  version: 1
  bookKind: 'nonfiction'
  model?: string
  dimensions?: number
  updatedAt: string
  chunks: VectorChunk[]
}

export interface VectorSearchOptions {
  topK?: number
  minScore?: number
  sourceTypes?: VectorSourceType[]
}

export interface VectorSearchHit {
  chunk: VectorChunk
  score: number
}

/**
 * Pluggable embedding provider contract (model decision deferred).
 * Implementations can wrap OpenAI, Gemini, Ollama, or local transformers.
 */
export interface EmbeddingProvider {
  readonly id: string
  readonly model: string
  readonly dimensions: number
  embed(texts: string[]): Promise<number[][]>
  embedQuery?(text: string): Promise<number[]>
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
  sourceType: VectorSourceType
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

export interface VectorActiveJob {
  running: boolean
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
  staleCount: number
  activeJob?: VectorActiveJob
  bySourceType: Record<VectorSourceType, number>
  conceptCoverage: VectorConceptCoverageHit[]
  uncoveredConcepts: VectorUncoveredConcept[]
  redundancies: VectorRedundancyPair[]
  chunks: VectorChunkSummary[]
}
