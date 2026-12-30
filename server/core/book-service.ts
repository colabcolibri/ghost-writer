import { imageUrl, type LibraryTarget } from '../../src/lib/library-target.ts'
import { withBookStructure } from '../../src/lib/book-structure.ts'
import { contextKeys, editorialContext } from '../../src/lib/editorial-context.ts'
import { collectionContext } from './collection-context.ts'
import { entityFileNameForBookKind, catalogEntry, cleanEntry, readCatalogFile, validatedCatalog } from './catalog-storage.ts'
import { adaptChapters, passageStats } from './manuscript.ts'
import { snapshot } from './archive-storage.ts'
import { ensureBookGitRepo, withWriteLock } from '@ghost/engine'
import fs from 'node:fs/promises'
import path from 'node:path'
import {
  getSectionPreset,
  getChapterSectionGroup,
  normalizeBookChapterOrders,
  type ChapterKind,
} from '../../src/lib/editorial-sections.ts'
import {
  NONFICTION_REFERENCE_ENTITY_TYPES,
  resolveNonfictionTaxonomy,
  slugifyEntityTypeId,
  type NonfictionTaxonomyConfig,
} from '../../src/lib/nonfiction-taxonomy.ts'

export interface BookChapterMeta {
  id: string
  partId: string
  kind?: ChapterKind
  hideChrome?: boolean
  title: string
  status: string
  order: number
  file: string
  knowledgeRefs?: string[]
  promoEnabled?: boolean
}

export interface BookPartMeta {
  id: string
  title: string
  order: number
}

export interface BookAgentContextFile {
  genreAndAudience?: string
  writingVoice?: string
  imageStyleGuide?: string
  worldRules?: string
  editorialGuidelines?: string
}

export interface BookMetaFile {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  format?: 'linear' | 'interactive'
  adaptedFrom?: string
  hasNarrative?: boolean
  bookKind?: 'fiction' | 'nonfiction'
  agentContext?: BookAgentContextFile
  editorialProfiles?: import('../../src/lib/evaluation/index.ts').Profile[]
  nonfictionTaxonomy?: NonfictionTaxonomyConfig
  targetWords: number
  createdAt: string
  updatedAt: string
  parts: BookPartMeta[]
  chapters: BookChapterMeta[]
  [key: string]: unknown
}

export interface BookSummaryItem {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  format?: 'linear' | 'interactive'
  adaptedFrom?: string
  hasNarrative?: boolean
  bookKind?: 'fiction' | 'nonfiction'
  editorialProfiles?: import('../../src/lib/evaluation/index.ts').Profile[]
  nonfictionTaxonomy?: NonfictionTaxonomyConfig
  targetWords: number
  updatedAt: string
  passageCount?: number
  chapterCount: number
  characterCount: number
  totalWords: number
  collectionId?: string
  collectionTitle?: string
  tomeNumber?: number
}

export interface BookLocation {
  bookDir: string
  gitRoot: string
  collectionId?: string
  collectionDir?: string
}

export interface BookTagsFile {
  categories: unknown[]
  marks: unknown[]
}

export interface BookAssetItem {
  scope?: 'book' | 'collection'
  name: string
  url: string
  size: number
  category?: string
}

export const ASSET_MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
}

export function resolveBooksRoot(defaultRoot: string): string {
  const customDir = process.env.GW_BOOKS_DIR?.trim()
  return customDir ? path.resolve(customDir) : path.resolve(defaultRoot)
}

export function sanitizeSegment(segment: string): string {
  const cleaned = segment.replace(/[^a-zA-Z0-9_-]/g, '')
  if (!cleaned || cleaned !== segment) {
    throw new Error(`Invalid path segment: ${segment}`)
  }
  return cleaned
}

export function resolveBookDir(booksRoot: string, bookId: string): string {
  const safeId = sanitizeSegment(bookId)
  const resolvedRoot = path.resolve(booksRoot)
  const resolvedBook = path.resolve(resolvedRoot, safeId)
  if (!resolvedBook.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Access outside books root is forbidden: ${bookId}`)
  }
  return resolvedBook
}

export async function resolveBookLocation(booksRoot: string, bookId: string): Promise<BookLocation> {
  const safeId = sanitizeSegment(bookId)
  const resolvedRoot = path.resolve(booksRoot)
  const standaloneDir = resolveBookDir(resolvedRoot, safeId)

  try {
    await fs.access(path.join(standaloneDir, 'book.json'))
    return { bookDir: standaloneDir, gitRoot: standaloneDir }
  } catch {
    // Check inside collection folders (<booksRoot>/<collectionId>/tomes/<bookId>)
  }

  try {
    const entries = await fs.readdir(resolvedRoot, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const colDir = path.join(resolvedRoot, entry.name)
      try {
        await fs.access(path.join(colDir, 'collection.json'))
      } catch {
        continue
      }
      const tomeDir = path.join(colDir, 'tomes', safeId)
      try {
        await fs.access(path.join(tomeDir, 'book.json'))
        return {
          bookDir: tomeDir,
          gitRoot: colDir,
          collectionId: entry.name,
          collectionDir: colDir,
        }
      } catch {
        continue
      }
    }
  } catch {
    // Root may not exist yet
  }

  return { bookDir: standaloneDir, gitRoot: standaloneDir }
}

export function resolveSafeImagePath(baseDir: string, rawSegments: string[]): string | null {
  const decoded = rawSegments
    .map((seg) => decodeURIComponent(seg))
    .filter((seg) => seg && seg !== '.' && seg !== '..' && !seg.includes('/') && !seg.includes('\\'))
  if (decoded.length === 0) return null
  const resolvedBase = path.resolve(baseDir)
  const resolvedTarget = path.resolve(resolvedBase, ...decoded)
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null
  return resolvedTarget
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function slugifyId(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `livro-${Date.now()}`
  )
}

export async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function readBookMeta(file: string) {
  const meta = await readJson<BookMetaFile | null>(file, null)
  if (!meta) return null
  for (const field of ['parts', 'chapters'] as const) {
    if (meta[field] != null && !Array.isArray(meta[field]))
      throw Error('Estrutura inválida em book.json. O arquivo foi preservado.')
  }
  return withBookStructure(meta)
}

export async function writeFileAtomic(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath)
  await fs.mkdir(dir, { recursive: true })
  const tmpPath = path.join(dir, `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  await fs.writeFile(tmpPath, content, 'utf-8')
  await fs.rename(tmpPath, filePath)
}

export async function writeJson(filePath: string, data: unknown): Promise<void> {
  await writeFileAtomic(filePath, JSON.stringify(data, null, 2) + '\n')
}

export { entityFileNameForBookKind } from './catalog-storage.ts'

export async function readEntitiesFromDir(
  dir: string,
  bookKind?: 'fiction' | 'nonfiction',
): Promise<Array<Record<string, unknown>>> {
  return (await readCatalogFile(dir, bookKind)).map(normalizeCharacterRecord)
}

async function readBookSummaryFromDir(
  bookDir: string,
  collectionMeta?: { id: string; title: string; tomeNumber?: number },
): Promise<BookSummaryItem | null> {
  const meta = await readBookMeta(path.join(bookDir, 'book.json')).catch(() => null)
  if (!meta) return null

  const narrative = meta.format === 'interactive' ? await passageStats(bookDir,countWords) : null
  const characters = await readBookEntities(
    { bookDir, collectionDir: collectionMeta ? path.dirname(path.dirname(bookDir)) : undefined },
    meta.bookKind,
  ).catch(() => [])
  let totalWords = 0
  for (const ch of meta.chapters) {
    try {
      const content = await fs.readFile(path.join(bookDir, ch.file), 'utf-8')
      totalWords += countWords(content)
    } catch {
      // Chapter file may not exist yet
    }
  }

  return {
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle,
    author: meta.author,
    description: meta.description,
    bookKind: meta.bookKind || 'fiction',
    targetWords: meta.targetWords,
    updatedAt: narrative?.modified && narrative.modified > meta.updatedAt ? narrative.modified : meta.updatedAt,
    format:meta.format,
    adaptedFrom:meta.adaptedFrom,
    passageCount:narrative?.passageCount,
    chapterCount: meta.chapters.length,
    characterCount: characters.length,
    totalWords:narrative?.totalWords ?? totalWords,
    collectionId: collectionMeta?.id,
    collectionTitle: collectionMeta?.title,
    tomeNumber: collectionMeta?.tomeNumber,
  }
}

export async function listBooks(booksRoot: string): Promise<BookSummaryItem[]> {
  await fs.mkdir(booksRoot, { recursive: true })
  const entries = await fs.readdir(booksRoot, { withFileTypes: true })
  const summaries: BookSummaryItem[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const dirPath = path.join(booksRoot, entry.name)
    const standalone = await readBookSummaryFromDir(dirPath)
    if (standalone) {
      summaries.push(standalone)
      continue
    }

    const col = await readJson<{
      id: string
      title: string
      tomes?: Array<{ bookId: string; order: number }>
    } | null>(path.join(dirPath, 'collection.json'), null)
    if (!col) continue

    const tomesDir = path.join(dirPath, 'tomes')
    try {
      const tomeEntries = await fs.readdir(tomesDir, { withFileTypes: true })
      for (const tomeEntry of tomeEntries) {
        if (!tomeEntry.isDirectory()) continue
        const tomeMeta = col.tomes?.find((t) => t.bookId === tomeEntry.name)
        const tomeSummary = await readBookSummaryFromDir(path.join(tomesDir, tomeEntry.name), {
          id: col.id,
          title: col.title,
          tomeNumber: tomeMeta?.order,
        })
        if (tomeSummary) summaries.push(tomeSummary)
      }
    } catch {
      // tomes dir may not exist yet
    }
  }

  return summaries.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
}

export function defaultTagCategoriesForBookKind(bookKind: 'fiction' | 'nonfiction') {
  if (bookKind === 'nonfiction') {
    return [
      { id: 'conceito', name: 'Conceito / Termo', color: '#7c3aed', description: 'Passagem que define ou ancora um conceito-chave' },
      { id: 'pratica', name: 'Prática / Exercício', color: '#059669', description: 'Passo a passo, pergunta ou ferramenta aplicável' },
      { id: 'evidencia', name: 'Evidência / Fonte', color: '#2563eb', description: 'Dado, citação ou referência para checar crédito' },
      { id: 'caso', name: 'Caso / Exemplo', color: '#d97706', description: 'História ou situação ilustrativa' },
      { id: 'revisar', name: 'Clareza / Revisão', color: '#dc2626', description: 'Trecho abstrato, repetitivo ou pedindo transição' },
    ]
  }
  return [
    { id: 'arco', name: 'Arco Narrativo', color: '#2563eb', description: 'Momentos-chave da trama' },
    { id: 'revisar', name: 'Revisar Depois', color: '#d97706', description: 'Trechos para lapidar' },
  ]
}

type NewBook = {
  format?: 'linear' | 'interactive'
  adaptFrom?: string
  title: string
  subtitle?: string
  author?: string
  description?: string
  bookKind?: 'fiction' | 'nonfiction'
  targetWords?: number
}

// Books and tomes share a URL namespace, even when stored in different directories.
export function withLibraryCreation<T>(root: string, run: () => Promise<T>) {
  return withWriteLock('library-create:' + path.resolve(root), run)
}

export async function reserveLibraryDirectory(root: string, parent: string, title: string) {
  if (!title.trim()) throw Error('Informe um título.')
  await fs.mkdir(parent, { recursive: true })
  const slug = slugifyId(title)
  for (let suffix = 1; suffix <= 1000; suffix++) {
    const id = suffix === 1 ? slug : slug + '-' + suffix
    const location = await resolveBookLocation(root, id)
    if (location.collectionId) continue
    if (parent !== root) {
      try {
        await fs.lstat(resolveBookDir(root, id))
        continue
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      }
    }
    const dir = resolveBookDir(parent, id)
    try {
      await fs.mkdir(dir)
      return { id, dir }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
  throw Error('Escolha outro título para esta obra.')
}

export function createBook(booksRoot: string, input: NewBook) {
  return withLibraryCreation(booksRoot, async () => {
    const created=await initializeBook(booksRoot, booksRoot, input)
    try{
      await ensureBookGitRepo(path.join(booksRoot,created.id),{initialMessage:'[Writer] Criação · '+created.id})
      return created
    }catch{
      return {...created,gitWarning:'Livro criado sem Git. Confira a instalação local do Git.'}
    }
  })
}

export async function initializeBook(booksRoot: string, parent: string, input: NewBook) {
  const format = input.format === undefined ? 'linear' : input.format
  if (format !== 'linear' && format !== 'interactive') throw Error('Formato inválido')
  let source = ''
  if (input.adaptFrom !== undefined) {
    if (format !== 'interactive') throw Error('A adaptação exige o formato livro-jogo.')
    const original = await loadBookBundle(booksRoot, input.adaptFrom)
    if (!original || original.meta.format === 'interactive') throw Error('Selecione um livro linear.')
    const chapters = normalizeBookChapterOrders(original.meta.parts, original.meta.chapters)
    source = adaptChapters(chapters.map(c=>({title:c.title,content:original.chaptersContent[c.id]})))
  }
  const { id, dir: bookDir } = await reserveLibraryDirectory(booksRoot, parent, input.title)
  const now = new Date().toISOString()
  const partId = 'parte-1'
  const chapterId = 'cap-01'
  const meta: BookMetaFile = {
    id,
    format,
    ...(input.adaptFrom ? { adaptedFrom:input.adaptFrom } : {}),
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || '',
    author: input.author?.trim() || '',
    description: input.description?.trim() || '',
    bookKind: input.bookKind || 'fiction',
    targetWords: input.targetWords || 40000,
    createdAt: now,
    updatedAt: now,
    parts: [
      { id: 'pre-textuais', title: 'Pré-textual', order: 1 },
      { id: partId, title: 'Parte 1', order: 2 },
      { id: 'pos-textuais', title: 'Pós-textual', order: 3 },
    ],
    chapters: [
      {
        id: chapterId,
        partId,
        kind: 'chapter',
        title: 'Capítulo 1',
        status: 'rascunho',
        order: 1,
        file: 'chapters/cap-01.md',
      },
    ],
  }

  if (format === 'interactive') {
    meta.parts = []
    meta.chapters = []
    await writeFileAtomic(path.join(bookDir,'narrative.ghost'),source)
  }
  await writeJson(path.join(bookDir, 'book.json'), meta)
  await writeJson(path.join(bookDir, entityFileNameForBookKind(meta.bookKind)), [])
  await writeJson(path.join(bookDir, 'illustrations.json'), [])
  await writeJson(path.join(bookDir, 'tags.json'), {
    categories: defaultTagCategoriesForBookKind(meta.bookKind || 'fiction'),
    marks: [],
  })
  if (format === 'linear') await writeFileAtomic(
    path.join(bookDir, 'chapters/cap-01.md'),
    '',
  )

  return { id }
}

function normalizeIllustrationsList(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const title =
        (typeof item.title === 'string' && item.title.trim()) ||
        (typeof item.caption === 'string' && item.caption.trim()) ||
        (typeof item.name === 'string' && item.name.trim()) ||
        ''
      const rawDesc = typeof item.description === 'string' ? item.description.trim() : ''
      const rawNotes = typeof item.notes === 'string' ? item.notes.trim() : ''
      const rawPromptNotes = typeof item.promptNotes === 'string' ? item.promptNotes.trim() : ''
      const description = rawDesc || rawNotes
      const promptNotes = rawPromptNotes || (rawDesc && rawNotes ? rawNotes : '')

      let assetName = typeof item.assetName === 'string' ? item.assetName.trim() : ''
      if (!assetName && typeof item.file === 'string' && item.file.trim()) {
        assetName = item.file.trim().replace(/^assets\//i, '')
      }

      return {
        ...item,
        title,
        description,
        promptNotes: promptNotes || undefined,
        assetName: assetName || undefined,
        status:
          item.status === 'planejada' ||
          item.status === 'em_revisao' ||
          item.status === 'gerada' ||
          item.status === 'aprovada'
            ? item.status
            : 'planejada',
        aspectRatio:
          typeof item.aspectRatio === 'string' && item.aspectRatio ? item.aspectRatio : '3:4',
        characterIds: Array.isArray(item.characterIds)
          ? item.characterIds.filter((x): x is string => typeof x === 'string')
          : [],
        referenceFiles: Array.isArray(item.referenceFiles)
          ? item.referenceFiles.filter((x): x is string => typeof x === 'string')
          : [],
      }
    })
}

export async function readBookEntities(
  { bookDir, collectionDir }: { bookDir: string; collectionDir?: string },
  kind?: BookMetaFile['bookKind'],
) {
  const localCharacters = await readEntitiesFromDir(bookDir, kind)
  const sharedCharacters = collectionDir ? await readEntitiesFromDir(collectionDir, kind) : []

  const mergedMap = new Map<string, Record<string, unknown>>()
  for (const c of sharedCharacters) {
    if (c.id) mergedMap.set(String(c.id), catalogEntry(c, 'collection', path.basename(bookDir)))
  }
  for (const c of localCharacters) {
    if (c.id) mergedMap.set(String(c.id), catalogEntry(c, 'book'))
  }
  return Array.from(mergedMap.values())
}

export async function loadBookBundle(booksRoot: string, bookId: string) {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const { bookDir } = loc
  const meta = await readBookMeta(path.join(bookDir, 'book.json'))
  if (!meta) return null

  const characters = await readBookEntities(loc, meta.bookKind)
  const tags = await readJson<BookTagsFile>(path.join(bookDir, 'tags.json'), {
    categories: [],
    marks: [],
  })
  const illustrations = normalizeIllustrationsList(
    await readJson<unknown[]>(path.join(bookDir, 'illustrations.json'), []),
  )

  const chaptersContent: Record<string, string> = {}
  for (const ch of meta.chapters) {
    try {
      chaptersContent[ch.id] = await fs.readFile(path.join(bookDir, ch.file), 'utf-8')
    } catch {
      chaptersContent[ch.id] = ''
    }
  }

  if (!meta.format)
    meta.hasNarrative = await fs.access(path.join(bookDir, 'narrative.ghost')).then(
      () => true,
      () => false,
    )
  const collection = loc.collectionId
    ? { id: loc.collectionId, agentContext: await collectionContext(loc.collectionDir) }
    : undefined
  return { meta, characters, tags, illustrations, chaptersContent, collection }
}

export async function getBookOverview(booksRoot: string, bookId: string) {
  const { bookDir, collectionDir, collectionId } = await resolveBookLocation(booksRoot, bookId)
  const meta = await readBookMeta(path.join(bookDir, 'book.json'))
  if (!meta) return null

  const chapters = await Promise.all(
    [...meta.chapters]
      .sort((a, b) => a.order - b.order)
      .map(async (ch) => {
        let wordCount = 0
        try {
          const content = await fs.readFile(path.join(bookDir, ch.file), 'utf-8')
          wordCount = countWords(content)
        } catch {
          wordCount = 0
        }
        return { ...ch, wordCount }
      }),
  )

  const bookKind = meta.bookKind || 'fiction'
  const existingEntities =
    bookKind === 'nonfiction' ? await readBookEntities({bookDir, collectionDir}, 'nonfiction') : []
  const shared = await collectionContext(collectionDir)

  return {
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle,
    author: meta.author,
    description: meta.description,
    bookKind,
    format:meta.format ?? 'linear',
    agentContext: editorialContext(meta.agentContext,shared),
    ...(collectionId ? {collectionId,collectionAgentContext:shared,localAgentContext:meta.agentContext || {}} : {}),
    ...(bookKind === 'nonfiction'
      ? {
          editorialProfiles: meta.editorialProfiles,
          nonfictionTaxonomy: resolveNonfictionTaxonomy(
            meta.nonfictionTaxonomy,
            existingEntities as Array<{ entityKind?: string }>,
          ),
          referenceEntityTypes: NONFICTION_REFERENCE_ENTITY_TYPES,
        }
      : {}),
    targetWords: meta.targetWords,
    updatedAt: meta.updatedAt,
    parts: [...meta.parts].sort((a, b) => a.order - b.order),
    chapters,
    totalWords: chapters.reduce((acc, ch) => acc + ch.wordCount, 0),
    ...(meta.format==='interactive' ? await passageStats(bookDir,countWords) : {}),
  }
}

export async function updateNonfictionTaxonomy(
  booksRoot: string,
  bookId: string,
  taxonomy: NonfictionTaxonomyConfig,
): Promise<{ updatedAt: string; nonfictionTaxonomy: NonfictionTaxonomyConfig }> {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readBookMeta(metaPath)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)

  const cleanedTypes = (taxonomy.entityTypes || [])
    .map((item) => {
      const id = slugifyEntityTypeId(item.id || item.label)
      if (!id) return null
      return {
        id,
        label: item.label?.trim() || id,
        ...(item.description?.trim() ? { description: item.description.trim() } : {}),
        ...(item.criteria?.trim() ? { criteria: item.criteria.trim() } : {}),
        ...(item.enabled === false ? { enabled: false } : {}),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  const cleanedCriteria = (taxonomy.verificationCriteria || [])
    .map((c) => c.trim())
    .filter(Boolean)

  meta.nonfictionTaxonomy = {
    entityTypes: cleanedTypes,
    ...(cleanedCriteria.length > 0 ? { verificationCriteria: cleanedCriteria } : {}),
  }
  meta.updatedAt = new Date().toISOString()
  await writeJson(metaPath, meta)

  const existingEntities = await readEntitiesFromDir(bookDir, 'nonfiction')
  return {
    updatedAt: meta.updatedAt,
    nonfictionTaxonomy: resolveNonfictionTaxonomy(
      meta.nonfictionTaxonomy,
      existingEntities as Array<{ entityKind?: string }>,
    ),
  }
}

export async function updateBookAgentContext(
  booksRoot: string,
  bookId: string,
  patch: BookAgentContextFile,
): Promise<{ updatedAt: string; agentContext: BookAgentContextFile }> {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readBookMeta(metaPath)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)

  const merged: BookAgentContextFile = { ...(meta.agentContext || {}) }
  for (const key of contextKeys) {
    if (patch[key] !== undefined) {
      const val = patch[key]?.trim()
      if (val) merged[key] = val
      else delete merged[key]
    }
  }

  meta.agentContext = Object.keys(merged).length > 0 ? merged : undefined
  meta.updatedAt = new Date().toISOString()
  await writeJson(metaPath, meta)
  return { updatedAt: meta.updatedAt, agentContext: meta.agentContext || {} }
}

export async function updateBookMeta(
  booksRoot: string,
  bookId: string,
  input: Partial<BookMetaFile>,
  mode: 'replace' | 'patch' = 'replace',
): Promise<{ updatedAt: string }> {
  const { bookDir, collectionId } = await resolveBookLocation(booksRoot, bookId)
  const stored = await readBookMeta(path.join(bookDir, 'book.json'))
  if (!stored || stored.id !== bookId || (input.id !== undefined && stored.id !== input.id))
    throw Error('Livro inválido')
  if (
    (input.parts !== undefined && !Array.isArray(input.parts)) ||
    (input.chapters !== undefined && !Array.isArray(input.chapters))
  )
    throw Error('Partes e capítulos devem ser listas.')
  const partial = mode === 'patch' || input.parts === undefined || input.chapters === undefined
  const meta: BookMetaFile = partial ? { ...stored, ...input } : { ...(input as BookMetaFile) }
  meta.id = stored.id
  meta.createdAt = stored.createdAt
  if (partial && input.agentContext)
    meta.agentContext = editorialContext({ ...stored.agentContext, ...input.agentContext })

  if (collectionId && (meta.bookKind ?? 'fiction') !== (stored.bookKind ?? 'fiction'))
    throw Error('O tipo de livro é definido pela coleção.')
  if (meta.format !== undefined && stored.format !== meta.format)
    throw Error('O formato é definido na criação.')
  meta.format = stored.format
  meta.adaptedFrom = stored.adaptedFrom
  delete meta.hasNarrative
  if (meta.format === 'interactive' && (meta.chapters?.length || meta.parts?.length))
    throw Error('Use passagens neste livro-jogo.')
  meta.chapters = normalizeBookChapterOrders(meta.parts || [], meta.chapters || [])
  meta.updatedAt = new Date().toISOString()
  await writeJson(path.join(bookDir, 'book.json'), meta)
  return { updatedAt: meta.updatedAt }
}

export function resolveChapterPath(bookDir: string, chapterFile: string, lang?: string): string {
  if (!lang?.trim()) {
    return path.join(bookDir, chapterFile)
  }
  const safeLang = sanitizeSegment(lang.trim())
  return path.join(bookDir, 'translations', safeLang, chapterFile)
}

export async function readChapter(booksRoot: string, bookId: string, chapterId: string, lang?: string) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const safeChapterId = sanitizeSegment(chapterId)
  const meta = await readBookMeta(path.join(bookDir, 'book.json'))
  if (!meta) {
    throw new Error(`Livro "${bookId}" não encontrado.`)
  }
  const chapter = meta.chapters.find((c) => c.id === safeChapterId)
  if (!chapter) {
    const validIds = meta.chapters.map((c) => c.id).join(', ')
    throw new Error(`Capítulo "${safeChapterId}" não encontrado. IDs válidos: ${validIds}`)
  }
  const chapterPath = resolveChapterPath(bookDir, chapter.file, lang)
  let content = ''
  try {
    content = await fs.readFile(chapterPath, 'utf-8')
  } catch {
    content = ''
  }
  return { chapter, lang: lang?.trim() || 'original', content, wordCount: countWords(content) }
}

export async function saveChapter(
  booksRoot: string,
  bookId: string,
  chapterId: string,
  content: string,
  options?: {
    title?: string
    partId?: string
    status?: string
    kind?: ChapterKind
    hideChrome?: boolean
    presetId?: string
    lang?: string
    knowledgeRefs?: string[]
  },
): Promise<{ updatedAt: string; wordCount: number; lang: string }> {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const safeChapterId = sanitizeSegment(chapterId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readBookMeta(metaPath)

  if(meta?.format==='interactive') throw Error('Use passagens neste livro-jogo.')
  const preset = getSectionPreset(options?.presetId)
  const existing = meta?.chapters.find((c) => c.id === safeChapterId)
  const relFile = existing?.file || `chapters/${safeChapterId}.md`
  const chapterPath = resolveChapterPath(bookDir, relFile, options?.lang)

  const resolvedTitle = options?.title || preset?.defaultTitle || safeChapterId
  const finalContent =
    content || !preset ? content : preset.template(resolvedTitle)
  await writeFileAtomic(chapterPath, finalContent)

  const updatedAt = new Date().toISOString()
  if (meta && !options?.lang?.trim()) {
    if (existing) {
      if (options?.title !== undefined) existing.title = options.title
      if (options?.partId !== undefined) existing.partId = options.partId
      if (options?.status !== undefined) existing.status = options.status
      if (options?.kind !== undefined) existing.kind = options.kind
      if (options?.hideChrome !== undefined) {
        existing.hideChrome = options.hideChrome || undefined
      }
      if (options?.knowledgeRefs !== undefined) {
        const cleaned = options.knowledgeRefs.map((s) => s.trim()).filter(Boolean)
        existing.knowledgeRefs = cleaned.length > 0 ? cleaned : undefined
      }
    } else if (options?.title || preset) {
      const nextOrder = meta.chapters.reduce((max, c) => Math.max(max, c.order), 0) + 1
      const resolvedKind = options?.kind || preset?.kind || 'chapter'
      const group = getChapterSectionGroup(resolvedKind)
      const defaultPart = group==='pre'?'pre-textuais':group==='post'||group==='promo'?'pos-textuais':
        [...meta.parts].sort((a,b)=>a.order-b.order).find(part=>!['pre-textuais','pos-textuais'].includes(part.id))?.id
      const resolvedHideChrome = options?.hideChrome ?? preset?.hideChrome ?? false
      const cleanedRefs = options?.knowledgeRefs?.map((s) => s.trim()).filter(Boolean)
      meta.chapters.push({
        id: safeChapterId,
        partId: options?.partId || meta.parts.find(part=>part.id===defaultPart)?.id || meta.parts[0]?.id || 'parte-1',
        kind: resolvedKind,
        hideChrome: resolvedHideChrome || undefined,
        title: resolvedTitle,
        status: options?.status || 'rascunho',
        order: nextOrder,
        file: relFile,
        ...(cleanedRefs?.length ? { knowledgeRefs: cleanedRefs } : {}),
      })
    }
    meta.chapters = normalizeBookChapterOrders(meta.parts || [], meta.chapters || [])
    meta.updatedAt = updatedAt
    await writeJson(metaPath, meta)
  }

  // Silently keep stand-off note anchors synced whenever original chapter content changes
  if (!options?.lang?.trim()) {
    await reanchorChapterMarks(booksRoot, bookId, safeChapterId, finalContent).catch(() => undefined)
  }

  return { updatedAt, wordCount: countWords(finalContent), lang: options?.lang?.trim() || 'original' }
}

export async function replaceInChapter(
  booksRoot: string,
  bookId: string,
  chapterId: string,
  search: string,
  replace: string,
  replaceAll = false,
  lang?: string,
): Promise<{ replacements: number; updatedAt: string; wordCount: number; lang: string }> {
  if (!search) {
    throw new Error('O texto de busca (search) não pode ser vazio.')
  }
  const { content } = await readChapter(booksRoot, bookId, chapterId, lang)
  const occurrences = content.split(search).length - 1
  if (occurrences === 0) {
    throw new Error(`Trecho não encontrado no capítulo "${chapterId}" (${lang || 'original'}).`)
  }
  if (!replaceAll && occurrences > 1) {
    throw new Error(
      `Foram encontradas ${occurrences} ocorrências do trecho em "${chapterId}". Forneça mais contexto ao redor ou passe replaceAll=true.`,
    )
  }

  const nextContent = replaceAll ? content.split(search).join(replace) : content.replace(search, () => replace)
  const { updatedAt, wordCount, lang: savedLang } = await saveChapter(
    booksRoot,
    bookId,
    chapterId,
    nextContent,
    { lang },
  )
  if (!lang?.trim()) {
    await reanchorChapterMarks(booksRoot, bookId, chapterId, nextContent, {
      search,
      replace,
    }).catch(() => undefined)
  }
  return {
    replacements: replaceAll ? occurrences : 1,
    updatedAt,
    wordCount,
    lang: savedLang,
  }
}

export async function deleteChapter(
  booksRoot: string,
  bookId: string,
  chapterId: string,
  removeFromMeta = false,
): Promise<void> {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const safeChapterId = sanitizeSegment(chapterId)
  const chapterPath = path.join(bookDir, 'chapters', `${safeChapterId}.md`)
  if (await fs.stat(chapterPath).catch(error => {
    if (error.code !== 'ENOENT') throw error
  })) {
    const meta = await readBookMeta(path.join(bookDir,'book.json'))
    if(!meta || meta.id!==bookId) throw Error('Invalid book')
    await snapshot(booksRoot,bookDir,meta.title,'chapter')
    await fs.unlink(chapterPath)
  }

  if (removeFromMeta) {
    const metaPath = path.join(bookDir, 'book.json')
    const meta = await readBookMeta(metaPath)
    if (meta) {
      meta.chapters = normalizeBookChapterOrders(
        meta.parts || [],
        meta.chapters.filter((c) => c.id !== safeChapterId),
      )
      meta.updatedAt = new Date().toISOString()
      await writeJson(metaPath, meta)
    }
  }
}

const CHARACTER_TEXT_FIELDS = [
  'backstory',
  'motivations',
  'arc',
  'relationships',
  'physicalTraits',
  'quotes',
  'voiceNotes',
  'definition',
  'applicationSteps',
  'commonPitfalls',
  'visualStyle',
] as const

function normalizeProfileTextField(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeProfileTextField(item).trim())
      .filter(Boolean)
      .join('\n')
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => {
        const formatted = normalizeProfileTextField(v).trim()
        return formatted ? `${k}: ${formatted}` : ''
      })
      .filter(Boolean)
      .join('\n')
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

export function normalizeCharacterRecord(raw: unknown): Record<string, unknown> {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const normalized: Record<string, unknown> = {
    ...c,
    id: typeof c.id === 'string' && c.id ? c.id : `char_${Date.now()}`,
    name: typeof c.name === 'string' && c.name ? c.name : String(c.id || 'Sem nome'),
    aliases: Array.isArray(c.aliases) ? c.aliases.filter((a): a is string => typeof a === 'string') : [],
    role: normalizeProfileTextField(c.role),
    color: typeof c.color === 'string' && c.color ? c.color : '#6b7280',
    summary: normalizeProfileTextField(c.summary),
    traits: normalizeProfileTextField(c.traits),
    notes: normalizeProfileTextField(c.notes),
  }
  for (const field of CHARACTER_TEXT_FIELDS) {
    if (field in c && c[field] !== undefined) {
      normalized[field] = normalizeProfileTextField(c[field])
    }
  }
  return normalized
}

export async function readCharacters(booksRoot: string, bookId: string, scope: 'local' | 'effective' = 'local') {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const { bookDir } = loc
  const meta = await readBookMeta(path.join(bookDir, 'book.json'))
  // Local mutations must never copy inherited entries into a volume.
  if (scope === 'effective') return readBookEntities(loc, meta?.bookKind)
  return (await readEntitiesFromDir(bookDir, meta?.bookKind)).map(cleanEntry)
}

export async function saveCharacters(booksRoot: string, bookId: string, characters: unknown[]) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const meta = await readBookMeta(path.join(bookDir, 'book.json'))
  if (!meta || !Array.isArray(characters)) throw Error('Catálogo inválido.')
  await readCatalogFile(bookDir, meta.bookKind)
  const local = validatedCatalog(characters).filter((item) => item.scope !== 'collection')
  await writeJson(
    path.join(bookDir, entityFileNameForBookKind(meta.bookKind)),
    local.map(cleanEntry),
  )
}

export async function readTags(booksRoot: string, bookId: string) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  return readJson<BookTagsFile>(path.join(bookDir, 'tags.json'), { categories: [], marks: [] })
}

export async function saveTags(booksRoot: string, bookId: string, tags: unknown) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  await writeJson(path.join(bookDir, 'tags.json'), tags)
}

export async function readIllustrations(booksRoot: string, bookId: string) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  return normalizeIllustrationsList(
    await readJson<unknown[]>(path.join(bookDir, 'illustrations.json'), []),
  )
}

export async function saveIllustrations(booksRoot: string, bookId: string, illustrations: unknown[]) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  await writeJson(path.join(bookDir, 'illustrations.json'), normalizeIllustrationsList(illustrations))
}

export async function collectImagesRecursive(
  baseDir: string,
  currentDir: string,
  target: LibraryTarget,
  routeKey: 'assets' | 'references',
): Promise<BookAssetItem[]> {
  const info = await fs.lstat(currentDir).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (!info?.isDirectory()) return []
  const entries = await fs.readdir(currentDir, { withFileTypes: true })
  const results: BookAssetItem[] = []

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      const nested = await collectImagesRecursive(baseDir, fullPath, target, routeKey)
      results.push(...nested)
      continue
    }
    if (!entry.isFile()) continue
    const ext = path.extname(entry.name).toLowerCase()
    if (!ASSET_MIME_TYPES[ext]) continue
    const stat = await fs.stat(fullPath)
    const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/')
    const firstSlash = relPath.indexOf('/')
    const category = firstSlash > 0 ? relPath.slice(0, firstSlash) : undefined
    results.push({
      name: relPath,
      url: imageUrl(target, routeKey, relPath),
      size: stat.size,
      category,
    })
  }

  return results
}

function upsertRecordById<T extends Record<string, unknown>>(
  list: T[],
  item: T,
  idField = 'id',
): { next: T[]; action: 'inserted' | 'updated' } {
  const id = String(item[idField] || '').trim()
  if (!id) throw new Error(`Campo "${idField}" é obrigatório.`)
  const idx = list.findIndex((entry) => String(entry[idField] || '') === id)
  if (idx === -1) {
    return { next: [...list, item], action: 'inserted' }
  }
  const next = [...list]
  next[idx] = { ...list[idx], ...item }
  return { next, action: 'updated' }
}

export async function searchBook(
  booksRoot: string,
  bookId: string,
  query: string,
  lang?: string,
): Promise<Array<{ chapterId: string; chapterTitle: string; paragraphIndex: number; snippet: string }>> {
  const q = query.trim().toLowerCase()
  if (q.length < 2) throw new Error('Informe ao menos 2 caracteres para buscar.')

  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const meta = await readBookMeta(path.join(bookDir, 'book.json'))
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)

  const matches: Array<{
    chapterId: string
    chapterTitle: string
    paragraphIndex: number
    snippet: string
  }> = []

  const ordered = [...meta.chapters].sort((a, b) => a.order - b.order)
  for (const ch of ordered) {
    const filePath = resolveChapterPath(bookDir, ch.file, lang)
    let raw = ''
    try {
      raw = await fs.readFile(filePath, 'utf-8')
    } catch {
      continue
    }
    const paragraphs = raw.split(/\n{2,}/).filter((p) => p.trim().length > 0)
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i]
      const pos = p.toLowerCase().indexOf(q)
      if (pos === -1) continue
      const start = Math.max(0, pos - 60)
      const end = Math.min(p.length, pos + q.length + 80)
      const snippet = `${start > 0 ? '...' : ''}${p.slice(start, end).replace(/\s+/g, ' ')}${end < p.length ? '...' : ''}`
      matches.push({
        chapterId: ch.id,
        chapterTitle: ch.title,
        paragraphIndex: i,
        snippet,
      })
      if (matches.length >= 40) return matches
    }
  }

  return matches
}

export async function upsertPart(
  booksRoot: string,
  bookId: string,
  part: { id: string; title: string; order?: number },
): Promise<{ action: 'inserted' | 'updated'; parts: BookPartMeta[] }> {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readBookMeta(metaPath)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)

  const safeId = sanitizeSegment(part.id)
  if (safeId === 'pre-textuais' || safeId === 'pos-textuais') {
    throw new Error(`O ID "${safeId}" é reservado para seções fixas.`)
  }
  const existingIdx = meta.parts.findIndex((p) => p.id === safeId)
  const nextOrder =
    part.order ??
    (existingIdx >= 0
      ? meta.parts[existingIdx].order
      : meta.parts.reduce((m, p) => Math.max(m, p.order), 0) + 1)

  const entry: BookPartMeta = { id: safeId, title: part.title.trim(), order: nextOrder }
  let action: 'inserted' | 'updated' = 'inserted'
  if (existingIdx >= 0) {
    meta.parts[existingIdx] = entry
    action = 'updated'
  } else {
    meta.parts.push(entry)
  }
  meta.updatedAt = new Date().toISOString()
  await writeJson(metaPath, meta)
  return { action, parts: [...meta.parts].sort((a, b) => a.order - b.order) }
}

export async function deletePart(
  booksRoot: string,
  bookId: string,
  partId: string,
): Promise<{ deleted: string }> {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readBookMeta(metaPath)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)

  const safeId = sanitizeSegment(partId)
  const linked = meta.chapters.filter((ch) => ch.partId === safeId)
  if (linked.length > 0) {
    throw new Error(
      `Não é possível excluir a parte "${safeId}" porque existem ${linked.length} capítulos vinculados a ela.`,
    )
  }
  meta.parts = meta.parts.filter((p) => p.id !== safeId)
  meta.updatedAt = new Date().toISOString()
  await writeJson(metaPath, meta)
  return { deleted: safeId }
}

export async function updateTranslationMeta(
  booksRoot: string,
  bookId: string,
  translation: {
    code: string
    label: string
    title?: string
    subtitle?: string
    description?: string
    chapterTitles?: Record<string, string>
  },
) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readBookMeta(metaPath)
  if (!meta) throw new Error(`Livro "${bookId}" não encontrado.`)

  const list = Array.isArray(meta.translations)
    ? (meta.translations as Array<Record<string, unknown>>)
    : []
  const { next, action } = upsertRecordById(
    list,
    { ...translation, code: translation.code.trim() },
    'code',
  )
  meta.translations = next
  meta.updatedAt = new Date().toISOString()
  await writeJson(metaPath, meta)
  return { action, translationsCount: next.length }
}

export async function upsertCharacter(
  booksRoot: string,
  bookId: string,
  character: Record<string, unknown>,
) {
  return upsertCharactersBatch(booksRoot, bookId, [character])
}

export async function upsertCharactersBatch(
  booksRoot: string,
  bookId: string,
  characters: Array<Record<string, unknown>>,
  replaceAll = false,
) {
  const local = await readCharacters(booksRoot, bookId)
  const inherited = new Set(
    (await readCharacters(booksRoot, bookId, 'effective'))
      .filter((c) => c.scope === 'collection')
      .map((c) => c.id),
  )
  if (characters.some((c) => c.scope === 'collection' || inherited.has(c.id)))
    throw Error('Ficha compartilhada. Edite a coleção com gw_mutate_collection.')
  const baseList = replaceAll ? [] : local
  let next = [...baseList]
  let inserted = 0
  let updated = 0

  for (const character of characters) {
    const existing = next.find((c) => String(c.id || '') === String(character.id || ''))
    const normalized = normalizeCharacterRecord({
      ...existing,
      ...character,
    })
    const res = upsertRecordById(next, normalized)
    next = res.next
    if (res.action === 'inserted') inserted++
    else updated++
  }

  await saveCharacters(booksRoot, bookId, next)
  return {
    action: characters.length === 1 ? (inserted === 1 ? 'inserted' : 'updated') : 'batch',
    inserted,
    updated,
    count: next.length,
  }
}

export async function deleteCharacter(booksRoot: string, bookId: string, characterId: string) {
  const list = (await readCharacters(booksRoot, bookId)) as Array<Record<string, unknown>>
  if (!list.some(c=>c.id===characterId)) throw Error('Ficha local não encontrada.')
  const next = list.filter((c) => String(c.id || '') !== characterId)
  await saveCharacters(booksRoot, bookId, next)
  return { deleted: characterId, count: next.length }
}

export async function upsertIllustration(
  booksRoot: string,
  bookId: string,
  illustration: Record<string, unknown>,
) {
  return upsertIllustrationsBatch(booksRoot, bookId, [illustration])
}

export async function upsertIllustrationsBatch(
  booksRoot: string,
  bookId: string,
  illustrations: Array<Record<string, unknown>>,
  replaceAll = false,
) {
  const baseList = replaceAll ? [] : ((await readIllustrations(booksRoot, bookId)) as Array<Record<string, unknown>>)
  let next = [...baseList]
  let inserted = 0
  let updated = 0

  for (const illustration of illustrations) {
    const res = upsertRecordById(next, illustration)
    next = res.next
    if (res.action === 'inserted') inserted++
    else updated++
  }

  await saveIllustrations(booksRoot, bookId, next)
  return {
    action: illustrations.length === 1 ? (inserted === 1 ? 'inserted' : 'updated') : 'batch',
    inserted,
    updated,
    count: next.length,
  }
}

export async function deleteIllustration(booksRoot: string, bookId: string, illustrationId: string) {
  const list = (await readIllustrations(booksRoot, bookId)) as Array<Record<string, unknown>>
  const next = list.filter((i) => String(i.id || '') !== illustrationId)
  await saveIllustrations(booksRoot, bookId, next)
  return { deleted: illustrationId, count: next.length }
}

function splitParagraphsForAnchor(content: string): string[] {
  return content
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

function normalizeAnchorText(value: string): string {
  return value
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function tokenizeAnchorText(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/i)
    .filter((w) => w.length >= 3)
}

function computeAnchorInContent(
  content: string,
  quote: string,
): { prefix?: string; suffix?: string; paragraphIndex?: number } {
  const cleanQuote = quote.trim()
  if (!cleanQuote || !content) return {}
  const paragraphs = splitParagraphsForAnchor(content)
  const normQuote = normalizeAnchorText(cleanQuote)
  for (let i = 0; i < paragraphs.length; i += 1) {
    const norm = paragraphs[i].replace(/\s+/g, ' ').trim()
    const idx = norm.toLowerCase().indexOf(normQuote)
    if (idx !== -1) {
      const prefix = norm.slice(Math.max(0, idx - 36), idx).trim()
      const suffix = norm.slice(idx + normQuote.length, idx + normQuote.length + 36).trim()
      return {
        ...(prefix ? { prefix } : {}),
        ...(suffix ? { suffix } : {}),
        paragraphIndex: i,
      }
    }
  }
  return {}
}

function evaluateMarkAnchorInContent(
  mark: Record<string, unknown>,
  content: string,
): { anchorStatus: 'chapter' | 'exact' | 'fuzzy' | 'unanchored'; resolvedParagraphIndex?: number } {
  const cleanQuote = String(mark.quote || '').trim()
  if (!cleanQuote) return { anchorStatus: 'chapter' }
  if (!content) return { anchorStatus: 'unanchored' }

  const paragraphs = splitParagraphsForAnchor(content)
  const normQuote = normalizeAnchorText(cleanQuote)
  const savedIdx = typeof mark.paragraphIndex === 'number' ? mark.paragraphIndex : undefined

  let bestExact: number | undefined
  let bestDist = Number.POSITIVE_INFINITY
  for (let i = 0; i < paragraphs.length; i += 1) {
    if (normalizeAnchorText(paragraphs[i]).includes(normQuote)) {
      const dist = savedIdx !== undefined ? Math.abs(i - savedIdx) : i
      if (dist < bestDist) {
        bestDist = dist
        bestExact = i
      }
    }
  }
  if (bestExact !== undefined) {
    return { anchorStatus: 'exact', resolvedParagraphIndex: bestExact }
  }

  const uniqueTokens = Array.from(new Set(tokenizeAnchorText(cleanQuote)))
  if (uniqueTokens.length === 0) return { anchorStatus: 'unanchored' }
  const normPrefix = mark.prefix ? normalizeAnchorText(String(mark.prefix)) : ''
  const normSuffix = mark.suffix ? normalizeAnchorText(String(mark.suffix)) : ''

  let bestScore = 0
  let bestFuzzy: number | undefined
  for (let i = 0; i < paragraphs.length; i += 1) {
    const normPara = normalizeAnchorText(paragraphs[i])
    const tokenSet = new Set(tokenizeAnchorText(normPara))
    if (tokenSet.size === 0) continue
    let hits = 0
    for (const tok of uniqueTokens) {
      if (tokenSet.has(tok)) hits += 1
    }
    let score = hits / uniqueTokens.length
    if (normPrefix.length >= 6 && normPara.includes(normPrefix)) score += 0.2
    if (normSuffix.length >= 6 && normPara.includes(normSuffix)) score += 0.2
    if (savedIdx !== undefined && Math.abs(i - savedIdx) <= 1) score += 0.08
    if (score > bestScore) {
      bestScore = score
      bestFuzzy = i
    }
  }
  if (bestFuzzy !== undefined && bestScore >= 0.55) {
    return { anchorStatus: 'fuzzy', resolvedParagraphIndex: bestFuzzy }
  }
  return { anchorStatus: 'unanchored' }
}

async function reanchorChapterMarks(
  booksRoot: string,
  bookId: string,
  chapterId: string,
  content: string,
  replacement?: { search: string; replace: string },
): Promise<void> {
  const tags = await readTags(booksRoot, bookId)
  const marks = (tags.marks || []) as Array<Record<string, unknown>>
  let changed = false

  const nextMarks = marks.map((mark) => {
    if (String(mark.chapterId || '') !== chapterId) return mark
    let quote = String(mark.quote || '').trim()
    if (!quote) return mark

    // Auto-heal quote when a surgical replacement directly edited the quoted text
    if (replacement && replacement.search && quote.includes(replacement.search)) {
      const healed = quote.split(replacement.search).join(replacement.replace).trim()
      if (healed && healed !== quote) {
        quote = healed
        changed = true
      }
    }

    const fresh = computeAnchorInContent(content, quote)
    if (fresh.paragraphIndex !== undefined) {
      if (
        fresh.paragraphIndex !== mark.paragraphIndex ||
        fresh.prefix !== mark.prefix ||
        fresh.suffix !== mark.suffix ||
        quote !== mark.quote
      ) {
        changed = true
        return {
          ...mark,
          quote,
          ...fresh,
        }
      }
    } else if (quote !== mark.quote) {
      return { ...mark, quote }
    }
    return mark
  })

  if (changed) {
    await saveTags(booksRoot, bookId, { ...tags, marks: nextMarks })
  }
}

export async function readTagsWithAnchorStatus(booksRoot: string, bookId: string) {
  const bundle = await loadBookBundle(booksRoot, bookId)
  const tags = await readTags(booksRoot, bookId)
  const marks = (tags.marks || []) as Array<Record<string, unknown>>
  const chaptersContent = bundle?.chaptersContent || {}

  const enrichedMarks = marks.map((mark) => {
    const chId = String(mark.chapterId || '')
    const primary = evaluateMarkAnchorInContent(mark, chaptersContent[chId] || '')
    if (primary.anchorStatus !== 'unanchored') {
      return { ...mark, ...primary, resolvedChapterId: chId }
    }
    for (const [otherId, otherContent] of Object.entries(chaptersContent)) {
      if (otherId === chId || !otherContent) continue
      const rescue = evaluateMarkAnchorInContent(mark, otherContent)
      if (rescue.anchorStatus === 'exact' || rescue.anchorStatus === 'fuzzy') {
        return { ...mark, ...rescue, resolvedChapterId: otherId, movedFromChapter: true }
      }
    }
    return { ...mark, ...primary, resolvedChapterId: chId }
  })

  const unanchoredCount = enrichedMarks.filter((m) => m.anchorStatus === 'unanchored').length
  return { ...tags, marks: enrichedMarks, unanchoredCount }
}

export async function addMark(
  booksRoot: string,
  bookId: string,
  mark: { id?: string; chapterId: string; categoryId: string; quote?: string; note?: string },
) {
  const tags = await readTags(booksRoot, bookId)
  const marks = (tags.marks || []) as Array<Record<string, unknown>>
  const cleanQuote = (mark.quote || '').trim()

  let anchor: { prefix?: string; suffix?: string; paragraphIndex?: number } = {}
  if (cleanQuote) {
    try {
      const ch = await readChapter(booksRoot, bookId, mark.chapterId)
      anchor = computeAnchorInContent(ch.content || '', cleanQuote)
    } catch {
      // Chapter may not exist yet; keep note unanchored safely
    }
  }

  const entry = {
    id: mark.id || `mark-${Date.now()}`,
    chapterId: mark.chapterId,
    categoryId: mark.categoryId,
    quote: cleanQuote,
    note: mark.note || '',
    ...anchor,
    createdAt: new Date().toISOString(),
  }
  const nextMarks = [...marks, entry]
  await saveTags(booksRoot, bookId, { ...tags, marks: nextMarks })
  return { ok: true, id: entry.id, count: nextMarks.length }
}

export async function deleteMark(booksRoot: string, bookId: string, markId: string) {
  const tags = await readTags(booksRoot, bookId)
  const marks = (tags.marks || []) as Array<Record<string, unknown>>
  const nextMarks = marks.filter((m) => String(m.id || '') !== markId)
  await saveTags(booksRoot, bookId, { ...tags, marks: nextMarks })
  return { deleted: markId, count: nextMarks.length }
}

export async function updateMark(
  booksRoot: string,
  bookId: string,
  markId: string,
  patch: { chapterId?: string; categoryId?: string; quote?: string; note?: string },
) {
  const tags = await readTags(booksRoot, bookId)
  const marks = (tags.marks || []) as Array<Record<string, unknown>>
  const idx = marks.findIndex((m) => String(m.id || '') === markId)
  if (idx === -1) throw new Error(`Nota/marcação "${markId}" não encontrada.`)

  const current = marks[idx]
  const nextChapterId = patch.chapterId !== undefined ? patch.chapterId : String(current.chapterId || '')
  const nextQuote = patch.quote !== undefined ? patch.quote.trim() : String(current.quote || '').trim()

  let anchorPatch: { prefix?: string; suffix?: string; paragraphIndex?: number } = {}
  if (patch.quote !== undefined || patch.chapterId !== undefined) {
    if (nextQuote && nextChapterId) {
      try {
        const ch = await readChapter(booksRoot, bookId, nextChapterId)
        anchorPatch = computeAnchorInContent(ch.content || '', nextQuote)
      } catch {
        anchorPatch = {}
      }
    } else {
      anchorPatch = { prefix: undefined, suffix: undefined, paragraphIndex: undefined }
    }
  }

  const updated = {
    ...current,
    ...(patch.chapterId !== undefined ? { chapterId: patch.chapterId } : {}),
    ...(patch.categoryId !== undefined ? { categoryId: patch.categoryId } : {}),
    ...(patch.quote !== undefined ? { quote: nextQuote } : {}),
    ...(patch.note !== undefined ? { note: patch.note } : {}),
    ...anchorPatch,
  }
  const nextMarks = [...marks]
  nextMarks[idx] = updated
  await saveTags(booksRoot, bookId, { ...tags, marks: nextMarks })
  return { ok: true, mark: updated }
}

export async function upsertTagCategory(
  booksRoot: string,
  bookId: string,
  category: { id?: string; name: string; color?: string; description?: string },
) {
  const tags = await readTags(booksRoot, bookId)
  const categories = (tags.categories || []) as Array<Record<string, unknown>>
  const catId = category.id?.trim() || `cat-${Date.now()}`
  const idx = categories.findIndex((c) => String(c.id || '') === catId)
  const entry = {
    id: catId,
    name: category.name.trim(),
    color: category.color?.trim() || '#2563eb',
    description: category.description?.trim() || '',
  }
  const nextCategories = [...categories]
  let action: 'inserted' | 'updated' = 'inserted'
  if (idx === -1) {
    nextCategories.push(entry)
  } else {
    nextCategories[idx] = { ...categories[idx], ...entry }
    action = 'updated'
  }
  await saveTags(booksRoot, bookId, { ...tags, categories: nextCategories })
  return { ok: true, action, category: entry, count: nextCategories.length }
}

export async function deleteTagCategory(booksRoot: string, bookId: string, categoryId: string) {
  const tags = await readTags(booksRoot, bookId)
  const categories = (tags.categories || []) as Array<Record<string, unknown>>
  const nextCategories = categories.filter((c) => String(c.id || '') !== categoryId)
  await saveTags(booksRoot, bookId, { ...tags, categories: nextCategories })
  return { deleted: categoryId, count: nextCategories.length }
}
