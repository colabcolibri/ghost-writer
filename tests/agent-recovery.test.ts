import test from 'node:test'
import assert from 'node:assert/strict'
import {
  pendingMessage,
  followRun,
  finishMessage,
  restoreMessage,
  newRunId,
} from '../src/lib/agent-run.ts'
import { AgentRequestError, consumeAgentSseResponse } from '../src/lib/agent-repository.ts'
import type { ChatMessage } from '../src/lib/agent-chat-store.ts'
import { computeThreadWorkStatus } from '../src/modules/agent/agent-work-status.ts'
import { toolOutcome } from '../src/lib/tool-outcome.ts'

const answer: ChatMessage = {
  id: 'm',
  role: 'assistant',
  content: '',
  streaming: true,
  received: 0,
  researchComplete: false,
}
const text = { type: 'text', delta: 'Primeiro. ' } as const
const tool = { type: 'tool', stepId: 'one', name: 'gw_action', status: 'running' } as const
async function simulate(options: Partial<Parameters<typeof followRun>[0]>) {
  const updates: ChatMessage[] = []
  await followRun({
    message: answer,
    signal: new AbortController().signal,
    delays: [0, 0],
    attach: async () => 'not_found',
    update: (msg) => updates.push(msg),
    ...options,
  })
  return { last: updates.at(-1)!, updates }
}

test('reconnects by reading, never reposts and never duplicates deltas or steps after two broken streams', async () => {
  let posts = 0,
    reads = 0
  const { last, updates } = await simulate({
    start: async (receive) => {
      posts++
      receive(text)
      receive(tool)
      throw Error('interrupted')
    },
    attach: async (receive) => {
      reads++
      receive(text)
      receive(tool)
      receive({ ...tool, status: 'done', output: 'ok' })
      if (reads === 1) return 'attached'
      receive({ type: 'text', delta: 'Fim.' })
      receive({ type: 'done' })
      return 'attached'
    },
  })
  assert.equal(posts, 1)
  assert.equal(reads, 2)
  assert.ok(updates.every((msg) => msg.content.startsWith(text.delta)))
  assert.equal(last.content, 'Primeiro. Fim.')
  assert.equal(last.tools?.length, 1)
  assert.equal(last.tools?.[0].output, 'ok')
  assert.equal(last.recovery, undefined)
  assert.equal(last.researchComplete, true)
})

test('interrupted journal restores partial text and distinguishes unfinished operations from receipts', async () => {
  const { last } = await simulate({
    attach: async (receive) => {
      receive(text)
      receive({ ...tool, status: 'done', output: 'ok' })
      receive({ ...tool, stepId: 'two' })
      return 'interrupted'
    },
  })
  assert.equal(last.streaming, false)
  assert.equal(last.recovery, 'interrupted')
  assert.equal(last.researchComplete, false)
  assert.equal(last.content, text.delta)
  assert.deepEqual(last.tools?.map(toolOutcome), ['confirmed', 'unknown'])
  assert.deepEqual(
    last.tools?.map((t) => t.status),
    ['done', 'unconfirmed'],
  )
  assert.equal(computeThreadWorkStatus({ messages: [last], subtasks: [] }).status, 'error')
})

test('missing or shorter replay preserves local text, session history and tool evidence', async () => {
  const message: ChatMessage = {
    ...answer,
    content: 'Primeiro. Fim.',
    received: 3,
    tools: [{ ...tool, id: 't', status: 'done', output: 'ok' }],
  }
  for (const received of [3, undefined]) {
    for (const result of ['not_found', 'interrupted'] as const) {
      const { last, updates } = await simulate({
        message: { ...message, received },
        attach: async (receive) => {
          receive(text)
          return result
        },
      })
      assert.ok(updates.every((msg) => msg.content === message.content))
      assert.deepEqual(last.tools, message.tools)
      assert.ok(last.recovery)
    }
  }
  assert.equal(restoreMessage({ ...answer, streaming: false }).recovery, 'missing')
  assert.equal(finishMessage(answer).recovery, 'empty')
})

test('explicit stops, HTTP rejections, unavailable server and cancelled reattachment are distinct', async () => {
  assert.equal(
    (
      await simulate({
        attach: async () => {
          throw Error('down')
        },
      })
    ).last.recovery,
    'offline',
  )
  assert.equal(
    (await simulate({ start: async (r) => r({ type: 'done', stopped: true }) })).last.recovery,
    'stopped',
  )
  const { last } = await simulate({
    start: async () => {
      throw new AgentRequestError('invalid', 400)
    },
  })
  assert.equal(last.error, 'invalid')
  assert.equal(last.recovery, undefined)
  const controller = new AbortController()
  const { updates } = await simulate({
    signal: controller.signal,
    attach: async (r) => {
      controller.abort()
      r(text)
      return 'attached'
    },
  })
  assert.equal(updates.length, 1)
  assert.match(newRunId(), /^run-[a-f0-9]{32}$/)
})

test('SSE handles split UTF-8, CRLF and incomplete final frames', async () => {
  const bytes = new TextEncoder().encode(
    'data: {"type":"text","delta":"ação"}\r\n\r\ndata: {"type":"done"',
  )
  const stream = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(new Uint8Array([byte]))
      controller.close()
    },
  })
  const events: unknown[] = []
  await consumeAgentSseResponse(new Response(stream), (event) => events.push(event))
  assert.deepEqual(events, [{ type: 'text', delta: 'ação' }])
})

test('a marker without a saved thread can still recover the full response', async () => {
  const marker = { runId: newRunId(), assistantMsgId: 'new' }
  const message = pendingMessage([], marker)
  const { last } = await simulate({
    message,
    attach: async (receive) => {
      receive(text)
      receive({ type: 'done' })
      return 'attached'
    },
  })
  assert.equal(last.runId, marker.runId)
  assert.equal(last.content, text.delta)
  assert.equal(last.recovery, undefined)
  assert.deepEqual(pendingMessage([last], marker), last)
})

test('a failed MCP step stops spinning and permits a later successful retry', async () => {
  const { manuscriptResult, activityLabel } =
    await import('../src/modules/agent/manuscript-result.ts')
  const { last, updates } = await simulate({
    start: async (receive) => {
      receive({
        ...tool,
        name: 'gw_narrative_propose',
        output: 'MCP error -32602: Tool gw_narrative_propose disabled',
      })
      receive({
        ...tool,
        stepId: 'two',
        detail: 'gw_narrative_propose',
        status: 'done',
        output: '{"manuscriptStatus":"validated"}',
      })
      receive({
        ...tool,
        stepId: 'three',
        detail: 'gw_narrative_save',
        status: 'done',
        output: '{"manuscriptStatus":"saved"}',
      })
      receive({ type: 'done' })
    },
  })
  assert.equal(updates[0].tools![0].status, 'done')
  assert.equal(toolOutcome(updates[0].tools![0]), 'error')
  assert.match(activityLabel(updates[0].tools!, false)!, /falhou/)
  assert.match(manuscriptResult(updates[1].tools!, false, true), /Aguardando/)
  assert.equal(manuscriptResult(last.tools!, false), 'Manuscrito salvo')
  assert.equal(last.streaming, false)
})

test(
  'terminal SSE events release the composer even when the connection stays open',
  { timeout: 2000 },
  async () => {
    for (const event of [{ type: 'error', message: 'falha' }, { type: 'done' }]) {
      const res = new Response(
        new ReadableStream({
          start(c) {
            for (const data of [text, tool, event])
              c.enqueue(new TextEncoder().encode('data: ' + JSON.stringify(data) + '\n\n'))
          },
        }),
      )
      const { last } = await simulate({ start: (r) => consumeAgentSseResponse(res, r) })
      assert.equal(last.streaming, false)
      assert.equal(last.error, event.message)
      assert.equal(last.content, text.delta)
      assert.equal(last.tools![0].status, 'unconfirmed')
    }
  },
)

test('live summaries survive reconnect without moving the durable cursor or entering history', async () => {
  let summary = ''
  const { last, updates } = await simulate({
    onThinking: (delta, snapshot) => {
      if (delta) summary = (snapshot ? '' : summary) + delta
    },
    start: async receive => {
      const frame = JSON.stringify({ type: 'thinking', delta: 'Análise' })
      await consumeAgentSseResponse(new Response('data: ' + frame + '\n\n'), receive)
      assert.equal(summary, 'Análise')
      receive(text)
      throw Error('reconnect')
    },
    attach: async receive => {
      receive({ type: 'thinking', delta: 'Análise atual', snapshot: true })
      receive(text)
      receive({ type: 'text', delta: 'Fim.' })
      receive({ type: 'done' })
      return 'attached'
    },
  })
  assert.equal(summary, 'Análise atual')
  assert.equal(last.content, 'Primeiro. Fim.')
  assert.equal(last.received, 3)
  assert.ok(!JSON.stringify(updates).includes('Análise'))
})
