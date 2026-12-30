import { hasRunningAgentChats } from '@ghost/engine'
import fs from 'node:fs/promises'
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWriterApiDispatcher } from './api-handler.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRootDir = path.resolve(__dirname, '..')

const SERVE_DIST =
  process.env.NODE_ENV === 'production' || process.argv.includes('--serve-dist')
const HOST = process.env.GW_API_HOST || '127.0.0.1'
const PORT = Number(process.env.GW_API_PORT || (SERVE_DIST ? 6010 : 6110))
const DIST_DIR = path.join(appRootDir, 'dist')

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

async function serveStaticFromDist(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
  const candidate = path.resolve(DIST_DIR, relPath || 'index.html')

  if (!candidate.startsWith(DIST_DIR + path.sep)) return false

  let targetFile = candidate
  try {
    const stat = await fs.stat(targetFile)
    if (stat.isDirectory()) {
      targetFile = path.join(targetFile, 'index.html')
    }
  } catch {
    targetFile = path.join(DIST_DIR, 'index.html')
  }

  try {
    const data = await fs.readFile(targetFile)
    const ext = path.extname(targetFile).toLowerCase()
    res.statusCode = 200
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream')
    if (relPath.startsWith('assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    }
    res.end(req.method === 'HEAD' ? undefined : data)
    return true
  } catch {
    return false
  }
}

export function startWriterApiServer(options?: {
  host?: string
  port?: number
  serveDist?: boolean
}) {
  const host = options?.host ?? HOST
  const port = options?.port ?? PORT
  const serveDist = options?.serveDist ?? SERVE_DIST
  const apiBaseUrl = `http://${host}:${port}`

  const dispatcher = createWriterApiDispatcher({ projectRoot: process.env.GW_DATA_DIR || appRootDir, apiBaseUrl })

  let startingChats = 0
  const server = http.createServer(async (req, res) => {
    const chat = req.method === 'POST' && req.url?.split('?')[0] === '/api/agent/chat'
    if (chat) startingChats++
    try {
      const handled = await dispatcher.handleRequest(req, res)
      if (handled) return

      if (serveDist && !/^\/(?:api|mcp)(?:[/?]|$)/.test(req.url || '/')) {
        const served = await serveStaticFromDist(req, res)
        if (served) return
      }

      if (!res.writableEnded) {
        res.statusCode = 404
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: `Rota não encontrada: ${req.method} ${req.url}` }))
      }
    } catch (error) {
      if (!res.writableEnded) {
        const message = error instanceof Error ? error.message : 'Erro interno'
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: message }))
      }
    } finally {
      if (chat) startingChats--
    }
  })

  // Keep SSE / long-running LLM streams alive indefinitely
  server.requestTimeout = 0
  server.headersTimeout = 0

  server.listen(port, host, () => {
    console.log(
      `[ghost-writer-api] listening on ${apiBaseUrl}${serveDist ? ' (serving dist/)' : ''}`,
    )
  })

  const shutdown = () => {
    server.close(() => {
      process.exit(0)
    })
    setTimeout(() => process.exit(0), 2000).unref()
  }

  // Only watch reloads may wait. Keep MCP and SSE available while a chat drains.
  if (process.env.GW_DEFER_WATCH_RELOAD === '1') {
    let pending = false
    const reloadWhenIdle = () => {
      if (startingChats || hasRunningAgentChats()) setTimeout(reloadWhenIdle, 500).unref()
      else shutdown()
    }
    process.on('SIGUSR2', () => {
      if (pending) return
      pending = true
      reloadWhenIdle()
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  return server
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isEntrypoint) {
  startWriterApiServer()
}
