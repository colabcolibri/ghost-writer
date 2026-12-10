import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type {
  EmbeddingProvider,
  VectorChunk,
  VectorIndexFile,
  VectorSearchHit,
  VectorSearchOptions,
  VectorSourceType,
} from './types.ts'

const INDEX_DIR = '.index'
const INDEX_FILE = 'vectors.json'

export function sha256(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16)
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  return denom > 0 ? dot / denom : 0
}

function cleanMarkdownForEmbedding(raw: string): string {
  return raw
    .replace(/\[(?:center|left|right)\]/gi, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt: string) => {
      const cleanAlt = alt.trim()
      return cleanAlt ? `[Imagem: ${cleanAlt}]` : ''
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function splitLongParagraphBySentences(paragraph: string, maxChars: number): string[] {
  if (paragraph.length <= maxChars) return [paragraph]
  const sentences = paragraph.split(/(?<=[.!?…])\s+/)
  const parts: string[] = []
  let current = ''
  for (const sentence of sentences) {
    if (current && current.length + 1 + sentence.length > maxChars) {
      parts.push(current.trim())
      current = sentence
    } else {
      current = current ? `${current} ${sentence}` : sentence
    }
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

function extractTrailingOverlap(text: string, targetChars: number): string {
  if (targetChars <= 0 || text.length <= targetChars) return ''
  const tail = text.slice(-targetChars * 1.6)
  const sentences = tail.split(/(?<=[.!?…])\s+/).filter(Boolean)
  if (sentences.length > 1) {
    let acc = ''
    for (let i = sentences.length - 1; i >= 0; i -= 1) {
      const candidate = acc ? `${sentences[i]} ${acc}` : sentences[i]
      if (candidate.length > targetChars && acc) break
      acc = candidate
    }
    return acc.trim()
  }
  // Fallback: snap to word boundary so we never cut a word in half
  const rawSlice = tail.slice(-targetChars)
  const firstSpace = rawSlice.indexOf(' ')
  return (firstSpace > 0 ? rawSlice.slice(firstSpace + 1) : rawSlice).trim()
}

/**
 * Splits markdown content into section-, paragraph-, and sentence-aware chunks
 * (~800 new chars + ~200-char sentence overlap = 1000 chars max per chunk).
 */
export function chunkMarkdownBySection(
  bookId: string,
  sourceType: VectorSourceType,
  sourceId: string,
  content: string,
  maxChars = 1000,
  overlapChars = 200,
): VectorChunk[] {
  const lines = content.split(/\r?\n/)
  const sections: Array<{ heading: string; body: string }> = []
  let currentHeading = ''
  let bodyLines: string[] = []

  const pushSection = () => {
    const cleaned = cleanMarkdownForEmbedding(bodyLines.join('\n'))
    bodyLines = []
    if (cleaned) {
      sections.push({ heading: currentHeading, body: cleaned })
    }
  }

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/)
    if (headingMatch) {
      pushSection()
      currentHeading = headingMatch[1].trim()
      continue
    }
    bodyLines.push(line)
  }
  pushSection()

  const chunks: VectorChunk[] = []
  let partIdx = 0

  for (const section of sections) {
    const unitLimit = Math.max(300, maxChars - overlapChars)
    const units = section.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .flatMap((p) => splitLongParagraphBySentences(p, unitLimit))

    let buffer = ''
    const flushChunk = (withOverlap: boolean) => {
      const text = buffer.trim()
      if (!text) return
      partIdx += 1
      chunks.push({
        id: `${sourceType}:${sourceId}:${partIdx}`,
        bookId,
        sourceType,
        sourceId,
        ...(section.heading ? { heading: section.heading } : {}),
        text,
        contentHash: sha256(`${section.heading}\n${text}`),
        updatedAt: new Date().toISOString(),
      })
      buffer = withOverlap ? extractTrailingOverlap(text, overlapChars) : ''
    }

    for (const unit of units) {
      if (buffer && buffer.length + 2 + unit.length > maxChars) {
        flushChunk(true)
      }
      buffer = buffer ? `${buffer}\n\n${unit}` : unit
    }
    flushChunk(false)
  }

  return chunks
}

export class LocalVectorStore {
  private readonly indexPath: string

  constructor(bookDir: string) {
    this.indexPath = path.join(bookDir, INDEX_DIR, INDEX_FILE)
  }

  async load(): Promise<VectorIndexFile> {
    try {
      const raw = await fs.readFile(this.indexPath, 'utf8')
      const parsed = JSON.parse(raw) as VectorIndexFile
      if (parsed && Array.isArray(parsed.chunks)) return parsed
    } catch {
      // Index not created yet
    }
    return {
      version: 1,
      bookKind: 'nonfiction',
      updatedAt: new Date().toISOString(),
      chunks: [],
    }
  }

  async save(index: VectorIndexFile): Promise<void> {
    await fs.mkdir(path.dirname(this.indexPath), { recursive: true })
    await fs.writeFile(this.indexPath, JSON.stringify(index, null, 2), 'utf8')
  }

  async indexChunks(
    chunks: VectorChunk[],
    provider: EmbeddingProvider,
    onProgress?: (info: { current: number; total: number; label?: string }) => void,
  ): Promise<VectorIndexFile> {
    const index = await this.load()
    const existingById = new Map(index.chunks.map((c) => [c.id, c]))
    const nextMap = new Map<string, VectorChunk>()
    const toEmbed: VectorChunk[] = []

    for (const chunk of chunks) {
      const prev = existingById.get(chunk.id)
      if (
        prev &&
        prev.contentHash === chunk.contentHash &&
        prev.model === provider.model &&
        Array.isArray(prev.embedding)
      ) {
        nextMap.set(chunk.id, prev)
      } else {
        toEmbed.push(chunk)
      }
    }

    const batchSize = 8
    for (let i = 0; i < toEmbed.length; i += batchSize) {
      const batch = toEmbed.slice(i, i + batchSize)
      onProgress?.({
        current: i,
        total: toEmbed.length,
        label: batch[0]?.heading || batch[0]?.sourceId,
      })
      const embeddings = await provider.embed(batch.map((c) => c.text))
      batch.forEach((chunk, idx) => {
        nextMap.set(chunk.id, {
          ...chunk,
          embedding: embeddings[idx],
          model: provider.model,
          updatedAt: new Date().toISOString(),
        })
      })
      await this.save({
        version: 1,
        bookKind: 'nonfiction',
        model: provider.model,
        dimensions: provider.dimensions,
        updatedAt: new Date().toISOString(),
        chunks: Array.from(nextMap.values()),
      })
      onProgress?.({
        current: Math.min(toEmbed.length, i + batch.length),
        total: toEmbed.length,
        label: batch[batch.length - 1]?.heading || batch[batch.length - 1]?.sourceId,
      })
    }

    const nextIndex: VectorIndexFile = {
      version: 1,
      bookKind: 'nonfiction',
      model: provider.model,
      dimensions: provider.dimensions,
      updatedAt: new Date().toISOString(),
      chunks: Array.from(nextMap.values()),
    }
    await this.save(nextIndex)
    return nextIndex
  }

  async searchByVector(
    queryEmbedding: number[],
    options: VectorSearchOptions = {},
  ): Promise<VectorSearchHit[]> {
    const index = await this.load()
    const topK = options.topK ?? 8
    const minScore = options.minScore ?? 0.2
    const allowedTypes = options.sourceTypes ? new Set(options.sourceTypes) : null

    return index.chunks
      .filter(
        (chunk) =>
          Array.isArray(chunk.embedding) &&
          (!allowedTypes || allowedTypes.has(chunk.sourceType)),
      )
      .map((chunk) => ({
        chunk,
        score: cosineSimilarity(queryEmbedding, chunk.embedding!),
      }))
      .filter((hit) => hit.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
  }
}
