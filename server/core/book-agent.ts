import { startConversation } from './conversation-history.ts'
import { randomUUID } from 'node:crypto'
import { composeTurn, turnContext } from './coauthor-harness.ts'
import { INBOX_BATCH_SIZE, RUN_LIMITS } from '../../src/lib/agent-limits.ts'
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

export function recoveryScope(root: string, bookId?: string) {
  return bookId ? JSON.stringify(['ghost-writer', root, bookId]) : undefined
}

export async function handleBookAgentChatStream(
  req: IncomingMessage,
  res: ServerResponse,
  payload: {
    scopeBookId?: string
    skillId?: string
    runId?: string
    turn?: unknown
    providerId: AgentProviderId
    model?: string
    prompt: string
    sessionId?: string
    context?: StudioContextPayload
    attachments?: AgentChatAttachment[]
  },
  opts: { booksRoot: string; mcpUrl: string },
): Promise<void> {
  if (
    payload.scopeBookId &&
    payload.context?.bookId &&
    payload.scopeBookId !== payload.context.bookId
  )
    throw Error('Book scope mismatch')
  const book = payload.scopeBookId ?? payload.context?.bookId
  if (!book) throw Error('Abra um livro antes de iniciar o Coautor.')
  await resolveMcpBookScope(opts.booksRoot, book)
  payload.runId ??= randomUUID()
  const observe = startConversation(opts.booksRoot, book, payload)
  try {
    const extras = await turnContext(
      opts.booksRoot,
      observe.request,
      payload.context,
      payload.skillId,
      observe.prior,
    )
    observe.saveReceipt(
      'retrieval' in extras && extras.retrieval
        ? {
            ...extras.retrieval,
            skill: extras.guide?.id,
            focus: payload.context?.chapterTitle || payload.context?.activeViewLabel,
            notes: extras.preferences?.map((p) => p.text),
            editorial: extras.notes,
            research: extras.research?.map((r) => r.question),
          }
        : { status: payload.context?.bookId ? 'unavailable' : 'paused', terms: [], items: [] },
    )
    await coreHandleAgentChatStream(req, res, payload, {
      observe,
      limits: RUN_LIMITS,
      buildPrompt: (turn) => composeTurn(turn, extras, process.env.GW_MCP_MODE !== 'classic'),
      ...opts,
      recoveryScope: recoveryScope(opts.booksRoot, payload.scopeBookId ?? payload.context?.bookId),
      inboxBookId: payload.scopeBookId ?? payload.context?.bookId,
      inboxBatchSize: INBOX_BATCH_SIZE,
      resolveScope: (root, url, bookId) =>
        resolveScopedAgentEnv(root, url, payload.scopeBookId ?? bookId),
    })
    // Invalid providers and missing binaries return before an active run exists.
    if (res.statusCode >= 400) {
      observe({
        type: 'error',
        message: 'Não foi possível iniciar o coautor. Verifique a conexão.',
      })
      observe('closed')
    }
  } catch (error) {
    observe({ type: 'error', message: error instanceof Error ? error.message : 'Falha no coautor' })
    observe('closed')
    throw error
  }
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
