import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { prepareFootnotes } from '@ghost/docs'
import { createBook } from '../server/core/book-service.ts'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'

test('Writer MCP teaches and preserves footnotes across chapter edits', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-notes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Notas' })
  const server = createGhostWriterMcpServer(root)
  const client = new Client({ name: 'writer-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    const tools = await client.listTools()
    assert.ok(tools.tools.find(tool => tool.name === 'gw_mutate_chapter')?.description?.includes('[^fonte]'))
    const guide = await client.readResource({ uri: 'gw://guide/formatting' })
    assert.ok('text' in guide.contents[0])
    assert.match(guide.contents[0].text, /\[\^metodo\]:/)
    const chapter = { bookId: id, chapterId: 'cap-01' }
    const content = 'Texto[^a] e mais^[Nota curta].\n\n[^a]: Original'
    for (const edit of [{ action: 'save', content }, { action: 'replace', search: 'Original', replace: 'Revista' }]) {
      const result = await client.callTool({ name: 'gw_mutate_chapter', arguments: { ...chapter, ...edit } })
      assert.ok(!result.isError, JSON.stringify(result.content))
    }
    const result = await client.callTool({ name: 'gw_get_chapter', arguments: chapter })
    const saved = JSON.parse((result.content as { text: string }[])[0].text).content
    assert.equal(saved.trim(), content.replace('Original', 'Revista'))
    assert.deepEqual(prepareFootnotes(saved).notes.map(n => n.text), ['Revista', 'Nota curta'])
  } finally {
    await client.close()
    await server.close()
  }
})
