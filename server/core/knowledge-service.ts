import { researchInventory } from './research.ts'
import {
  KnowledgeConflict,
  knowledgeAccess,
  accessCommand,
  folderKey,
  layoutCommand,
} from './knowledge-access.ts'
import type { KnowledgeFileSummary } from '../../src/types/book.ts'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import {
  libraryLocation,
  withLibraryWrite,
  type LibraryLocation,
  type LibraryTarget,
} from './library-location.ts'
import {
  recordBookSnapshot,
  extractTextFromPdf,
  extractTextFromWord,
  wordFormat,
  isBase64PdfString,
  normalizePdfBuffer,
} from '@ghost/engine'

export const KNOWLEDGE_DIR_NAME = 'conhecimento'
const ALLOWED_EXTS = new Set([
  '.doc',
  '.docx',
  '.pdf',
  '.txt',
  '.md',
  '.markdown',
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

export type { KnowledgeFileSummary }
type Scope = KnowledgeFileSummary['scope']
export interface KnowledgeFileContent extends Omit<KnowledgeFileSummary, 'preview'> {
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
  if (rawPath.split(/[\\/]/).some((part) => part.trim() === '..')) throw Error('Caminho inválido.')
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

export { KnowledgeConflict } from './knowledge-access.ts'

type KnowledgeLocation = Pick<LibraryLocation, 'bookDir' | 'collectionDir'>

function scopeDir(loc: KnowledgeLocation, scope: Scope) {
  const parent = scope === 'collection' ? loc.collectionDir : loc.bookDir
  if (!loc.bookDir && scope === 'book') throw Error('Selecione um volume para esta operação.')
  if (!parent) throw Error('Este livro não pertence a uma coleção.')
  return path.join(parent, KNOWLEDGE_DIR_NAME)
}

async function entry(file: string) {
  try {
    const stat = await fs.lstat(file)
    if (stat.isSymbolicLink()) throw Error('Links simbólicos não são permitidos no conhecimento.')
    return stat
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

// A moved chapter reference keeps its relative path. Only unscoped reads inherit
// the collection. Never redirect a write or deletion to a different scope.
async function locate(loc: LibraryLocation, relPath: string, scope: Scope, exact = false) {
  const base = scopeDir(loc, scope)
  const safe = sanitizeRelativeKnowledgePath(relPath)
  if (safe.split('/').some((part) => part.startsWith('.'))) throw Error('Caminho inválido.')
  await entry(base)
  async function resolve(relative: string) {
    let target = base
    for (const part of relative.split('/')) {
      target = path.join(target, part)
      await entry(target)
    }
    return { target, scope, path: relative }
  }
  // Existing files may have been placed on disk with spaces or accents.
  if (
    safe !== relPath &&
    ALLOWED_EXTS.has(path.extname(relPath).toLowerCase()) &&
    relPath
      .split('/')
      .every((part) => !!part && !part.startsWith('.') && !/[\\\x00-\x1f]/.test(part))
  ) {
    const original = await resolve(relPath)
    if (exact || (await entry(original.target))) return original
  }
  return resolve(safe)
}

async function locateRead(root: string, bookId: LibraryTarget, file: string, scope?: Scope) {
  const loc = await libraryLocation(root, bookId)
  let selected = await locate(loc, file, scope ?? (loc.bookDir ? 'book' : 'collection'))
  if (!scope && loc.bookDir && loc.collectionDir && !(await entry(selected.target)))
    selected = await locate(loc, file, 'collection')
  const access = await knowledgeAccess(loc, selected.scope)
  access.check(selected.path)
  return selected
}

async function describe(
  target: string,
  rel: string,
  scope: Scope,
  stat: import('node:fs').Stats,
  hidePreview = false,
): Promise<KnowledgeFileSummary> {
  const ext = path.extname(target).toLowerCase()
  const preview = hidePreview
    ? ''
    : BINARY_EXTS.has(ext)
      ? `Documento ${ext.slice(1).toUpperCase()} · ${(stat.size / 1024).toFixed(0)} KB`
      : (await fs.readFile(target, 'utf8').catch(() => ''))
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 140)
  return {
    path: rel,
    name: path.basename(target),
    ext,
    scope,
    sizeBytes: stat.size,
    updatedAt: stat.mtime.toISOString(),
    preview,
  }
}

// Listing, vector indexing and cache invalidation must see the same scope and paths.
type Tree = Awaited<ReturnType<typeof knowledgeAccess>>['tree']
export async function* knowledgeEntries(
  loc: KnowledgeLocation,
  manage = false,
  volume?: string,
  trees?: Tree[],
) {
  for (const scope of ['book', 'collection'] as const) {
    if (scope === 'collection' ? !loc.collectionDir : !loc.bookDir) continue
    const access = await knowledgeAccess(loc, scope, volume)
    trees?.push(access.tree)
    const base = scopeDir(loc, scope)
    if (!(await entry(base))) continue
    for await (const item of walkKnowledge(base, base, scope)) {
      const state = access.status(item.rel)
      if (loc.bookDir && !manage && state && !state.active) continue
      yield { ...item, access: manage ? state : undefined }
    }
  }
}

type KnowledgeEntry = {
  target: string
  rel: string
  scope: Scope
  ext: string
  stat: import('node:fs').Stats
}

async function* walkKnowledge(
  base: string,
  dir: string,
  scope: Scope,
): AsyncGenerator<KnowledgeEntry> {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  for (const item of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (item.name.startsWith('.')) continue
    const target = path.join(dir, item.name)
    if (item.isDirectory()) yield* walkKnowledge(base, target, scope)
    else if (item.isFile()) {
      const ext = path.extname(item.name).toLowerCase()
      if (!ALLOWED_EXTS.has(ext)) continue
      const stat = await entry(target)
      if (!stat || stat.size > maxBytesForExt(ext)) continue
      yield { target, rel: path.relative(base, target).split(path.sep).join('/'), scope, ext, stat }
    }
  }
}

export async function listKnowledgeFiles(
  booksRoot: string,
  bookId: LibraryTarget,
  manage = false,
  volume?: string,
) {
  const loc = await libraryLocation(booksRoot, bookId)
  const trees: Tree[] = []
  const files: KnowledgeFileSummary[] = []
  for await (const { target, rel, scope, stat, access } of knowledgeEntries(
    loc,
    manage,
    volume,
    trees,
  )) {
    const file = await describe(target, rel, scope, stat, !!loc.bookDir && access?.active === false)
    if (access) file.access = access
    files.push(file)
  }
  files.sort((a, b) => a.path.localeCompare(b.path, 'pt-BR'))
  return { files, ...(manage ? { trees } : {}), hasCollection: Boolean(loc.collectionDir) }
}

export async function readKnowledgeFile(
  booksRoot: string,
  bookId: LibraryTarget,
  relPath: string,
  requestedScope?: 'book' | 'collection',
  options?: ReadKnowledgeOptions,
): Promise<KnowledgeFileContent> {
  const {
    scope,
    target,
    path: safeRel,
  } = await locateRead(booksRoot, bookId, relPath, requestedScope)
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
  bookId: LibraryTarget,
  relPath: string,
  requestedScope?: 'book' | 'collection',
): Promise<{ buffer: Buffer; name: string; ext: string }> {
  const { target } = await locateRead(booksRoot, bookId, relPath, requestedScope)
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

const filePath = z.string().trim().min(1)
const scope = z.enum(['book', 'collection'])
const revision = z.string().min(1)
export const knowledgeSave = z.object({
  path: filePath,
  content: z.string(),
  scope: scope.optional(),
  encoding: z.enum(['base64', 'utf-8']).optional(),
  createOnly: z.boolean().optional(),
  expectedRevision: revision.optional(),
})
export const knowledgeMove = z.object({ path: filePath, expectedRevision: revision }).strict()
type Write = {
  action: 'save'
  path: string
  scope?: Scope
  content: string | Buffer
  createOnly?: boolean
  expectedRevision?: string
}
type Move = { action: 'move'; path: string; expectedRevision: string }
type Delete = { action: 'delete'; path: string; scope?: Scope; expectedRevision?: string }

async function transfer(loc: LibraryLocation, source: string, rel: string) {
  const destination = await locate(loc, rel, 'collection', true)
  await fs.mkdir(path.dirname(destination.target), { recursive: true })
  // Both directories belong to one collection. link is exclusive and publishes
  // the complete original bytes, including Word and PDF, before removing the old name.
  await fs.link(source, destination.target)
  try {
    await fs.unlink(source)
  } catch (error) {
    await fs.unlink(destination.target)
    throw error
  }
  return destination
}

function payload(target: string, content: string | Buffer) {
  const ext = path.extname(target).toLowerCase()
  if (typeof content === 'string') {
    if (wordFormat(target)) throw Error('Use o envio de arquivo para importar um documento Word.')
    if (ext === '.pdf' && isBase64PdfString(content))
      content = Buffer.from(content.trim().replace(/^data:application\/pdf;base64,/i, ''), 'base64')
  }
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content)
  const result = ext === '.pdf' ? normalizePdfBuffer(bytes) : bytes
  if (result.length > maxBytesForExt(ext)) throw Error('Arquivo excede o limite permitido.')
  return result
}

async function writeKnowledge(loc: LibraryLocation, op: Write | Move | Delete) {
  const file = await locate(
    loc,
    op.path,
    op.action === 'move' ? 'book' : (op.scope ?? (loc.bookDir ? 'book' : 'collection')),
  )
  const access = await knowledgeAccess(loc, file.scope)
  access.check(file.path)
  if (op.action === 'move') (await knowledgeAccess(loc, 'collection')).check(file.path)
  const stat = await entry(file.target)
  if (op.expectedRevision !== undefined && stat?.mtime.toISOString() !== op.expectedRevision)
    throw new KnowledgeConflict('O arquivo mudou ou foi movido. Atualize antes de continuar.')
  if (op.action === 'delete') {
    await fs.rm(file.target, { force: true })
    await access.forget(file.path)
    return { path: file.path, scope: file.scope }
  }
  try {
    if (op.action === 'move') {
      if (!stat?.isFile()) throw Error('Arquivo não encontrado neste livro.')
      if (stat.size > maxBytesForExt(path.extname(file.path).toLowerCase()))
        throw Error('Arquivo excede o limite permitido.')
      const moved = await transfer(loc, file.target, file.path)
      await access.forget(file.path)
      return { file: await describe(moved.target, moved.path, moved.scope, stat) }
    }
    const bytes = payload(file.target, op.content)
    if (wordFormat(file.target)) await extractTextFromWord(file.target, bytes)
    await fs.mkdir(path.dirname(file.target), { recursive: true })
    if (op.createOnly) await fs.writeFile(file.target, bytes, { flag: 'wx' })
    else {
      const temp = path.join(path.dirname(file.target), '.tmp-' + randomUUID())
      try {
        await fs.writeFile(temp, bytes, { flag: 'wx' })
        await fs.rename(temp, file.target)
      } finally {
        await fs.rm(temp, { force: true })
      }
    }
    return { file: await describe(file.target, file.path, file.scope, await fs.stat(file.target)) }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EEXIST')
      throw new KnowledgeConflict(
        'Já existe um arquivo com esse caminho no destino. Nenhum arquivo foi substituído.',
      )
    throw err
  }
}

export async function mutateKnowledge(
  root: string,
  bookId: LibraryTarget,
  op: Write | Move | Delete,
) {
  return withLibraryWrite(root, bookId, async (loc) => {
    const result = await writeKnowledge(loc, op)
    const snapshot = await recordBookSnapshot(
      loc.gitRoot,
      'Knowledge · ' + op.action + ' · ' + op.path,
    ).catch(() => undefined)
    return { ok: true, ...result, snapshotHash: snapshot?.hash }
  })
}

export async function saveKnowledgeFile(
  root: string,
  bookId: LibraryTarget,
  path: string,
  content: string,
  scope?: Scope,
) {
  return (await mutateKnowledge(root, bookId, { action: 'save', path, content, scope })).file!
}
export async function saveKnowledgeBinaryFile(
  root: string,
  bookId: LibraryTarget,
  path: string,
  content: Buffer,
  scope?: Scope,
) {
  return (await mutateKnowledge(root, bookId, { action: 'save', path, content, scope })).file!
}
export async function deleteKnowledgeFile(
  root: string,
  bookId: LibraryTarget,
  path: string,
  scope?: Scope,
) {
  return mutateKnowledge(root, bookId, { action: 'delete', path, scope })
}

export async function searchKnowledgeFiles(
  booksRoot: string,
  bookId: LibraryTarget,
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

export async function changeKnowledgeAccess(
  root: string,
  target: LibraryTarget,
  input: z.infer<typeof accessCommand>,
) {
  return withLibraryWrite(root, target, async (loc) => {
    const access = await knowledgeAccess(loc, input.scope, input.bookId, input.section)
    let name: string
    if (input.folderId) {
      if (
        input.expectedRevision !== access.revision ||
        (input.folderId !== 'root' &&
          !access.tree.folders.some((f) => f.folderId === input.folderId))
      )
        throw new KnowledgeConflict('A pasta mudou. Atualize antes de continuar.')
      name = folderKey(input.folderId)
    } else if (input.section !== 'materials') {
      const inventory = await researchInventory(loc, input.scope, input.section)
      if (inventory.get(input.path) !== input.expectedRevision)
        throw new KnowledgeConflict('O item mudou. Atualize antes de continuar.')
      name = input.path
    } else {
      const file = await locate(loc, input.path, input.scope)
      const stat = await entry(file.target)
      if (!stat?.isFile() || stat.mtime.toISOString() !== input.expectedRevision)
        throw new KnowledgeConflict('O material mudou. Atualize antes de continuar.')
      name = file.path
    }
    await access.change(name, input)
    await recordBookSnapshot(loc.gitRoot, 'Knowledge · access · ' + name).catch(() => undefined)
  })
}

export async function changeKnowledgeLayout(
  root: string,
  target: LibraryTarget,
  input: z.infer<typeof layoutCommand>,
) {
  return withLibraryWrite(root, target, async (loc) => {
    const { scope, change } = input
    if (scope === 'collection' && loc.bookDir)
      throw Error('Organize as pastas compartilhadas na coleção.')
    const access = await knowledgeAccess(loc, scope, undefined, input.section)
    await access.store.change(change, async () => {
      if (input.section !== 'materials')
        return [...(await researchInventory(loc, scope, input.section)).keys()]
      const base = scopeDir(loc, scope)
      const ids: string[] = []
      if (await entry(base))
        for await (const file of walkKnowledge(base, base, scope)) ids.push(file.rel)
      return ids
    })
    if (change.action === 'remove') await access.forget(folderKey(change.id))
    await recordBookSnapshot(loc.gitRoot, 'Knowledge · folders · ' + change.action).catch(
      () => undefined,
    )
  })
}
