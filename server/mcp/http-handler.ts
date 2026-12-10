import type { IncomingMessage, ServerResponse } from 'node:http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { createGhostWriterMcpServer } from './create-server.ts'
import { resolveMcpBookScope } from './scope-guard.ts'

function isLocalOrigin(origin: string | undefined): boolean {
  if (!origin) return true
  try {
    const parsed = new URL(origin)
    return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost'
  } catch {
    return false
  }
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim()
  return raw ? JSON.parse(raw) : undefined
}

/**
 * Stateless Streamable HTTP MCP handler for local 127.0.0.1 / localhost clients.
 * Reuses a fresh McpServer per request to avoid cross-client state leaks and requires
 * no auth token while blocking non-local browser origins (DNS rebinding protection).
 */
export async function handleMcpHttpRequest(
  req: IncomingMessage,
  res: ServerResponse,
  booksRootOrResolver: string | (() => Promise<string>),
): Promise<void> {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined
  if (!isLocalOrigin(origin)) {
    res.statusCode = 403
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Forbidden: non-local origin' }))
    return
  }

  if (req.method === 'GET' || req.method === 'DELETE') {
    res.statusCode = 405
    res.setHeader('Allow', 'POST')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed on stateless /mcp endpoint. Use POST.' },
        id: null,
      }),
    )
    return
  }

  const booksRoot =
    typeof booksRootOrResolver === 'function'
      ? await booksRootOrResolver()
      : booksRootOrResolver
  const parsedBody = req.method === 'POST' ? await readJsonBody(req) : undefined
  const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
  const scopeBookId = reqUrl.searchParams.get('scopeBook')?.trim()
  const scope = scopeBookId ? await resolveMcpBookScope(booksRoot, scopeBookId).catch(() => undefined) : undefined
  const server = createGhostWriterMcpServer(booksRoot, scope)
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })

  res.on('close', () => {
    void transport.close()
    void server.close()
  })

  await server.connect(transport)
  await transport.handleRequest(req, res, parsedBody)
}
