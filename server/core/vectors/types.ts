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
}
