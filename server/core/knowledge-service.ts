import fs from 'node:fs/promises'
import path from 'node:path'
import { resolveBookLocation } from './book-service.ts'
import {
  extractTextFromPdf,
  extractTextFromWord,
  wordFormat,
  isBase64PdfString,
  normalizePdfBuffer,
} from '@ghost/engine'

export const KNOWLEDGE_DIR_NAME = 'conhecimento'
const ALLOWED_EXTS = new Set([
  '.doc', '.docx', '.pdf',
  '.txt',
  '.md',
  '.csv',
  '.tsv',
  '.json',
  '.yaml',
  '.yml',
  '.xml',
  '.log',
])
const BINARY_EXTS = new Set(['.pdf', '.doc', '.docx'])
const MAX_KNOWLEDGE_FILE_BYTES = 2 * 1024 * 1024 // 2 MB for text/data
const MAX_BINARY_FILE_BYTES = 25 * 1024 * 1024 // 25 MB for PDF and Word references

function maxBytesForExt(ext: string): number {
  return BINARY_EXTS.has(ext) ? MAX_BINARY_FILE_BYTES : MAX_KNOWLEDGE_FILE_BYTES
}

export interface KnowledgeFileSummary {
  path: string
  name: string
  ext: string
  scope: 'book' | 'collection'
  sizeBytes: number
  updatedAt: string
  preview: string
}

export interface KnowledgeFileContent {
  path: string
  name: string
  ext: string
  scope: 'book' | 'collection'
  sizeBytes: number
  updatedAt: string
  content: string
  totalChars?: number
  offset?: number
  hasMore?: boolean
  nextOffset?: number
  pages?: number
}

export interface ReadKnowledgeOptions {
  offset?: number
  maxChars?: number
}

function sanitizeRelativeKnowledgePath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim()
  const segments = normalized
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s && s !== '.' && s !== '..')
    .map((s) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '-'),
    )
    .filter(Boolean)

  if (segments.length === 0) {
    throw new Error('Caminho de arquivo inválido.')
  }

  const last = segments[segments.length - 1]
  const ext = path.extname(last).toLowerCase()
  if (!ext) {
    segments[segments.length - 1] = `${last}.md`
  } else if (!ALLOWED_EXTS.has(ext)) {
    throw new Error(
      `Extensão não suportada (${ext}). Use arquivos de texto/dados (${Array.from(ALLOWED_EXTS).join(', ')}).`,
    )
  }

  return segments.join('/')
}

async function resolveScopeRootDir(
  booksRoot: string,
  bookId: string,
  requestedScope?: 'book' | 'collection',
): Promise<{
  scope: 'book' | 'collection'
  baseDir: string
  hasCollection: boolean
  bookDir: string
  collectionDir?: string
}> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const hasCollection = Boolean(loc.collectionDir)
  const scope: 'book' | 'collection' =
    requestedScope === 'collection' && loc.collectionDir ? 'collection' : 'book'
  const baseDir = path.join(
    scope === 'collection' && loc.collectionDir ? loc.collectionDir : loc.bookDir,
    KNOWLEDGE_DIR_NAME,
  )
  return {
    scope,
    baseDir,
    hasCollection,
    bookDir: loc.bookDir,
    collectionDir: loc.collectionDir,
  }
}

function resolveInsideDir(baseDir: string, relPath: string): string {
  const safeRel = sanitizeRelativeKnowledgePath(relPath)
  const resolvedBase = path.resolve(baseDir)
  const target = path.resolve(resolvedBase, safeRel)
  if (!target.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new Error('Acesso fora da pasta de conhecimento não permitido.')
  }
  return target
}

async function collectFromDir(
  rootDir: string,
  currentDir: string,
  scope: 'book' | 'collection',
): Promise<KnowledgeFileSummary[]> {
  let entries
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true })
  } catch {
    return []
  }

  const results: KnowledgeFileSummary[] = []
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      results.push(...(await collectFromDir(rootDir, full, scope)))
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      if (!ALLOWED_EXTS.has(ext)) continue
      const stat = await fs.stat(full)
      if (stat.size > maxBytesForExt(ext)) continue
      const rel = path.relative(rootDir, full).replace(/\\/g, '/')
      let preview = ''
      if (BINARY_EXTS.has(ext)) {
        preview = `Documento ${ext.slice(1).toUpperCase()} · ${(stat.size / 1024).toFixed(0)} KB`
      } else {
        const raw = await fs.readFile(full, 'utf-8').catch(() => '')
        preview = raw.replace(/\s+/g, ' ').trim().slice(0, 140)
      }
      results.push({
        path: rel,
        name: entry.name,
        ext,
        scope,
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
        preview,
      })
    }
  }
  return results
}

export async function listKnowledgeFiles(
  booksRoot: string,
  bookId: string,
): Promise<{ files: KnowledgeFileSummary[]; hasCollection: boolean }> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const bookFiles = await collectFromDir(
    path.join(loc.bookDir, KNOWLEDGE_DIR_NAME),
    path.join(loc.bookDir, KNOWLEDGE_DIR_NAME),
    'book',
  )
  const collectionFiles = loc.collectionDir
    ? await collectFromDir(
        path.join(loc.collectionDir, KNOWLEDGE_DIR_NAME),
        path.join(loc.collectionDir, KNOWLEDGE_DIR_NAME),
        'collection',
      )
    : []

  const files = [...collectionFiles, ...bookFiles].sort((a, b) =>
    a.path.localeCompare(b.path, 'pt-BR'),
  )
  return { files, hasCollection: Boolean(loc.collectionDir) }
}

export async function readKnowledgeFile(
  booksRoot: string,
  bookId: string,
  relPath: string,
  requestedScope?: 'book' | 'collection',
  options?: ReadKnowledgeOptions,
): Promise<KnowledgeFileContent> {
  const { scope, baseDir } = await resolveScopeRootDir(booksRoot, bookId, requestedScope)
  const target = resolveInsideDir(baseDir, relPath)
  const stat = await fs.stat(target)
  const ext = path.extname(target).toLowerCase()
  const maxBytes = maxBytesForExt(ext)
  if (stat.size > maxBytes) {
    throw new Error(`Arquivo excede o limite de ${Math.round(maxBytes / (1024 * 1024))} MB.`)
  }
  let rawText = ''
  let pages: number | undefined
  if (wordFormat(target)) {
    rawText = await extractTextFromWord(target, await fs.readFile(target))
  } else if (ext === '.pdf') {
    const buf = await fs.readFile(target)
    const extracted = await extractTextFromPdf(target, buf)
    pages = extracted.pages
    if (extracted.text) {
      rawText = extracted.text
    } else {
      rawText = `(PDF baseado em imagem ou sem camada de texto extraível: ${path.basename(target)}. Evite abrir PDFs muito grandes diretamente via read_file; use trechos menores ou converta para texto/Markdown.)`
    }
  } else {
    rawText = await fs.readFile(target, 'utf-8')
  }

  const totalChars = rawText.length
  const offset = Math.max(0, Math.floor(options?.offset ?? 0))
  const defaultMaxChars = BINARY_EXTS.has(ext) ? 24_000 : undefined
  const maxChars = options?.maxChars ?? defaultMaxChars
  let content = rawText
  let hasMore = false
  let nextOffset: number | undefined

  if (typeof maxChars === 'number' && maxChars > 0 && (offset > 0 || totalChars > maxChars)) {
    const slice = rawText.slice(offset, offset + maxChars)
    const end = offset + slice.length
    hasMore = end < totalChars
    nextOffset = hasMore ? end : undefined
    const header =
      ext === '.pdf'
        ? `[PDF: ${path.basename(target)}${pages ? ` · ${pages} páginas` : ''} | trecho ${offset}–${end} de ${totalChars} caracteres${hasMore ? ` | use offset=${nextOffset} para continuar ou gw_search_knowledge para buscar termos` : ' | fim do documento'}]\n\n`
        : `[Arquivo: ${path.basename(target)} | trecho ${offset}–${end} de ${totalChars} caracteres${hasMore ? ` | use offset=${nextOffset} para continuar` : ' | fim do arquivo'}]\n\n`
    content = `${header}${slice}`
  } else if (ext === '.pdf') {
    content = `[PDF: ${path.basename(target)}${pages ? ` · ${pages} páginas` : ''} | ${totalChars} caracteres]\n\n${rawText}`
  }

  const safeRel = path.relative(path.resolve(baseDir), target).replace(/\\/g, '/')
  return {
    path: safeRel,
    name: path.basename(target),
    ext,
    scope,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    content,
    totalChars,
    offset,
    hasMore,
    nextOffset,
    pages,
  }
}

export async function readKnowledgeBinaryFile(
  booksRoot: string,
  bookId: string,
  relPath: string,
  requestedScope?: 'book' | 'collection',
): Promise<{ buffer: Buffer; name: string; ext: string }> {
  const { baseDir } = await resolveScopeRootDir(booksRoot, bookId, requestedScope)
  const target = resolveInsideDir(baseDir, relPath)
  const stat = await fs.stat(target)
  const ext = path.extname(target).toLowerCase()
  const maxBytes = maxBytesForExt(ext)
  if (stat.size > maxBytes) {
    throw new Error(`Arquivo excede o limite de ${Math.round(maxBytes / (1024 * 1024))} MB.`)
  }
  const rawBuffer = await fs.readFile(target)
  const buffer = ext === '.pdf' ? normalizePdfBuffer(rawBuffer) : rawBuffer
  return { buffer, name: path.basename(target), ext }
}

export async function saveKnowledgeBinaryFile(
  booksRoot: string,
  bookId: string,
  relPath: string,
  buffer: Buffer,
  requestedScope?: 'book' | 'collection',
): Promise<KnowledgeFileSummary> {
  const { scope, baseDir } = await resolveScopeRootDir(booksRoot, bookId, requestedScope)
  const target = resolveInsideDir(baseDir, relPath)
  const ext = path.extname(target).toLowerCase()
  const finalBuffer = ext === '.pdf' ? normalizePdfBuffer(buffer) : buffer
  const maxBytes = maxBytesForExt(ext)
  if (finalBuffer.length > maxBytes) {
    throw new Error(`Arquivo excede o limite de ${Math.round(maxBytes / (1024 * 1024))} MB.`)
  }
  await fs.mkdir(path.dirname(target), { recursive: true })
  if (wordFormat(target)) await extractTextFromWord(target, finalBuffer)
  await fs.writeFile(target, finalBuffer)
  const stat = await fs.stat(target)
  const safeRel = path.relative(path.resolve(baseDir), target).replace(/\\/g, '/')
  return {
    path: safeRel,
    name: path.basename(target),
    ext,
    scope,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    preview:
      BINARY_EXTS.has(ext)
        ? `Documento ${ext.slice(1).toUpperCase()} · ${(stat.size / 1024).toFixed(0)} KB`
        : finalBuffer.toString('utf-8').replace(/\s+/g, ' ').trim().slice(0, 140),
  }
}

export async function saveKnowledgeFile(
  booksRoot: string,
  bookId: string,
  relPath: string,
  content: string,
  requestedScope?: 'book' | 'collection',
): Promise<KnowledgeFileSummary> {
  const ext = path.extname(relPath).toLowerCase()
  if (wordFormat(relPath.trim())) throw Error('Use o envio de arquivo para importar um documento Word.')
  if (ext === '.pdf' && isBase64PdfString(content)) {
    const cleaned = content.trim().replace(/^data:application\/pdf;base64,/i, '')
    return saveKnowledgeBinaryFile(
      booksRoot,
      bookId,
      relPath,
      Buffer.from(cleaned, 'base64'),
      requestedScope,
    )
  }
  const byteLen = Buffer.byteLength(content, 'utf-8')
  if (byteLen > MAX_KNOWLEDGE_FILE_BYTES) {
    throw new Error('Conteúdo excede o limite de 2 MB por arquivo.')
  }
  const { scope, baseDir } = await resolveScopeRootDir(booksRoot, bookId, requestedScope)
  const target = resolveInsideDir(baseDir, relPath)
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, content, 'utf-8')
  const stat = await fs.stat(target)
  const safeRel = path.relative(path.resolve(baseDir), target).replace(/\\/g, '/')
  return {
    path: safeRel,
    name: path.basename(target),
    ext: path.extname(target).toLowerCase(),
    scope,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    preview: content.replace(/\s+/g, ' ').trim().slice(0, 140),
  }
}

export async function deleteKnowledgeFile(
  booksRoot: string,
  bookId: string,
  relPath: string,
  requestedScope?: 'book' | 'collection',
): Promise<{ ok: boolean; path: string; scope: 'book' | 'collection' }> {
  const { scope, baseDir } = await resolveScopeRootDir(booksRoot, bookId, requestedScope)
  const target = resolveInsideDir(baseDir, relPath)
  await fs.rm(target, { force: true })
  const safeRel = path.relative(path.resolve(baseDir), target).replace(/\\/g, '/')
  return { ok: true, path: safeRel, scope }
}

export async function searchKnowledgeFiles(
  booksRoot: string,
  bookId: string,
  query: string,
): Promise<
  Array<{
    path: string
    scope: 'book' | 'collection'
    matches: Array<{ line: number; text: string }>
  }>
> {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const { files } = await listKnowledgeFiles(booksRoot, bookId)
  const hits: Array<{
    path: string
    scope: 'book' | 'collection'
    matches: Array<{ line: number; text: string }>
  }> = []

  for (const file of files) {
    try {
      const full = await readKnowledgeFile(booksRoot, bookId, file.path, file.scope, {
        offset: 0,
        maxChars: 500_000,
      })
      const lines = full.content.split('\n')
      const matches: Array<{ line: number; text: string }> = []
      for (let i = 0; i < lines.length; i += 1) {
        if (lines[i].toLowerCase().includes(needle)) {
          matches.push({ line: i + 1, text: lines[i].trim().slice(0, 220) })
          if (matches.length >= 10) break
        }
      }
      if (matches.length > 0 || file.path.toLowerCase().includes(needle)) {
        hits.push({ path: file.path, scope: file.scope, matches })
      }
    } catch {
      // skip unreadable files
    }
  }
  return hits
}
