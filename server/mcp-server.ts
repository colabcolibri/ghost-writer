import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { resolveEffectiveBooksRoot } from './core/config-store.ts'
import { createGhostWriterMcpServer } from './mcp/create-server.ts'
import { handleMcpHttpRequest } from './mcp/http-handler.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.resolve(__dirname, '..')
const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = Number.parseInt(process.env.MCP_PORT || '6011', 10)

async function startStdio(): Promise<void> {
  const booksRoot = await resolveEffectiveBooksRoot(PROJECT_ROOT)
  const server = createGhostWriterMcpServer(booksRoot)
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error(`[ghost-writer-mcp] running on stdio (books: ${booksRoot})`)
}

async function startHttp(): Promise<void> {
  const httpServer = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${DEFAULT_HOST}:${DEFAULT_PORT}`)
      if (url.pathname === '/mcp') {
        await handleMcpHttpRequest(req, res, () => resolveEffectiveBooksRoot(PROJECT_ROOT))
        return
      }
      if (url.pathname === '/health') {
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ ok: true, service: 'ghost-writer-mcp', endpoint: '/mcp' }))
        return
      }
      res.statusCode = 404
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'Not found. Connect MCP clients to /mcp.' }))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal server error'
      if (!res.headersSent) {
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: message }))
      }
    }
  })

  await new Promise<void>((resolve) => {
    httpServer.listen(DEFAULT_PORT, DEFAULT_HOST, () => {
      console.error(
        `[ghost-writer-mcp] running at http://${DEFAULT_HOST}:${DEFAULT_PORT}/mcp`,
      )
      resolve()
    })
  })
}

async function main(): Promise<void> {
  if (process.argv.includes('--stdio')) {
    await startStdio()
    return
  }
  await startHttp()
}

main().catch((error) => {
  console.error('[ghost-writer-mcp] fatal error:', error)
  process.exit(1)
})
