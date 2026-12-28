import { composeTurn, turnContext } from './coauthor-harness.ts'
import { INBOX_BATCH_SIZE } from '../../src/lib/agent-limits.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  ensureManagedMcpConfig,
  listSubtasks,
  withWriteLock,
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
): Promise<{ cwd: string; mcpUrl: string; mcpConfigPath: string; agyPluginName: string }> {
  if (!bookId?.trim()) throw Error('Abra um livro antes de iniciar o Coautor.')
  const scope = await resolveMcpBookScope(booksRoot, bookId.trim())
  const url = new URL(signMcpScopeUrl(baseMcpUrl, { workspaceId: scope.scopeBookId }))
  if (process.env.GW_MCP_MODE !== 'classic') url.searchParams.set('catalog', 'compact')
  const mcpUrl = url.toString()
  const agyPluginName = 'ghost-writer'
  const mcpConfigPath = await ensureManagedMcpConfig(mcpUrl, agyPluginName)
  return { cwd: scope.scopeDir, mcpUrl, mcpConfigPath, agyPluginName }
}

export async function handleBookAgentChatStream(
  req: IncomingMessage,
  res: ServerResponse,
  payload: {
    scopeBookId?: string
    skillId?: string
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
  if (payload.scopeBookId && payload.context?.bookId && payload.scopeBookId !== payload.context.bookId)
    throw Error('Book scope mismatch')
  const extras = await turnContext(opts.booksRoot, payload.prompt, payload.context, payload.skillId)
  return coreHandleAgentChatStream(req, res, payload, {
    buildPrompt: (turn) => composeTurn(turn, extras, process.env.GW_MCP_MODE !== 'classic'),
    ...opts,
    inboxBookId: payload.scopeBookId ?? payload.context?.bookId,
    inboxBatchSize: INBOX_BATCH_SIZE,
    resolveScope: (root, url, bookId) => resolveScopedAgentEnv(root, url, payload.scopeBookId ?? bookId),
  })
}

export async function spawnBookSubtask(input: SpawnSubtaskInput) {
  return withWriteLock('gw:spawn', async () => {
    const active = await listSubtasks({
      bookId: input.bookId,
      threadId: input.threadId,
      status: 'running',
    })
    const existing = active.find(
      (task) =>
        task.source === 'gw' &&
        task.bookId === input.bookId &&
        task.prompt === input.prompt.trim() &&
        task.role === input.role.trim() &&
        task.title === input.title.trim() &&
        (!input.providerId || task.providerId === input.providerId) &&
        (!input.model || task.model === input.model),
    )
    if (existing) return existing
    const env = await resolveScopedAgentEnv(input.booksRoot, input.mcpUrl, input.bookId)
    return coreSpawnSubtask({
      ...input,
      sandboxWorkspaceDir: env.cwd,
      maxConcurrent: input.maxConcurrent ?? 3,
      resolveScope: async () => env,
    })
  })
}
