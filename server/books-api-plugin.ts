import fs from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'

interface BookChapterMeta {
  id: string
  partId: string
  title: string
  status: string
  order: number
  file: string
}

interface BookMetaFile {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  targetWords: number
  createdAt: string
  updatedAt: string
  parts: Array<{ id: string; title: string; order: number }>
  chapters: BookChapterMeta[]
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

async function readBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as T
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function writeJson(filePath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8')
}

const ASSET_MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
}

function sanitizeSegment(segment: string): string {
  const cleaned = segment.replace(/[^a-zA-Z0-9_-]/g, '')
  if (!cleaned || cleaned !== segment) {
    throw new Error(`Invalid path segment: ${segment}`)
  }
  return cleaned
}

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

async function listBooks(booksRoot: string) {
  await fs.mkdir(booksRoot, { recursive: true })
  const entries = await fs.readdir(booksRoot, { withFileTypes: true })
  const summaries = []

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

async function loadBookBundle(booksRoot: string, bookId: string) {
  const safeId = sanitizeSegment(bookId)
  const bookDir = path.join(booksRoot, safeId)
  const meta = await readJson<BookMetaFile | null>(path.join(bookDir, 'book.json'), null)
  if (!meta) return null

  const characters = await readJson<unknown[]>(path.join(bookDir, 'characters.json'), [])
  const tags = await readJson<{ categories: unknown[]; marks: unknown[] }>(
    path.join(bookDir, 'tags.json'),
    { categories: [], marks: [] },
  )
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

function slugifyId(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `livro-${Date.now()}`
  )
}

function resolveSafeImagePath(baseDir: string, rawSegments: string[]): string | null {
  const decoded = rawSegments
    .map((seg) => decodeURIComponent(seg))
    .filter((seg) => seg && seg !== '.' && seg !== '..' && !seg.includes('/') && !seg.includes('\\'))
  if (decoded.length === 0) return null
  const resolvedBase = path.resolve(baseDir)
  const resolvedTarget = path.resolve(resolvedBase, ...decoded)
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null
  return resolvedTarget
}

async function collectImagesRecursive(
  baseDir: string,
  currentDir: string,
  bookId: string,
  routeKey: 'assets' | 'references',
): Promise<Array<{ name: string; url: string; size: number; category?: string }>> {
  const entries = await fs.readdir(currentDir, { withFileTypes: true })
  const results: Array<{ name: string; url: string; size: number; category?: string }> = []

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

async function handleImageDirectoryRoute(
  req: IncomingMessage,
  res: ServerResponse,
  method: string,
  parts: string[],
  bookId: string,
  targetDir: string,
  routeKey: 'assets' | 'references',
): Promise<boolean> {
  if (parts[1] !== routeKey) return false

  if (method === 'GET' && parts.length === 2) {
    await fs.mkdir(targetDir, { recursive: true })
    const assets = await collectImagesRecursive(targetDir, targetDir, bookId, routeKey)
    sendJson(res, 200, { assets })
    return true
  }

  if (method === 'POST' && parts.length === 2) {
    const body = await readBody<{ fileName: string; dataUrl: string; category?: string }>(req)
    const rawName = path.basename(body.fileName || `img-${Date.now()}.png`)
    const safeName = rawName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9._-]+/g, '-')
    const safeCategory = body.category ? sanitizeSegment(body.category) : ''
    const base64Match = body.dataUrl.match(/^data:[^;]+;base64,(.+)$/)
    if (!base64Match) {
      sendJson(res, 400, { error: 'Formato de imagem inválido' })
      return true
    }
    const destDir = safeCategory ? path.join(targetDir, safeCategory) : targetDir
    await fs.mkdir(destDir, { recursive: true })
    await fs.writeFile(path.join(destDir, safeName), Buffer.from(base64Match[1], 'base64'))
    const relName = safeCategory ? `${safeCategory}/${safeName}` : safeName
    const encodedPath = relName.split('/').map(encodeURIComponent).join('/')
    sendJson(res, 201, {
      name: relName,
      category: safeCategory || undefined,
      url: `/api/books/${encodeURIComponent(bookId)}/${routeKey}/${encodedPath}`,
    })
    return true
  }

  if (method === 'DELETE' && parts.length >= 3) {
    const targetPath = resolveSafeImagePath(targetDir, parts.slice(2))
    if (targetPath) {
      await fs.rm(targetPath, { force: true })
    }
    sendJson(res, 200, { ok: true })
    return true
  }

  if (method === 'GET' && parts.length >= 3) {
    const targetPath = resolveSafeImagePath(targetDir, parts.slice(2))
    if (!targetPath) {
      sendJson(res, 404, { error: 'Imagem não encontrada' })
      return true
    }
    const ext = path.extname(targetPath).toLowerCase()
    const mime = ASSET_MIME_TYPES[ext] || 'application/octet-stream'
    const buffer = await fs.readFile(targetPath)
    res.statusCode = 200
    res.setHeader('Content-Type', mime)
    res.end(buffer)
    return true
  }

  return false
}

export function booksApiPlugin(): Plugin {
  return {
    name: 'atelie-books-api',
    configureServer(server) {
      const booksRoot = path.resolve(server.config.root, 'books')

      server.middlewares.use('/api/books', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'

          // GET /api/books
          if (method === 'GET' && parts.length === 0) {
            const books = await listBooks(booksRoot)
            return sendJson(res, 200, { books })
          }

          // POST /api/books
          if (method === 'POST' && parts.length === 0) {
            const body = await readBody<{
              title: string
              subtitle?: string
              author?: string
              description?: string
              targetWords?: number
            }>(req)
            const id = slugifyId(body.title)
            const bookDir = path.join(booksRoot, id)
            const now = new Date().toISOString()
            const partId = 'parte-1'
            const chapterId = 'cap-01'
            const meta: BookMetaFile = {
              id,
              title: body.title.trim(),
              subtitle: body.subtitle?.trim() || '',
              author: body.author?.trim() || 'Sérgio Luciano Jr.',
              description: body.description?.trim() || '',
              targetWords: body.targetWords || 40000,
              createdAt: now,
              updatedAt: now,
              parts: [{ id: partId, title: 'Parte I — Abertura', order: 1 }],
              chapters: [
                {
                  id: chapterId,
                  partId,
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
            await fs.mkdir(path.join(bookDir, 'chapters'), { recursive: true })
            await fs.writeFile(
              path.join(bookDir, 'chapters/cap-01.md'),
              `# ${meta.title}\n\nComece a escrever aqui...\n`,
              'utf-8',
            )

            return sendJson(res, 201, { id })
          }

          const bookId = sanitizeSegment(parts[0] || '')
          const bookDir = path.join(booksRoot, bookId)

          if (
            (await handleImageDirectoryRoute(
              req,
              res,
              method,
              parts,
              bookId,
              path.join(bookDir, 'assets'),
              'assets',
            )) ||
            (await handleImageDirectoryRoute(
              req,
              res,
              method,
              parts,
              bookId,
              path.join(bookDir, 'referencias', 'imagens'),
              'references',
            ))
          ) {
            return
          }

          // GET /api/books/:bookId
          if (method === 'GET' && parts.length === 1) {
            const bundle = await loadBookBundle(booksRoot, bookId)
            if (!bundle) return sendJson(res, 404, { error: 'Livro não encontrado' })
            return sendJson(res, 200, bundle)
          }

          // PUT /api/books/:bookId/meta
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'meta') {
            const meta = await readBody<BookMetaFile>(req)
            meta.updatedAt = new Date().toISOString()
            await writeJson(path.join(bookDir, 'book.json'), meta)
            return sendJson(res, 200, { ok: true, updatedAt: meta.updatedAt })
          }

          // PUT /api/books/:bookId/characters
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'characters') {
            const characters = await readBody<unknown[]>(req)
            await writeJson(path.join(bookDir, 'characters.json'), characters)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/tags
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'tags') {
            const tags = await readBody<unknown>(req)
            await writeJson(path.join(bookDir, 'tags.json'), tags)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/illustrations
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'illustrations') {
            const illustrations = await readBody<unknown[]>(req)
            await writeJson(path.join(bookDir, 'illustrations.json'), illustrations)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/chapters/:chapterId
          if (method === 'PUT' && parts.length === 3 && parts[1] === 'chapters') {
            const chapterId = sanitizeSegment(parts[2])
            const body = await readBody<{ content: string }>(req)
            const chapterPath = path.join(bookDir, 'chapters', `${chapterId}.md`)
            await fs.mkdir(path.dirname(chapterPath), { recursive: true })
            await fs.writeFile(chapterPath, body.content, 'utf-8')

            const metaPath = path.join(bookDir, 'book.json')
            const meta = await readJson<BookMetaFile | null>(metaPath, null)
            if (meta) {
              meta.updatedAt = new Date().toISOString()
              await writeJson(metaPath, meta)
            }
            return sendJson(res, 200, { ok: true })
          }

          // DELETE /api/books/:bookId/chapters/:chapterId
          if (method === 'DELETE' && parts.length === 3 && parts[1] === 'chapters') {
            const chapterId = sanitizeSegment(parts[2])
            const chapterPath = path.join(bookDir, 'chapters', `${chapterId}.md`)
            await fs.rm(chapterPath, { force: true })
            return sendJson(res, 200, { ok: true })
          }

          return sendJson(res, 404, { error: 'Rota não encontrada' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno'
          return sendJson(res, 500, { error: message })
        }
      })
    },
  }
}
