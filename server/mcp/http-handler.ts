import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerEditorialResources } from './resources.ts'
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
      const { verified, workspaceId } = verifyMcpScopeUrl(reqUrl)
      const aliases = reqUrl.searchParams.getAll('scopeBook')
      if (
        !verified ||
        !workspaceId ||
        aliases.some((id) => id !== workspaceId) ||
        reqUrl.searchParams.getAll('workspaceId').length !== 1 ||
        reqUrl.searchParams.getAll('mcpSig').length !== 1
      ) {
        // A global client must never inherit the book of a concurrent session.
        // Expose public guides only, without even resolving the library directory.
        const guides = new McpServer(
          { name: 'ghost-writer-guides', version: '1.0.0' },
          {
            instructions: 'Guias públicos. Para acessar o livro, use o plugin local do Coautor.',
          },
        )
        registerEditorialResources(guides)
        return guides
      }
      const booksRoot =
        typeof booksRootOrResolver === 'function' ? await booksRootOrResolver() : booksRootOrResolver
      const scope = await resolveMcpBookScope(booksRoot, workspaceId)
      const compact =
        process.env.GW_MCP_MODE !== 'classic' && reqUrl.searchParams.get('catalog') === 'compact'
      const port = req.socket.localPort
      const endpoint = port ? `http://127.0.0.1:${port}/mcp` : undefined
      return createGhostWriterMcpServer(booksRoot, scope, compact, endpoint)
    },
  })
  await handler(req, res)
}
