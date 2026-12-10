import fs from 'node:fs/promises'
import path from 'node:path'
import {
  readEntitiesFromDir,
  readJson,
  resolveBookLocation,
  type BookMetaFile,
} from '../book-service.ts'
import {
  DEFAULT_VECTOR_MODEL_PRESET,
  TransformersEmbeddingProvider,
  type VectorModelPresetId,
} from './providers/transformers-provider.ts'
import type {
  VectorAnalysisReport,
  VectorChunk,
  VectorConceptCoverageHit,
  VectorRedundancyPair,
  VectorSearchHit,
  VectorSearchOptions,
} from './types.ts'
import {
  chunkMarkdownBySection,
  cosineSimilarity,
  LocalVectorStore,
  sha256,
} from './vector-store.ts'

async function collectKnowledgeTextFiles(dir: string, rootDir: string): Promise<Array<{ relPath: string; content: string }>> {
  const results: Array<{ relPath: string; content: string }> = []
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return results
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...(await collectKnowledgeTextFiles(full, rootDir)))
      continue
    }
    if (!entry.isFile()) continue
    const ext = path.extname(entry.name).toLowerCase()
    if (!['.md', '.txt', '.markdown'].includes(ext)) continue
    try {
      const content = await fs.readFile(full, 'utf8')
      const relPath = path.relative(rootDir, full).split(path.sep).join('/')
      results.push({ relPath, content })
    } catch {
      // ignore unreadable file
    }
  }
  return results
}

function formatConceptChunkText(c: Record<string, unknown>): string {
  const parts = [
    String(c.name || ''),
    c.role ? `Papel: ${String(c.role)}` : '',
    c.summary ? `Resumo: ${String(c.summary)}` : '',
    c.definition ? `Definição: ${String(c.definition)}` : '',
    c.applicationSteps ? `Aplicação: ${String(c.applicationSteps)}` : '',
    c.commonPitfalls ? `Armadilhas: ${String(c.commonPitfalls)}` : '',
  ]
  return parts.filter(Boolean).join('\n')
}

export async function syncBookVectorIndex(
  booksRoot: string,
  bookId: string,
  presetId: VectorModelPresetId = DEFAULT_VECTOR_MODEL_PRESET,
): Promise<VectorAnalysisReport> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const meta = await readJson<BookMetaFile | null>(path.join(loc.bookDir, 'book.json'), null)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)
  if (meta.bookKind !== 'nonfiction') {
    throw new Error('O índice vetorial está habilitado apenas para livros de Não-Ficção.')
  }

  const chunks: VectorChunk[] = []

  // 1. Chapters
  for (const ch of meta.chapters) {
    try {
      const content = await fs.readFile(path.join(loc.bookDir, ch.file), 'utf8')
      chunks.push(...chunkMarkdownBySection(bookId, 'chapter', ch.id, content))
    } catch {
      // chapter file may not exist yet
    }
  }

  // 2. Concepts, practices & cases
  const entities = await readEntitiesFromDir(loc.bookDir, 'nonfiction')
  for (const entity of entities) {
    const id = String(entity.id || '')
    if (!id) continue
    const text = formatConceptChunkText(entity)
    if (!text.trim()) continue
    chunks.push({
      id: `concept:${id}:1`,
      bookId,
      sourceType: 'concept',
      sourceId: id,
      heading: String(entity.name || id),
      text,
      contentHash: sha256(text),
      updatedAt: new Date().toISOString(),
    })
  }

  // 3. Knowledge files
  const knowledgeDir = path.join(loc.bookDir, 'conhecimento')
  const knowledgeFiles = await collectKnowledgeTextFiles(knowledgeDir, knowledgeDir)
  for (const kf of knowledgeFiles) {
    chunks.push(...chunkMarkdownBySection(bookId, 'knowledge', kf.relPath, kf.content))
  }

  const provider = new TransformersEmbeddingProvider(presetId)
  const store = new LocalVectorStore(loc.bookDir)
  await store.indexChunks(chunks, provider)

  return analyzeBookVectors(booksRoot, bookId)
}

export async function analyzeBookVectors(
  booksRoot: string,
  bookId: string,
): Promise<VectorAnalysisReport> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const store = new LocalVectorStore(loc.bookDir)
  const index = await store.load()

  const bySourceType = { chapter: 0, concept: 0, knowledge: 0 }
  for (const chunk of index.chunks) {
    bySourceType[chunk.sourceType] = (bySourceType[chunk.sourceType] || 0) + 1
  }

  if (index.chunks.length === 0) {
    return {
      indexed: false,
      chunkCount: 0,
      bySourceType,
      conceptCoverage: [],
      redundancies: [],
    }
  }

  const chapterChunks = index.chunks.filter(
    (c) => c.sourceType === 'chapter' && Array.isArray(c.embedding),
  )
  const conceptChunks = index.chunks.filter(
    (c) => c.sourceType === 'concept' && Array.isArray(c.embedding),
  )

  // Deterministic crossing 1: Concepts x Chapters (semantic coverage)
  const conceptCoverage: VectorConceptCoverageHit[] = []
  for (const concept of conceptChunks) {
    const bestByChapter = new Map<string, VectorConceptCoverageHit>()
    for (const ch of chapterChunks) {
      const score = cosineSimilarity(concept.embedding!, ch.embedding!)
      if (score < 0.58) continue
      const existing = bestByChapter.get(ch.sourceId)
      if (!existing || score > existing.score) {
        bestByChapter.set(ch.sourceId, {
          conceptId: concept.sourceId,
          conceptName: concept.heading || concept.sourceId,
          chapterId: ch.sourceId,
          heading: ch.heading,
          score: Number(score.toFixed(3)),
        })
      }
    }
    conceptCoverage.push(...bestByChapter.values())
  }
  conceptCoverage.sort((a, b) => b.score - a.score)

  // Deterministic crossing 2: Chapter x Chapter (redundancy pairs)
  const redundancies: VectorRedundancyPair[] = []
  for (let i = 0; i < chapterChunks.length; i += 1) {
    const a = chapterChunks[i]
    for (let j = i + 1; j < chapterChunks.length; j += 1) {
      const b = chapterChunks[j]
      if (a.sourceId === b.sourceId) continue
      const score = cosineSimilarity(a.embedding!, b.embedding!)
      if (score < 0.80) continue
      redundancies.push({
        sourceChapterId: a.sourceId,
        sourceHeading: a.heading,
        sourceSnippet: a.text.slice(0, 180).replace(/\s+/g, ' ').trim(),
        targetChapterId: b.sourceId,
        targetHeading: b.heading,
        targetSnippet: b.text.slice(0, 180).replace(/\s+/g, ' ').trim(),
        score: Number(score.toFixed(3)),
      })
    }
  }
  redundancies.sort((a, b) => b.score - a.score)

  return {
    indexed: true,
    model: index.model,
    dimensions: index.dimensions,
    updatedAt: index.updatedAt,
    chunkCount: index.chunks.length,
    bySourceType,
    conceptCoverage: conceptCoverage.slice(0, 120),
    redundancies: redundancies.slice(0, 25),
  }
}

export async function searchBookVectors(
  booksRoot: string,
  bookId: string,
  query: string,
  options: VectorSearchOptions & { presetId?: VectorModelPresetId } = {},
): Promise<VectorSearchHit[]> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const store = new LocalVectorStore(loc.bookDir)
  const index = await store.load()
  if (index.chunks.length === 0) {
    await syncBookVectorIndex(booksRoot, bookId, options.presetId || DEFAULT_VECTOR_MODEL_PRESET)
  }
  const provider = new TransformersEmbeddingProvider(options.presetId || DEFAULT_VECTOR_MODEL_PRESET)
  const queryVec = await provider.embedQuery(query)
  return store.searchByVector(queryVec, options)
}
