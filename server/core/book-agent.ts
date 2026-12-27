import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  ensureManagedMcpConfig,
  ensureWorkspaceAgyMcpPlugin,
  handleAgentChatStream as coreHandleAgentChatStream,
  signMcpScopeUrl,
  spawnSubtask as coreSpawnSubtask,
  type AgentChatAttachment,
  type AgentProviderId,
  type SpawnSubtaskInput,
  type StudioContextPayload,
} from '@ghost/engine'
import { resolveMcpBookScope } from '../mcp/scope-guard.ts'

export async function resolveScopedAgentEnv(
  booksRoot: string,
  baseMcpUrl: string,
  bookId?: string,
): Promise<{ cwd: string; mcpUrl: string; mcpConfigPath: string }> {
  let cwd = booksRoot
  let mcpUrl = baseMcpUrl

  if (bookId !== undefined) {
    const scope = await resolveMcpBookScope(booksRoot, bookId.trim())
    cwd = scope.scopeDir
    const signed = signMcpScopeUrl(baseMcpUrl, { workspaceId: scope.scopeBookId })
    const url = new URL(signed)
    url.searchParams.set('scopeBook', scope.scopeBookId)
    if (process.env.GW_MCP_MODE !== 'classic') url.searchParams.set('catalog', 'compact')
    mcpUrl = url.toString()
    await ensureWorkspaceAgyMcpPlugin(cwd, mcpUrl, 'ghost-writer')
  }

  const mcpConfigPath = await ensureManagedMcpConfig(mcpUrl, 'ghost-writer')
  return { cwd, mcpUrl, mcpConfigPath }
}

export async function handleBookAgentChatStream(
  req: IncomingMessage,
  res: ServerResponse,
  payload: {
    scopeBookId?: string
    runId?: string
    providerId: AgentProviderId
    model?: string
    prompt: string
    sessionId?: string
    context?: StudioContextPayload
    attachments?: AgentChatAttachment[]
  },
  opts: { booksRoot: string; mcpUrl: string },
): Promise<void> {
  return coreHandleAgentChatStream(req, res, payload, {
    ...opts,
    resolveScope: (root, url, bookId) => resolveScopedAgentEnv(root, url, payload.scopeBookId ?? bookId),
  })
}

export async function spawnBookSubtask(input: SpawnSubtaskInput) {
  return coreSpawnSubtask({
    ...input,
    resolveScope: input.resolveScope ?? resolveScopedAgentEnv,
  })
}
