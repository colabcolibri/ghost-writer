import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  handleAgentChatStream as coreHandleAgentChatStream,
  type AgentChatAttachment,
  type AgentProviderId,
  type StudioContextPayload,
} from '@ghost/engine'
import { resolveScopedAgentEnv } from './runtime-manager.ts'

export {
  disconnectAgentProvider,
  handleAttachAgentRunStream,
  installAgentProvider,
  listAgentProviders,
  listProviderModels,
  loginAgentProvider,
  readRecentAgentLogs,
  stopAgentRun,
} from '@ghost/engine'

export async function handleAgentChatStream(
  req: IncomingMessage,
  res: ServerResponse,
  payload: {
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
    resolveScope: resolveScopedAgentEnv,
  })
}
