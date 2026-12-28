import fs from 'node:fs/promises'
import path from 'node:path'
import {
  readBookEntities,
  readJson,
  resolveBookLocation,
  type BookMetaFile,
} from '../book-service.ts'
import {
  DEFAULT_VECTOR_MODEL_PRESET,
  LocalVectorStore,
  TransformersEmbeddingProvider,
  chunkMarkdownBySection,
  cosineSimilarity,
  sha256,
  type VectorActiveJob,
  type VectorAnalysisReport as BaseReport,
  type VectorChunk,
  type VectorChunkSummary,
  type VectorConceptCoverageHit,
  type VectorIndexProgress,
  type VectorModelPresetId,
  type VectorRedundancyPair,
  type VectorSearchHit,
  type VectorSearchOptions,
  type VectorUncoveredConcept,
} from '@ghost/engine'
type VectorAnalysisReport = BaseReport & { redundancyTotal?: number }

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

async function collectBookSourceChunks(
  bookDir: string,
  bookId: string,
  meta: BookMetaFile,
  collectionDir?: string,
): Promise<VectorChunk[]> {
  const chunks: VectorChunk[] = []

  // 1. Chapters
  for (const ch of meta.chapters) {
    try {
      const content = await fs.readFile(path.join(bookDir, ch.file), 'utf8')
      chunks.push(...chunkMarkdownBySection(bookId, 'chapter', ch.id, content))
    } catch {
      // chapter file may not exist yet
    }
  }

  // 2. Concepts, practices & cases
  const entities = await readBookEntities({bookDir,collectionDir}, 'nonfiction')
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
  const knowledgeDir = path.join(bookDir, 'conhecimento')
  const knowledgeFiles = await collectKnowledgeTextFiles(knowledgeDir, knowledgeDir)
  for (const kf of knowledgeFiles) {
    chunks.push(...chunkMarkdownBySection(bookId, 'knowledge', kf.relPath, kf.content))
  }

  return chunks
}

interface ActiveSyncJob {
  progress: VectorActiveJob
  listeners: Set<(progress: VectorIndexProgress) => void>
  promise: Promise<VectorAnalysisReport>
}

interface CachedVectorAnalysis {
  fingerprint: string
  report: VectorAnalysisReport
}

const activeSyncJobs = new Map<string, ActiveSyncJob>()
const analysisCache = new Map<string, CachedVectorAnalysis>()

async function statToken(filePath: string): Promise<string> {
  try {
    const st = await fs.stat(filePath)
    return `${st.size}:${Math.trunc(st.mtimeMs)}`
  } catch {
    return 'missing'
  }
}

async function collectKnowledgeStatTokens(dir: string, rootDir: string): Promise<string[]> {
  const tokens: string[] = []
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return tokens
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      tokens.push(...(await collectKnowledgeStatTokens(full, rootDir)))
      continue
    }
    if (!entry.isFile()) continue
    const ext = path.extname(entry.name).toLowerCase()
    if (!['.md', '.txt', '.markdown'].includes(ext)) continue
    const rel = path.relative(rootDir, full).split(path.sep).join('/')
    tokens.push(`k:${rel}=${await statToken(full)}`)
  }
  return tokens
}

async function computeBookVectorFingerprint(
  bookDir: string,
  meta: BookMetaFile | null,
  collectionDir?:string,
): Promise<string> {
  const parts: string[] = [
    `idx=${await statToken(path.join(bookDir, '.index', 'vectors.json'))}`,
    `meta=${await statToken(path.join(bookDir, 'book.json'))}`,
    `concepts=${await statToken(path.join(bookDir, 'concepts.json'))}`,
    `chars=${await statToken(path.join(bookDir, 'characters.json'))}`,
  ]
  if (collectionDir) {
    for (const file of ['concepts.json','characters.json']) {
      parts.push('shared:'+file+'='+await statToken(path.join(collectionDir,file)))
    }
  }
  if (meta) {
    for (const ch of meta.chapters) {
      parts.push(`ch:${ch.id}=${await statToken(path.join(bookDir, ch.file))}`)
    }
  }
  const knowledgeTokens = await collectKnowledgeStatTokens(
    path.join(bookDir, 'conhecimento'),
    path.join(bookDir, 'conhecimento'),
  )
  parts.push(...knowledgeTokens)
  return parts.join('|')
}

export function subscribeToBookVectorSync(
  booksRoot: string,
  bookId: string,
  presetId: VectorModelPresetId,
  onProgress: (progress: VectorIndexProgress) => void,
): { promise: Promise<VectorAnalysisReport>; unsubscribe: () => void } {
  const existing = activeSyncJobs.get(bookId)
  if (existing) {
    existing.listeners.add(onProgress)
    onProgress({
      phase: existing.progress.phase,
      current: existing.progress.current,
      total: existing.progress.total,
      label: existing.progress.label,
    })
    return {
      promise: existing.promise,
      unsubscribe: () => {
        existing.listeners.delete(onProgress)
      },
    }
  }

  const listeners = new Set<(progress: VectorIndexProgress) => void>([onProgress])
  const job: ActiveSyncJob = {
    progress: { running: true, phase: 'scanning', current: 0, total: 1 },
    listeners,
    promise: Promise.resolve({} as VectorAnalysisReport),
  }

  job.promise = (async () => {
    try {
      return await syncBookVectorIndex(booksRoot, bookId, presetId, (prog) => {
        job.progress = { running: true, ...prog }
        for (const cb of job.listeners) {
          cb(prog)
        }
      })
    } finally {
      activeSyncJobs.delete(bookId)
    }
  })()

  activeSyncJobs.set(bookId, job)
  return {
    promise: job.promise,
    unsubscribe: () => {
      job.listeners.delete(onProgress)
    },
  }
}

export async function syncBookVectorIndex(
  booksRoot: string,
  bookId: string,
  presetId: VectorModelPresetId = DEFAULT_VECTOR_MODEL_PRESET,
  onProgress?: (progress: VectorIndexProgress) => void,
): Promise<VectorAnalysisReport> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const meta = await readJson<BookMetaFile | null>(path.join(loc.bookDir, 'book.json'), null)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)
  if (meta.bookKind !== 'nonfiction') {
    throw new Error('O índice vetorial está habilitado apenas para livros de Não-Ficção.')
  }

  onProgress?.({ phase: 'scanning', current: 0, total: 1 })
  const chunks = await collectBookSourceChunks(loc.bookDir, bookId, meta, loc.collectionDir)

  const provider = new TransformersEmbeddingProvider(presetId)
  const store = new LocalVectorStore(loc.bookDir)
  await store.indexChunks(chunks, provider, (info) => {
    onProgress?.({
      phase: 'embedding',
      current: info.current,
      total: info.total,
      label: info.label,
    })
  })

  onProgress?.({ phase: 'saving', current: chunks.length, total: chunks.length })
  analysisCache.delete(bookId)
  return analyzeBookVectors(booksRoot, bookId)
}

export async function analyzeBookVectors(
  booksRoot: string,
  bookId: string,
): Promise<VectorAnalysisReport> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const meta = await readJson<BookMetaFile | null>(path.join(loc.bookDir, 'book.json'), null)
  const activeJob = activeSyncJobs.get(bookId)?.progress
  const fingerprint = await computeBookVectorFingerprint(loc.bookDir, meta, loc.collectionDir)

  const cached = analysisCache.get(bookId)
  if (cached && cached.fingerprint === fingerprint) {
    return activeJob
      ? { ...cached.report, activeJob }
      : cached.report
  }

  const store = new LocalVectorStore(loc.bookDir)
  const index = await store.load()

  const liveChunks = meta ? await collectBookSourceChunks(loc.bookDir, bookId, meta, loc.collectionDir) : []
  const liveHashById = new Map(liveChunks.map((c) => [c.id, c.contentHash]))

  const bySourceType = { chapter: 0, concept: 0, knowledge: 0 }
  for (const chunk of index.chunks) {
    bySourceType[chunk.sourceType] = (bySourceType[chunk.sourceType] || 0) + 1
  }

  if (index.chunks.length === 0) {
    const emptyReport: VectorAnalysisReport = {
      indexed: false,
      chunkCount: 0,
      staleCount: liveChunks.length,
      bySourceType,
      conceptCoverage: [],
      uncoveredConcepts: [],
      redundancies: [],
      chunks: [],
    }
    analysisCache.set(bookId, { fingerprint, report: emptyReport })
    return activeJob ? { ...emptyReport, activeJob } : emptyReport
  }

  const current = index.chunks.filter(c=>liveHashById.get(c.id)===c.contentHash)
  const chapterChunks = current.filter(
    (c) => c.sourceType === 'chapter' && Array.isArray(c.embedding),
  )
  const conceptChunks = current.filter(
    (c) => c.sourceType === 'concept' && Array.isArray(c.embedding),
  )

  // Deterministic crossing 1: Concepts x Chapters (semantic coverage)
  const conceptCoverage: VectorConceptCoverageHit[] = []
  const uncoveredConcepts: VectorUncoveredConcept[] = []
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
    if (bestByChapter.size === 0) {
      uncoveredConcepts.push({
        conceptId: concept.sourceId,
        conceptName: concept.heading || concept.sourceId,
      })
    } else {
      conceptCoverage.push(...bestByChapter.values())
    }
  }
  conceptCoverage.sort((a, b) => b.score - a.score)

  // Deterministic crossing 2: Chapter x Chapter (redundancy pairs)
  const redundancies: VectorRedundancyPair[] = []
  // Count every candidate, retaining only the strongest snippets. Keep ties in reading order.
  const displayLimit = 25
  let redundancyTotal = 0
  for (let i = 0; i < chapterChunks.length; i += 1) {
    const a = chapterChunks[i]
    for (let j = i + 1; j < chapterChunks.length; j += 1) {
      const b = chapterChunks[j]
      if (a.sourceId === b.sourceId) continue
      const score = cosineSimilarity(a.embedding!, b.embedding!)
      if (score < 0.80) continue
      redundancyTotal++
      const rounded = Number(score.toFixed(3))
      if (redundancies.length === displayLimit && rounded <= redundancies[displayLimit - 1].score) continue
      redundancies.push({
        sourceChapterId: a.sourceId,
        sourceHeading: a.heading,
        sourceSnippet: a.text.slice(0, 180).replace(/\s+/g, ' ').trim(),
        targetChapterId: b.sourceId,
        targetHeading: b.heading,
        targetSnippet: b.text.slice(0, 180).replace(/\s+/g, ' ').trim(),
        score: rounded,
      })
      redundancies.sort((a, b) => b.score - a.score)
      if (redundancies.length > displayLimit) redundancies.pop()
    }
  }

  let staleCount = 0
  const chunkSummaries: VectorChunkSummary[] = index.chunks.map((c) => {
    const liveHash = liveHashById.get(c.id)
    const stale = !liveHash || liveHash !== c.contentHash
    if (stale) staleCount += 1
    return {
      id: c.id,
      sourceType: c.sourceType,
      sourceId: c.sourceId,
      heading: c.heading,
      preview: c.text.slice(0, 160).replace(/\s+/g, ' ').trim(),
      charCount: c.text.length,
      stale,
      updatedAt: c.updatedAt,
    }
  })

  // Count live chunks not yet in index
  const indexedIds = new Set(index.chunks.map((c) => c.id))
  for (const live of liveChunks) {
    if (!indexedIds.has(live.id)) staleCount += 1
  }

  const report: VectorAnalysisReport = {
    indexed: true,
    model: index.model,
    dimensions: index.dimensions,
    updatedAt: index.updatedAt,
    chunkCount: index.chunks.length,
    staleCount,
    bySourceType,
    conceptCoverage,
    redundancyTotal,
    uncoveredConcepts,
    redundancies,
    chunks: chunkSummaries,
  }
  analysisCache.set(bookId, { fingerprint, report })
  return activeJob ? { ...report, activeJob } : report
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
