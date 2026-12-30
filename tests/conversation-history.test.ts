import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { syncHistory } from '../server/core/conversation-history.ts'

test('conversation sync is scoped, strips credentials and keeps newer replies and deletions', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-history-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const sync = (input: unknown = {}, book = 'book') => syncHistory(dir, book, input, dir)
  const thread = {
    id: 'chat1',
    bookId: 'book',
    scopeVersion: 1,
    providerId: 'agy',
    model: 'auto',
    sessionId: 'private',
    updatedAt: new Date().toISOString(),
    title: 'Question',
    messages: [{ id: 'm1', role: 'user', content: 'Question' }],
  }
  const reply = {
    ...thread,
    messages: [...thread.messages, { id: 'm2', role: 'assistant', content: 'Reply' }],
  }
  await sync({ threads: [thread] })
  await sync({ threads: [reply] })
  const restored = await sync({ threads: [thread] })
  assert.equal(restored.threads[0].messages.at(-1)?.content, 'Reply')
  assert.ok(!JSON.stringify(restored).includes('private'))
  assert.equal((await sync({}, 'another')).threads.length, 0)
  await assert.rejects(sync({ threads: [thread] }, 'another'))
  const fork = {
    ...reply,
    messages: [...thread.messages, { id: 'm3', role: 'assistant', content: 'Different' }],
  }
  assert.deepEqual((await sync({ threads: [fork] })).conflicts, ['chat1'])
  await sync({ remove: thread.id })
  assert.equal((await sync({ threads: [reply] })).threads.length, 0)
})

import { manuscriptMessage } from '../src/lib/manuscript-message.ts'

test('only explicit selections are quoted, with correct ids, and paused context stays out of the prompt', () => {
  const selected = [
    { id: 'one', title: 'Início', text: 'Fala.\n“Volta.”' },
    { id: 'two', title: 'Final' },
  ]
  const game = manuscriptMessage('Compare', selected, true, false, true)
  assert.deepEqual(JSON.parse(game.prompt.split('\n').at(-1)!), [
    { passageId: 'one', title: 'Início', text: selected[0].text },
    { passageId: 'two', title: 'Final' },
  ])
  assert.ok(game.label?.includes(selected[0].text!))
  assert.match(manuscriptMessage('Compare', selected, false, false, true).prompt, /chapterId/)
  assert.deepEqual(manuscriptMessage('Compare', selected, false, false, false), {
    prompt: 'Compare',
  })
  assert.deepEqual(manuscriptMessage('/model auto', selected, true, false, true), {
    prompt: '/model auto',
  })
})

import { startConversation } from '../server/core/conversation-history.ts'
import { spawnSync } from 'node:child_process'
import { writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'

test('history migrates JSON, retains older messages and saves a turn independently of browser delivery', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-history-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const folder = path.join(dir, 'writer-conversations')
  await mkdir(folder)
  const filename =
    createHash('sha256')
      .update(JSON.stringify([dir, 'book']))
      .digest('hex') + '.json'
  const threads = Array.from({ length: 31 }, (_, i) => ({
    id: 'c' + i,
    scopeVersion: 1,
    bookId: 'book',
    providerId: 'agy',
    title: 'Title',
    model: 'auto',
    updatedAt: new Date().toISOString(),
    messages: Array.from({ length: 80 }, (_, n) => ({ role: 'user', id: 'm' + n, content: 'old' })),
  }))
  await writeFile(path.join(folder, filename), JSON.stringify({ threads, deleted: [] }))
  const input = {
    runId: 'demo',
    providerId: 'agy',
    prompt: 'private context',
    context: { threadId: 'c0' },
    turn: {
      id: 'ask',
      answerId: 'reply',
      previousId: 'm79',
      content: 'question',
      quotedMessages: [{ id: 'm0', role: 'user', excerpt: 'old' }],
    },
    attachments: [
      {
        id: 'att',
        fileName: 'att.png',
        name: 'test',
        mimeType: 'image/png',
        sizeBytes: 123,
        path: '/private',
        url: '/bad',
      },
    ],
  }
  const observe = startConversation(dir, 'book', input, dir)
  observe({ type: 'session', sessionId: 'private-token' })
  observe({ type: 'text', delta: 'part' })
  const read = async () =>
    (await syncHistory(dir, 'book', {}, dir)).threads.find((t) => t.id === 'c0')!.messages
  assert.equal((await read()).at(-1)?.content, 'part')
  assert.throws(() => startConversation(dir, 'book', { ...input, runId: 'other' }, dir))
  observe({ type: 'text', delta: ' two' })
  observe({ type: 'done' })
  observe('closed')
  const messages = await read()
  assert.equal((await syncHistory(dir, 'book', {}, dir)).threads.length, 31)
  assert.equal(messages.length, 82)
  assert.equal(messages[0].id, 'm0')
  assert.equal(messages.at(-2)?.attachments?.[0].url, '/api/agent/attachments/att.png')
  assert.equal(messages.at(-2)?.quotedMessages?.[0].excerpt, 'old')
  assert.equal(messages.at(-1)?.content, 'part two')
  assert.equal(messages.at(-1)?.recovery, undefined)
  assert.ok(!JSON.stringify(messages).includes('private'))
})

test('abrupt server exit keeps the request, text and unconfirmed tools without a browser', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-restart-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const child = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
 import {startConversation} from './server/core/conversation-history.ts'
 const observe=startConversation('root','book',{providerId:'agy',runId:'demo',prompt:'Hello'},process.argv[1])
 observe({type:'text',delta:'Partial'})
 observe({type:'tool',name:'edit',status:'running'})
 process.exit(0)`,
      dir,
    ],
    { encoding: 'utf8' },
  )
  assert.equal(child.status, 0, child.stderr)
  const [q, a] = (await syncHistory('root', 'book', {}, dir)).threads[0].messages
  assert.equal(q.content, 'Hello')
  assert.equal(a.content, 'Partial')
  assert.equal(a.recovery, 'interrupted')
  assert.equal(a.tools?.[0].status, 'unconfirmed')
})
