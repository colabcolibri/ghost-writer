import type { IncomingMessage, ServerResponse } from 'node:http'
import { createMcpHttpHandler, verifyMcpScopeUrl } from '@ghost/engine'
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
      const hasSig = Boolean(reqUrl.searchParams.get('mcpSig')?.trim())
      const verifiedScope = verifyMcpScopeUrl(reqUrl)

      // Fail-closed if a forged or tampered HMAC signature was presented
      if (hasSig && !verifiedScope.verified) {
        throw new Error('Assinatura HMAC do escopo MCP inválida.')
      }

      const scopeBookId =
        (verifiedScope.verified ? verifiedScope.workspaceId : undefined) ||
        reqUrl.searchParams.get('scopeBook')?.trim() ||
        reqUrl.searchParams.get('workspaceId')?.trim()
      const scope = scopeBookId
        ? await resolveMcpBookScope(booksRoot, scopeBookId).catch(() => undefined)
        : undefined
      return createGhostWriterMcpServer(booksRoot, scope)
    },
  })
  await handler(req, res)
}
