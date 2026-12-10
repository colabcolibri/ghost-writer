import type { IncomingMessage, ServerResponse } from 'node:http'
import { createMcpHttpHandler } from '@ghost/engine'
import { createGhostWriterMcpServer } from './create-server.ts'
import { resolveMcpBookScope } from './scope-guard.ts'

export async function handleMcpHttpRequest(
  req: IncomingMessage,
  res: ServerResponse,
  booksRootOrResolver: string | (() => Promise<string>),
): Promise<void> {
  const handler = createMcpHttpHandler({
    createServer: async (reqUrl) => {
      const booksRoot =
        typeof booksRootOrResolver === 'function'
          ? await booksRootOrResolver()
          : booksRootOrResolver
      const scopeBookId = reqUrl.searchParams.get('scopeBook')?.trim()
      const scope = scopeBookId
        ? await resolveMcpBookScope(booksRoot, scopeBookId).catch(() => undefined)
        : undefined
      return createGhostWriterMcpServer(booksRoot, scope)
    },
  })
  await handler(req, res)
}
