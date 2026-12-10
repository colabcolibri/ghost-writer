import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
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

export interface VectorModelProgressEvent {
  status: string
  file?: string
  progress?: number
  loaded?: number
  total?: number
}

type FeatureExtractionExtractor = (
  inputs: string | string[],
  options?: { pooling?: 'mean' | 'cls'; normalize?: boolean },
) => Promise<{ tolist: () => number[][] }>

const extractorPromises = new Map<string, Promise<FeatureExtractionExtractor>>()

async function getExtractor(
  model: string,
  onProgress?: (event: VectorModelProgressEvent) => void,
): Promise<FeatureExtractionExtractor> {
  let pending = extractorPromises.get(model)
  if (!pending) {
    console.log(`[vectors] Loading local embedding model: ${model}`)
    pending = (async () => {
      const { pipeline } = await import('@huggingface/transformers')
      const pipe = await pipeline('feature-extraction', model, {
        dtype: 'q8',
        ...(onProgress
          ? {
              progress_callback: (info: VectorModelProgressEvent) => {
                onProgress({
                  status: String(info.status || 'progress'),
                  file: info.file,
                  progress: typeof info.progress === 'number' ? info.progress : undefined,
                  loaded: typeof info.loaded === 'number' ? info.loaded : undefined,
                  total: typeof info.total === 'number' ? info.total : undefined,
                })
              },
            }
          : {}),
      })
      console.log(`[vectors] Model ready: ${model}`)
      return pipe as unknown as FeatureExtractionExtractor
    })()
    extractorPromises.set(model, pending)
    pending.catch((err) => {
      console.error(`[vectors] Failed to load model ${model}:`, err)
      extractorPromises.delete(model)
    })
  }
  return pending
}

export async function isVectorModelCached(
  presetId: VectorModelPresetId = DEFAULT_VECTOR_MODEL_PRESET,
): Promise<boolean> {
  const preset = VECTOR_MODEL_PRESETS[presetId] || VECTOR_MODEL_PRESETS[DEFAULT_VECTOR_MODEL_PRESET]
  if (extractorPromises.has(preset.model)) return true
  const cacheCandidates = [
    path.join(
      process.cwd(),
      'node_modules',
      '@huggingface',
      'transformers',
      '.cache',
      preset.model,
      'onnx',
      'model_quantized.onnx',
    ),
    path.join(
      os.homedir(),
      '.cache',
      'huggingface',
      'hub',
      `models--${preset.model.replace('/', '--')}`,
    ),
  ]
  for (const target of cacheCandidates) {
    try {
      await fs.access(target)
      return true
    } catch {
      // check next candidate
    }
  }
  return false
}

export async function prepareVectorModel(
  presetId: VectorModelPresetId = DEFAULT_VECTOR_MODEL_PRESET,
  onProgress?: (event: VectorModelProgressEvent) => void,
): Promise<{ ok: true; presetId: VectorModelPresetId; model: string; dimensions: number }> {
  const preset = VECTOR_MODEL_PRESETS[presetId] || VECTOR_MODEL_PRESETS[DEFAULT_VECTOR_MODEL_PRESET]
  await getExtractor(preset.model, onProgress)
  return {
    ok: true,
    presetId: preset.id,
    model: preset.model,
    dimensions: preset.dimensions,
  }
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
