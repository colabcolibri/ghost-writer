import { signMcpScopeUrl } from '@ghost/engine'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { resolveEffectiveBooksRoot } from './core/config-store.ts'
import { createGhostWriterMcpServer } from './mcp/create-server.ts'
import { resolveMcpBookScope } from './mcp/scope-guard.ts'
import { handleMcpHttpRequest } from './mcp/http-handler.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.resolve(__dirname, '..')
const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = Number.parseInt(process.env.MCP_PORT || '6011', 10)

async function startHttp(port: number, booksRoot: string) {
  const httpServer = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${DEFAULT_HOST}:${DEFAULT_PORT}`)
      if (url.pathname === '/mcp') {
        await handleMcpHttpRequest(req, res, booksRoot)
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

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject).listen(port, DEFAULT_HOST, resolve)
  })
  const address = httpServer.address()
  if (!address || typeof address === 'string') throw Error('MCP listener unavailable')
  return { httpServer, endpoint: 'http://' + DEFAULT_HOST + ':' + address.port + '/mcp' }
}

async function main(): Promise<void> {
  const stdio = process.argv.includes('--stdio')
  const bookFlag = process.argv.indexOf('--book')
  const bookId = bookFlag >= 0 ? process.argv[bookFlag + 1]?.trim() : undefined
  if ((stdio || bookFlag >= 0) && (!bookId || bookId.startsWith('--')))
    throw Error('Informe --book <id> para conectar ao livro.')
  const root = await resolveEffectiveBooksRoot(PROJECT_ROOT)
  const scope = bookId ? await resolveMcpBookScope(root, bookId) : undefined
  // Delegated calls must return to the process that issued their scope.
  const { httpServer, endpoint } = await startHttp(stdio ? 0 : DEFAULT_PORT, root)
  if (stdio && scope) {
    const server = createGhostWriterMcpServer(root, scope, false, endpoint)
    server.server.onclose = () => httpServer.close()
    process.stdin.once('end', () => httpServer.close())
    await server.connect(new StdioServerTransport())
    return
  }
  if (scope) {
    // Emit the private connection URL only on explicit CLI request.
    console.log(signMcpScopeUrl(endpoint, { workspaceId: scope.scopeBookId }))
  } else console.error('[ghost-writer-mcp] public guides only at ' + endpoint)
}

main().catch((error) => {
  console.error('[ghost-writer-mcp] fatal error:', error)
  process.exit(1)
})
