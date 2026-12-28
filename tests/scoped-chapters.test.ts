import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createBook, readChapter, saveChapter } from '../server/core/book-service.ts'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'
import { resolveMcpBookScope } from '../server/mcp/scope-guard.ts'
import { resolveScopedAgentEnv } from '../server/core/book-agent.ts'

test('Scoped MCP pages preserve Unicode, reject stale writes and deny access to another book', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-scope-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await assert.rejects(resolveScopedAgentEnv(root, 'http://127.0.0.1/mcp', 'missing'))
  const { id } = await createBook(root, { title: 'Notas' })
  const other = await createBook(root, { title: 'Outro livro' })
  const text = 'Olá 🌿\n\nSegundo parágrafo'
  await saveChapter(root, id, 'cap-01', text)
  const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, id))
  const client = new Client({ name: 'scope-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const call = (name: string, args: Record<string, unknown>) =>
      client.callTool({
        name,
        arguments: { bookId: id, chapterId: 'cap-01', ...args },
      })
    const read = async (args: Record<string, unknown>) => {
      const result = await call('gw_get_chapter', args)
      assert.ok(!result.isError, JSON.stringify(result.content))
      return JSON.parse((result.content as { text: string }[])[0].text)
    }
    const first = await read({ limit: 5 })
    assert.equal(first.content, 'Olá ')
    const rest = await read({ offset: first.nextOffset })
    assert.equal(rest.nextOffset, null)
    assert.equal(first.content + rest.content, text)
    assert.equal(first.revision, rest.revision)
    assert.ok((await call('gw_get_chapter', { bookId: other.id })).isError)
    const edit = { action: 'replace', search: 'Olá', replace: 'Oi', expectedRevision: first.revision }
    assert.ok(!(await call('gw_mutate_chapter', edit)).isError)
    const stale = await call('gw_mutate_chapter', {
      action: 'save',
      content: 'stale',
      expectedRevision: first.revision,
    })
    assert.ok(stale.isError)
    assert.equal((await readChapter(root, id, 'cap-01')).content, text.replace('Olá', 'Oi'))
  } finally {
    await client.close()
    await server.close()
  }
})

test('stdio only exposes the selected collection, never an unrelated book or collection', async (t) => {
  const { createCollection, addTomeToCollection } = await import('../server/core/collection-service.ts')
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-stdio-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const collection = await createCollection(root, { title: 'Ocean' })
  const first = await addTomeToCollection(root, collection.id, { title: 'Tide' })
  const sibling = await addTomeToCollection(root, collection.id, { title: 'Waves' })
  const other = await createCollection(root, { title: 'Forest' })
  const outside = await addTomeToCollection(root, other.id, { title: 'Pine' })
  await assert.rejects(resolveScopedAgentEnv(root, 'http://127.0.0.1/mcp'), /Abra um livro/)
  const client = new Client({ name: 'stdio-test', version: '1' })
  t.after(() => client.close())
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['server/mcp-server.ts', '--stdio', '--book', first.bookId],
      env: { GW_BOOKS_DIR: root, GW_HOME_DIR: path.join(root, '.gw') },
    }),
  )
  const read = (bookId: string) =>
    client.callTool({ name: 'gw_get_book_overview', arguments: { bookId } })
  assert.ok(!(await read(first.bookId)).isError)
  assert.ok(!(await read(sibling.bookId)).isError)
  assert.ok((await read(outside.bookId)).isError)
  const listing = await client.callTool({ name: 'gw_list_collections', arguments: {} })
  const [{ text }] = listing.content as { text: string }[]
  assert.equal(JSON.parse(text).count, 1)
  assert.ok(!text.includes(other.id))
})

test('old assistant answers do not reenter scoped sessions and completed attempts are not proof of success', async () => {
  const { resumePrompt } = await import('../src/modules/agent/conversation.ts')
  const { toolOutcome } = await import('../src/lib/tool-outcome.ts')
  assert.equal(
    resumePrompt(
      'question',
      [{ role: 'assistant', content: 'foreign data', legacyContext: true }],
      true,
    ),
    'question',
  )
  assert.equal(toolOutcome({ status: 'done' }), 'unknown')
  assert.equal(toolOutcome({ status: 'done', output: 'Acesso negado: outro livro' }), 'denied')
  assert.equal(toolOutcome({ status: 'done', output: '{"id":"book"}' }), 'confirmed')
})
