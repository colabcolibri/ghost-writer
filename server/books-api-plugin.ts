import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'
import {
  ASSET_MIME_TYPES,
  collectImagesRecursive,
  createBook,
  deleteChapter,
  listBooks,
  loadBookBundle,
  resolveBookDir,
  resolveSafeImagePath,
  sanitizeSegment,
  saveChapter,
  saveCharacters,
  saveIllustrations,
  saveTags,
  updateBookMeta,
  type BookMetaFile,
} from './core/book-service.ts'
import {
  getDefaultBooksRoot,
  readAppConfig,
  resolveEffectiveBooksRoot,
  writeAppConfig,
  type GwAppConfig,
} from './core/config-store.ts'
import { handleMcpHttpRequest } from './mcp/http-handler.ts'

const execFileAsync = promisify(execFile)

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
      const projectRoot = server.config.root

      server.middlewares.use('/mcp', async (req, res) => {
        try {
          await handleMcpHttpRequest(req, res, () => resolveEffectiveBooksRoot(projectRoot))
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno no MCP'
          if (!res.headersSent) {
            sendJson(res, 500, { error: message })
          }
        }
      })

      server.middlewares.use('/api/books', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'

          // GET /api/books/config
          if (method === 'GET' && parts.length === 1 && parts[0] === 'config') {
            const [booksRoot, config] = await Promise.all([
              resolveEffectiveBooksRoot(projectRoot),
              readAppConfig(projectRoot),
            ])
            return sendJson(res, 200, {
              booksRoot,
              defaultBooksRoot: getDefaultBooksRoot(projectRoot),
              envOverride: Boolean(process.env.GW_BOOKS_DIR?.trim()),
              config,
            })
          }

          // PUT /api/books/config
          if (method === 'PUT' && parts.length === 1 && parts[0] === 'config') {
            const body = await readBody<GwAppConfig>(req)
            if (body.booksDir?.trim()) {
              await fs.mkdir(path.resolve(body.booksDir.trim()), { recursive: true })
            }
            const config = await writeAppConfig(projectRoot, body)
            const booksRoot = await resolveEffectiveBooksRoot(projectRoot)
            return sendJson(res, 200, {
              booksRoot,
              defaultBooksRoot: getDefaultBooksRoot(projectRoot),
              envOverride: Boolean(process.env.GW_BOOKS_DIR?.trim()),
              config,
            })
          }

          // POST /api/books/pick-folder
          if (method === 'POST' && parts.length === 1 && parts[0] === 'pick-folder') {
            if (process.platform !== 'darwin') {
              return sendJson(res, 200, { path: null, unsupported: true })
            }
            try {
              const { stdout } = await execFileAsync('osascript', [
                '-e',
                'POSIX path of (choose folder with prompt "Escolha a pasta onde salvar os livros")',
              ])
              return sendJson(res, 200, { path: stdout.trim().replace(/\/+$/, '') || null })
            } catch {
              return sendJson(res, 200, { path: null })
            }
          }

          const booksRoot = await resolveEffectiveBooksRoot(projectRoot)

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
            const config = await readAppConfig(projectRoot)
            const created = await createBook(booksRoot, {
              ...body,
              author: body.author?.trim() || config.defaultAuthor,
              targetWords: body.targetWords || config.defaultTargetWords,
            })
            return sendJson(res, 201, created)
          }

          const bookId = sanitizeSegment(parts[0] || '')
          const bookDir = resolveBookDir(booksRoot, bookId)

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
            const result = await updateBookMeta(booksRoot, bookId, meta)
            return sendJson(res, 200, { ok: true, updatedAt: result.updatedAt })
          }

          // PUT /api/books/:bookId/characters
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'characters') {
            const characters = await readBody<unknown[]>(req)
            await saveCharacters(booksRoot, bookId, characters)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/tags
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'tags') {
            const tags = await readBody<unknown>(req)
            await saveTags(booksRoot, bookId, tags)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/illustrations
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'illustrations') {
            const illustrations = await readBody<unknown[]>(req)
            await saveIllustrations(booksRoot, bookId, illustrations)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/chapters/:chapterId
          if (method === 'PUT' && parts.length === 3 && parts[1] === 'chapters') {
            const chapterId = sanitizeSegment(parts[2])
            const body = await readBody<{ content: string }>(req)
            await saveChapter(booksRoot, bookId, chapterId, body.content)
            return sendJson(res, 200, { ok: true })
          }

          // DELETE /api/books/:bookId/chapters/:chapterId
          if (method === 'DELETE' && parts.length === 3 && parts[1] === 'chapters') {
            const chapterId = sanitizeSegment(parts[2])
            await deleteChapter(booksRoot, bookId, chapterId)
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
