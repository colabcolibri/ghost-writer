import type { ContextReceipt } from '../../src/lib/context-evidence.ts'
import { getGwHomeDir, type AgentChatAttachment } from '@ghost/engine'
import {
  append,
  openHistory,
  readThread,
  recordEvents,
  remove,
  transaction,
} from './conversation-database.ts'
import { deriveThreadTitle, type ChatMessage } from '../../src/lib/conversation-events.ts'
import { z } from 'zod'

const key = z.string().min(1).max(200)
const quotes = z
  .array(z.object({ id: key, role: z.enum(['user', 'assistant']), excerpt: z.string() }))
  .optional()
const images = z
  .array(
    z
      .object({
        id: key,
        fileName: z.string().regex(/^[a-zA-Z0-9._-]+$/),
        name: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number(),
      })
      .transform((a) => ({
        ...a,
        path: '',
        url: '/api/agent/attachments/' + encodeURIComponent(a.fileName),
      })),
  )
  .optional()
const message = z.object({
  id: key,
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  attachments: images,
  quotedMessages: quotes,
  researchId: z.string().optional(),
  researchBook: key.optional(),
  researchChapter: key.optional(),
  researchComplete: z.boolean().optional(),
  displayLabel: z.string().optional(),
  error: z.string().optional(),
  legacyContext: z.boolean().optional(),
  runId: key.optional(),
  recovery: z.enum(['interrupted', 'missing', 'stopped', 'empty']).optional(),
  streaming: z.literal(false).optional(),
  tools: z
    .array(
      z.object({
        id: key,
        name: z.string(),
        detail: z.string().optional(),
        status: z.enum(['running', 'done', 'unconfirmed']).optional(),
        input: z.string().optional(),
        output: z.string().optional(),
        durationMs: z.number().optional(),
      }),
    )
    .optional(),
})
// Never transfer provider session handles, local file references or live runs.
const thread = z.object({
  id: key,
  bookId: key,
  title: z.string(),
  model: z.string(),
  providerId: z.enum(['agy', 'codex', 'gemini', 'claude']),
  updatedAt: z.iso.datetime(),
  scopeVersion: z.literal(1),
  messages: z.array(message).min(1),
})

// Browser imports are append-only. A shorter cache must never replace a longer server transcript.
export async function syncHistory(
  root: string,
  bookId: string,
  input: unknown,
  home = getGwHomeDir(),
) {
  const body = z
    .object({
      threads: z.array(thread).default([]),
      remove: key.optional(),
      link: z.object({ thread: key, message: key, research: key }).optional(),
    })
    .parse(input)
  if (body.threads.some((t) => t.bookId !== bookId)) throw Error('Conversa de outra obra')
  const db = openHistory(root, bookId, home)
  try {
    return transaction(db, () => {
      if (body.link) {
        const { thread, message, research } = body.link
        const result = db
          .prepare(
            "UPDATE messages SET body=json_set(body,'$.researchId',?) WHERE thread=? AND id=? AND json_extract(body,'$.role')='assistant'",
          )
          .run(research, thread, message)
        if (!result.changes) throw Error('Mensagem não encontrada')
      }
      if (body.remove) {
        if (readThread(db, body.remove)?.messages.some((m) => m.streaming))
          throw Error('Conversa em execução')
        remove(db, body.remove)
      }
      const deleted = db
        .prepare('SELECT id FROM deleted')
        .all()
        .map((row) => String(row.id))
      const conflicts: string[] = []
      for (const next of body.threads) {
        if (deleted.includes(next.id)) continue
        const prev = readThread(db, next.id)
        if (!prev) {
          append(db, next)
          continue
        }
        // Older JSON snapshots omitted image references, quoted excerpts and research links.
        const original = new Map(prev.messages.map((m) => [m.id, m]))
        for (const row of next.messages) {
          const saved = original.get(row.id)
          if (!saved || saved.streaming || row.content !== saved.content || row.role !== saved.role)
            continue
          if (
            (!saved.attachments && row.attachments) ||
            (!saved.quotedMessages && row.quotedMessages) ||
            (!saved.researchId && row.researchId)
          ) {
            db.prepare('UPDATE messages SET body=? WHERE thread=? AND id=?').run(
              JSON.stringify({
                ...saved,
                attachments: saved.attachments ?? row.attachments,
                quotedMessages: saved.quotedMessages ?? row.quotedMessages,
                researchId: saved.researchId ?? row.researchId,
              }),
              next.id,
              row.id,
            )
          }
        }
        const last = prev.messages.at(-1)!
        if (prev.messages.some((m) => m.id === next.messages.at(-1)!.id)) continue
        const index = next.messages.findIndex((m) => m.id === last.id)
        if (index < 0 || last.streaming) {
          conflicts.push(next.id)
          continue
        }
        append(db, { ...next, messages: next.messages.slice(index + 1) })
      }
      const threads = db
        .prepare('SELECT id FROM threads')
        .all()
        .map((row) => readThread(db, String(row.id))!)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      return { threads, deleted, conflicts }
    })
  } finally {
    db.close()
  }
}

const turn = z.object({
  id: key,
  answerId: key,
  content: z.string(),
  displayLabel: z.string().optional(),
  quotedMessages: quotes,
  previousId: key.nullable(),
})
export function startConversation(
  root: string,
  bookId: string,
  payload: {
    runId?: string
    providerId: string
    model?: string
    prompt: string
    turn?: unknown
    attachments?: AgentChatAttachment[]
    context?: { threadId?: string; bookId?: string; chapterId?: string }
  },
  home = getGwHomeDir(),
) {
  const runId = key.parse(payload.runId)
  const id = key.parse(payload.context?.threadId ?? runId)
  const request = payload.turn
    ? turn.parse(payload.turn)
    : {
        id: runId + '-question',
        answerId: runId + '-answer',
        content: payload.prompt,
        previousId: undefined,
        displayLabel: undefined,
        quotedMessages: undefined,
      }
  const user: ChatMessage = {
    id: request.id,
    role: 'user',
    content: request.content,
    contextPaused: !payload.context?.bookId,
    displayLabel: request.displayLabel,
    quotedMessages: request.quotedMessages,
    attachments: images.parse(payload.attachments),
  }
  const answer: ChatMessage = {
    id: request.answerId,
    runId,
    role: 'assistant',
    contextPaused: !payload.context?.bookId,
    content: '',
    streaming: true,
    tools: [],
    researchBook: payload.context?.bookId,
    researchChapter: payload.context?.chapterId,
    researchComplete: payload.context?.bookId ? false : undefined,
  }
  const db = openHistory(root, bookId, home)
  try {
    const prior = transaction(db, () => {
      const existing = readThread(db, id)
      const tail = existing?.messages.at(-1)
      if (
        tail?.streaming ||
        (request.previousId !== undefined && (tail?.id ?? null) !== request.previousId)
      )
        throw Error(
          'Conversa atualizada em outra janela. Abra a versão mais recente antes de continuar.',
        )
      append(db, {
        id,
        bookId,
        title: existing?.title ?? deriveThreadTitle(user.content, user.displayLabel),
        providerId: payload.providerId,
        model: payload.model ?? 'auto',
        scopeVersion: 1,
        updatedAt: new Date().toISOString(),
        messages: [user, answer],
      })
      return existing?.messages ?? []
    })
    return Object.assign(recordEvents(db, id, answer), {
      prior,
      request: user.content,
      saveReceipt(receipt: ContextReceipt) {
        db.prepare('UPDATE messages SET body=? WHERE thread=? AND id=?').run(
          JSON.stringify({ ...user, receipt }),
          id,
          user.id,
        )
      },
    })
  } catch (e) {
    db.close()
    throw e
  }
}
