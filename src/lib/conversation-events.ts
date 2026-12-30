import { toolOutcome } from './tool-outcome.ts'
import type {ContextReceipt} from './context-evidence.ts'
import type { AgentStreamEvent, AgentChatAttachment } from '@ghost/engine'
import type { QuotedChatMessage } from '@ghost/ui/base'
export type Recovery = 'reconnecting' | 'interrupted' | 'missing' | 'offline' | 'stopped' | 'empty'

export interface ChatToolActivity {
  id: string
  stepId?: string
  name: string
  detail?: string
  status?: 'running' | 'done' | 'unconfirmed'
  input?: string
  output?: string
  durationMs?: number
}

export interface ChatMessage {
  contextPaused?:boolean
  receipt?:ContextReceipt
  id: string
  role: 'user' | 'assistant'
  content: string
  displayLabel?: string
  quotedMessages?: QuotedChatMessage[]
  attachments?: AgentChatAttachment[]
  tools?: ChatToolActivity[]
  error?: string
  legacyContext?: boolean
  researchId?: string
  researchBook?: string
  researchChapter?: string
  researchComplete?: boolean
  streaming?: boolean
  received?: number
  runId?: string
  recovery?: Recovery
}

export function finishMessage(
  message: ChatMessage,
  recovery?: Recovery,
  error?: string,
): ChatMessage {
  const failure = error || message.error
  if (!recovery && !failure && !message.content.trim() && !message.tools?.length) recovery = 'empty'
  return {
    ...message,
    streaming: false,
    error: failure,
    recovery,
    researchComplete: message.researchComplete === undefined ? undefined : !recovery && !failure,
    tools: message.tools?.map((tool) =>
      tool.status === 'running' || (recovery && !tool.status && !tool.output)
        ? { ...tool, status: 'unconfirmed' as const }
        : tool,
    ),
  }
}

export function applyEvent(message: ChatMessage, event: AgentStreamEvent): ChatMessage {
  if (event.type === 'thinking') return message
  const received = (message.received ?? 0) + 1
  const next = { ...message, received, recovery: undefined }
  if (event.type === 'text') return { ...next, content: next.content + event.delta }
  if (event.type === 'error') return { ...next, error: event.message || 'Agent error' }
  if (event.type !== 'tool') return next
  const tools = [...(message.tools ?? [])]
  const index = event.stepId ? tools.findIndex((t) => t.stepId === event.stepId) : -1
  const previous = tools[index]
  const tool: ChatToolActivity = {
    id: previous?.id ?? message.id + '-' + received,
    stepId: event.stepId,
    name: event.name || previous?.name,
    detail: event.detail ?? previous?.detail,
    status: event.status ?? previous?.status,
    input: event.input ?? previous?.input,
    output: event.output ?? previous?.output,
    durationMs: event.durationMs ?? previous?.durationMs,
  }
  const outcome = toolOutcome(tool)
  if (outcome === 'error' || outcome === 'denied') tool.status = 'done'
  if (index < 0) tools.push(tool)
  else tools[index] = tool
  return { ...next, tools }
}

export function deriveThreadTitle(prompt: string, displayLabel?: string): string {
  const source = (displayLabel || prompt).replace(/\s+/g, ' ').trim()
  if (source.length <= 56) return source
  return `${source.slice(0, 55)}…`
}
