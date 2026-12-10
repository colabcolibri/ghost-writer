import type { EmbeddingProvider } from '../types.ts'

export type VectorModelPresetId = 'bge-m3' | 'multilingual-e5-base' | 'multilingual-e5-small'

export interface VectorModelPreset {
  id: VectorModelPresetId
  model: string
  dimensions: number
  usesE5Prefixes: boolean
}

export const VECTOR_MODEL_PRESETS: Record<VectorModelPresetId, VectorModelPreset> = {
  'bge-m3': {
    id: 'bge-m3',
    model: 'Xenova/bge-m3',
    dimensions: 1024,
    usesE5Prefixes: false,
  },
  'multilingual-e5-base': {
    id: 'multilingual-e5-base',
    model: 'Xenova/multilingual-e5-base',
    dimensions: 768,
    usesE5Prefixes: true,
  },
  'multilingual-e5-small': {
    id: 'multilingual-e5-small',
    model: 'Xenova/multilingual-e5-small',
    dimensions: 384,
    usesE5Prefixes: true,
  },
}

export const DEFAULT_VECTOR_MODEL_PRESET: VectorModelPresetId = 'bge-m3'

type FeatureExtractionExtractor = (
  inputs: string | string[],
  options?: { pooling?: 'mean' | 'cls'; normalize?: boolean },
) => Promise<{ tolist: () => number[][] }>

const extractorPromises = new Map<string, Promise<FeatureExtractionExtractor>>()

async function getExtractor(model: string): Promise<FeatureExtractionExtractor> {
  let pending = extractorPromises.get(model)
  if (!pending) {
    pending = (async () => {
      const { pipeline } = await import('@huggingface/transformers')
      const pipe = await pipeline('feature-extraction', model, { dtype: 'q8' })
      return pipe as unknown as FeatureExtractionExtractor
    })()
    extractorPromises.set(model, pending)
  }
  return pending
}

export class TransformersEmbeddingProvider implements EmbeddingProvider {
  readonly id: string
  readonly model: string
  readonly dimensions: number
  private readonly usesE5Prefixes: boolean

  constructor(presetId: VectorModelPresetId = DEFAULT_VECTOR_MODEL_PRESET) {
    const preset = VECTOR_MODEL_PRESETS[presetId] || VECTOR_MODEL_PRESETS[DEFAULT_VECTOR_MODEL_PRESET]
    this.id = `transformers:${preset.id}`
    this.model = preset.model
    this.dimensions = preset.dimensions
    this.usesE5Prefixes = preset.usesE5Prefixes
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return []
    const extractor = await getExtractor(this.model)
    const prepared = this.usesE5Prefixes ? texts.map((t) => `passage: ${t}`) : texts
    const results: number[][] = []
    const batchSize = 8
    for (let i = 0; i < prepared.length; i += batchSize) {
      const batch = prepared.slice(i, i + batchSize)
      const output = await extractor(batch, { pooling: 'mean', normalize: true })
      const vectors = output.tolist()
      results.push(...vectors)
    }
    return results
  }

  async embedQuery(text: string): Promise<number[]> {
    const extractor = await getExtractor(this.model)
    const prepared = this.usesE5Prefixes ? `query: ${text}` : text
    const output = await extractor([prepared], { pooling: 'mean', normalize: true })
    return output.tolist()[0] || []
  }
}
