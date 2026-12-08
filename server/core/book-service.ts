import fs from 'node:fs/promises'
import path from 'node:path'
import { getSectionPreset, type ChapterKind } from '../../src/lib/editorial-sections.ts'

export interface BookChapterMeta {
  id: string
  partId: string
  kind?: ChapterKind
  hideChrome?: boolean
  title: string
  status: string
  order: number
  file: string
}

export interface BookPartMeta {
  id: string
  title: string
  order: number
}

export interface BookMetaFile {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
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
  targetWords: number
  updatedAt: string
  chapterCount: number
  characterCount: number
  totalWords: number
}

export interface BookTagsFile {
  categories: unknown[]
  marks: unknown[]
}

export interface BookAssetItem {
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

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function writeFileAtomic(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath)
  await fs.mkdir(dir, { recursive: true })
  const tmpPath = path.join(dir, `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  await fs.writeFile(tmpPath, content, 'utf-8')
  await fs.rename(tmpPath, filePath)
}

async function writeJson(filePath: string, data: unknown): Promise<void> {
  await writeFileAtomic(filePath, JSON.stringify(data, null, 2) + '\n')
}

export async function listBooks(booksRoot: string): Promise<BookSummaryItem[]> {
  await fs.mkdir(booksRoot, { recursive: true })
  const entries = await fs.readdir(booksRoot, { withFileTypes: true })
  const summaries: BookSummaryItem[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const bookDir = path.join(booksRoot, entry.name)
    const meta = await readJson<BookMetaFile | null>(path.join(bookDir, 'book.json'), null)
    if (!meta) continue

    const characters = await readJson<unknown[]>(path.join(bookDir, 'characters.json'), [])
    let totalWords = 0
    for (const ch of meta.chapters) {
      try {
        const content = await fs.readFile(path.join(bookDir, ch.file), 'utf-8')
        totalWords += countWords(content)
      } catch {
        // Chapter file may not exist yet
      }
    }

    summaries.push({
      id: meta.id,
      title: meta.title,
      subtitle: meta.subtitle,
      author: meta.author,
      description: meta.description,
      targetWords: meta.targetWords,
      updatedAt: meta.updatedAt,
      chapterCount: meta.chapters.length,
      characterCount: characters.length,
      totalWords,
    })
  }

  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function createBook(
  booksRoot: string,
  input: {
    title: string
    subtitle?: string
    author?: string
    description?: string
    targetWords?: number
  },
): Promise<{ id: string }> {
  const id = slugifyId(input.title)
  const bookDir = resolveBookDir(booksRoot, id)
  const now = new Date().toISOString()
  const partId = 'textual'
  const chapterId = 'cap-01'
  const meta: BookMetaFile = {
    id,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || '',
    author: input.author?.trim() || 'Sérgio Luciano Jr.',
    description: input.description?.trim() || '',
    targetWords: input.targetWords || 40000,
    createdAt: now,
    updatedAt: now,
    parts: [
      { id: 'pre-textuais', title: 'Pré-textual', order: 1 },
      { id: 'textual', title: 'Textual', order: 2 },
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

  await writeJson(path.join(bookDir, 'book.json'), meta)
  await writeJson(path.join(bookDir, 'characters.json'), [])
  await writeJson(path.join(bookDir, 'illustrations.json'), [])
  await writeJson(path.join(bookDir, 'tags.json'), {
    categories: [
      { id: 'arco', name: 'Arco Narrativo', color: '#2563eb', description: 'Momentos-chave da trama' },
      { id: 'revisar', name: 'Revisar Depois', color: '#d97706', description: 'Trechos para lapidar' },
    ],
    marks: [],
  })
  await writeFileAtomic(
    path.join(bookDir, 'chapters/cap-01.md'),
    `# ${meta.title}\n\nComece a escrever aqui...\n`,
  )

  return { id }
}

export async function loadBookBundle(booksRoot: string, bookId: string) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  const meta = await readJson<BookMetaFile | null>(path.join(bookDir, 'book.json'), null)
  if (!meta) return null

  const characters = await readJson<unknown[]>(path.join(bookDir, 'characters.json'), [])
  const tags = await readJson<BookTagsFile>(path.join(bookDir, 'tags.json'), {
    categories: [],
    marks: [],
  })
  const illustrations = await readJson<unknown[]>(path.join(bookDir, 'illustrations.json'), [])

  const chaptersContent: Record<string, string> = {}
  for (const ch of meta.chapters) {
    try {
      chaptersContent[ch.id] = await fs.readFile(path.join(bookDir, ch.file), 'utf-8')
    } catch {
      chaptersContent[ch.id] = ''
    }
  }

  return { meta, characters, tags, illustrations, chaptersContent }
}

export async function getBookOverview(booksRoot: string, bookId: string) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  const meta = await readJson<BookMetaFile | null>(path.join(bookDir, 'book.json'), null)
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

  return {
    id: meta.id,
    title: meta.title,
    subtitle: meta.subtitle,
    author: meta.author,
    description: meta.description,
    targetWords: meta.targetWords,
    updatedAt: meta.updatedAt,
    parts: [...meta.parts].sort((a, b) => a.order - b.order),
    chapters,
    totalWords: chapters.reduce((acc, ch) => acc + ch.wordCount, 0),
  }
}

export async function updateBookMeta(
  booksRoot: string,
  bookId: string,
  meta: BookMetaFile,
): Promise<{ updatedAt: string }> {
  const bookDir = resolveBookDir(booksRoot, bookId)
  meta.updatedAt = new Date().toISOString()
  await writeJson(path.join(bookDir, 'book.json'), meta)
  return { updatedAt: meta.updatedAt }
}

function resolveChapterPath(bookDir: string, chapterFile: string, lang?: string): string {
  if (!lang?.trim()) {
    return path.join(bookDir, chapterFile)
  }
  const safeLang = sanitizeSegment(lang.trim())
  return path.join(bookDir, 'translations', safeLang, chapterFile)
}

export async function readChapter(booksRoot: string, bookId: string, chapterId: string, lang?: string) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  const safeChapterId = sanitizeSegment(chapterId)
  const meta = await readJson<BookMetaFile | null>(path.join(bookDir, 'book.json'), null)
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
  },
): Promise<{ updatedAt: string; wordCount: number; lang: string }> {
  const bookDir = resolveBookDir(booksRoot, bookId)
  const safeChapterId = sanitizeSegment(chapterId)
  const metaPath = path.join(bookDir, 'book.json')
  const meta = await readJson<BookMetaFile | null>(metaPath, null)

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
    } else if (options?.title || preset) {
      const nextOrder = meta.chapters.reduce((max, c) => Math.max(max, c.order), 0) + 1
      const resolvedKind = options?.kind || preset?.kind || 'chapter'
      const resolvedHideChrome = options?.hideChrome ?? preset?.hideChrome ?? false
      meta.chapters.push({
        id: safeChapterId,
        partId: options?.partId || meta.parts[0]?.id || 'parte-1',
        kind: resolvedKind,
        hideChrome: resolvedHideChrome || undefined,
        title: resolvedTitle,
        status: options?.status || 'rascunho',
        order: nextOrder,
        file: relFile,
      })
    }
    meta.updatedAt = updatedAt
    await writeJson(metaPath, meta)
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

  const nextContent = replaceAll ? content.split(search).join(replace) : content.replace(search, replace)
  const { updatedAt, wordCount, lang: savedLang } = await saveChapter(
    booksRoot,
    bookId,
    chapterId,
    nextContent,
    { lang },
  )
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
  const bookDir = resolveBookDir(booksRoot, bookId)
  const safeChapterId = sanitizeSegment(chapterId)
  const chapterPath = path.join(bookDir, 'chapters', `${safeChapterId}.md`)
  await fs.rm(chapterPath, { force: true })

  if (removeFromMeta) {
    const metaPath = path.join(bookDir, 'book.json')
    const meta = await readJson<BookMetaFile | null>(metaPath, null)
    if (meta) {
      meta.chapters = meta.chapters.filter((c) => c.id !== safeChapterId)
      meta.updatedAt = new Date().toISOString()
      await writeJson(metaPath, meta)
    }
  }
}

export async function readCharacters(booksRoot: string, bookId: string) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  return readJson<unknown[]>(path.join(bookDir, 'characters.json'), [])
}

export async function saveCharacters(booksRoot: string, bookId: string, characters: unknown[]) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  await writeJson(path.join(bookDir, 'characters.json'), characters)
}

export async function readTags(booksRoot: string, bookId: string) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  return readJson<BookTagsFile>(path.join(bookDir, 'tags.json'), { categories: [], marks: [] })
}

export async function saveTags(booksRoot: string, bookId: string, tags: unknown) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  await writeJson(path.join(bookDir, 'tags.json'), tags)
}

export async function readIllustrations(booksRoot: string, bookId: string) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  return readJson<unknown[]>(path.join(bookDir, 'illustrations.json'), [])
}

export async function saveIllustrations(booksRoot: string, bookId: string, illustrations: unknown[]) {
  const bookDir = resolveBookDir(booksRoot, bookId)
  await writeJson(path.join(bookDir, 'illustrations.json'), illustrations)
}

export async function collectImagesRecursive(
  baseDir: string,
  currentDir: string,
  bookId: string,
  routeKey: 'assets' | 'references',
): Promise<BookAssetItem[]> {
  await fs.mkdir(currentDir, { recursive: true })
  const entries = await fs.readdir(currentDir, { withFileTypes: true })
  const results: BookAssetItem[] = []

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      const nested = await collectImagesRecursive(baseDir, fullPath, bookId, routeKey)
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
    const encodedPath = relPath.split('/').map(encodeURIComponent).join('/')
    results.push({
      name: relPath,
      url: `/api/books/${encodeURIComponent(bookId)}/${routeKey}/${encodedPath}`,
      size: stat.size,
      category,
    })
  }

  return results
}
