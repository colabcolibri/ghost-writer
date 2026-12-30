import {
  applyEvent,
  finishMessage,
  type ChatMessage,
  type Recovery,
} from './conversation-events.ts'
export { finishMessage, type Recovery } from './conversation-events.ts'
import { AgentRequestError, type AgentStreamEvent } from './agent-repository.ts'

type Receive = (event: AgentStreamEvent) => void
type Attach = (receive: Receive) => Promise<'attached' | 'interrupted' | 'not_found'>
type FollowOptions = {
  message: ChatMessage
  signal: AbortSignal
  start?: (receive: Receive) => Promise<void>
  attach: Attach
  update: (message: ChatMessage, sessionId?: string) => void
  onThinking?: (delta?: string, snapshot?: boolean) => void
  delays?: number[]
}

export function newRunId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return 'run-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

// The marker is written synchronously before sending. React may not have
// persisted the corresponding thread yet when the page closes.
export function pendingMessage(
  messages: ChatMessage[],
  run: { assistantMsgId: string; runId: string },
): ChatMessage {
  const saved = messages.find((m) => m.role === 'assistant' && m.id === run.assistantMsgId)
  if (saved) return { ...saved, runId: run.runId }
  return {
    id: run.assistantMsgId,
    runId: run.runId,
    role: 'assistant',
    content: '',
    streaming: true,
    received: 0,
  }
}

export function restoreMessage(message: ChatMessage): ChatMessage {
  if (message.role !== 'assistant') return message
  if (message.streaming) return finishMessage(message, 'interrupted')
  if (!message.content.trim() && !message.tools?.length && !message.error && !message.recovery)
    return finishMessage(message, 'missing')
  return message
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    function finish() {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    signal.addEventListener('abort', finish, { once: true })
  })
}

// Post at most once. Every subsequent request is a read of the same run.
// The server replays from event zero, including sessions and tool updates.
export async function followRun({
  message,
  start,
  attach,
  signal,
  update,
  onThinking,
  delays = [300, 900, 2000, 4000],
}: FollowOptions) {
  let current: ChatMessage = { ...message, streaming: true, recovery: undefined }
  const legacy = !start && message.received === undefined
  if (legacy) current = { ...current, content: '', tools: [], received: 0 }
  function snapshot(): ChatMessage {
    if (!legacy) return current
    return {
      ...current,
      content: current.content.length >= message.content.length ? current.content : message.content,
      tools:
        current.tools && current.tools.length >= (message.tools?.length ?? 0)
          ? current.tools
          : message.tools,
    }
  }
  let terminal = false
  let stopped = false
  const finish = (reason?: Recovery, error?: string) => {
    if (!signal.aborted) update(finishMessage(snapshot(), reason, error))
  }
  for (let attempt = 0; !signal.aborted; attempt++) {
    const post = attempt === 0 && start
    if (!post) {
      update({ ...snapshot(), recovery: 'reconnecting' })
      if (attempt) await pause(delays[attempt - 1], signal)
      if (signal.aborted) return
    }
    let position = 0
    const receive: Receive = (event) => {
      if (signal.aborted) return
      if (event.type === 'thinking') {
        onThinking?.(event.delta, event.snapshot)
        return
      }
      const skip = ++position <= (current.received ?? 0)
      if (event.type === 'done' || event.type === 'error') terminal = true
      if (event.type === 'done' && event.stopped) stopped = true
      if (skip) return
      if (event.type === 'text') onThinking?.()
      current = applyEvent(current, event)
      update(
        snapshot(),
        event.type === 'session' || event.type === 'done' ? event.sessionId : undefined,
      )
    }
    try {
      const result = post ? await post(receive) : await attach(receive)
      if (signal.aborted) return
      if (result === 'interrupted') return finish('interrupted')
      if (result === 'not_found' && attempt > 0) return finish('missing')
    } catch (error) {
      if (signal.aborted) return
      if (post && error instanceof AgentRequestError && error.status <= 500)
        return finish(undefined, error.message)
    }
    if (terminal) return finish(stopped ? 'stopped' : undefined)
    if (attempt >= delays.length) return finish('offline')
  }
}
