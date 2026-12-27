import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { saveKnowledgeBinaryFile, readKnowledgeBinaryFile, saveKnowledgeFile } from '../server/core/knowledge-service.ts'
import { createBook } from '../server/core/book-service.ts'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'

test('Word originals are readable and searchable through Writer MCP', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-notes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Notas' })
  const server = createGhostWriterMcpServer(root)
  const client = new Client({ name: 'writer-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  try {
    for (const name of ['Contrato.doc', 'Contrato.docx']) {
      const bytes = await readFile(new URL('./fixtures/' + name, import.meta.url))
      await saveKnowledgeBinaryFile(root, id, name, bytes)
      const result = await client.callTool({ name: 'gw_read_knowledge_file', arguments: { bookId: id, path: name } })
      assert.match(JSON.stringify(result.content), /Ação literária/)
      await assert.rejects(saveKnowledgeFile(root, id, name, 'invalido'), /Word/)
      await assert.rejects(saveKnowledgeBinaryFile(root, id, name, Buffer.from('invalido')), /Word/)
      assert.deepEqual((await readKnowledgeBinaryFile(root, id, name)).buffer, bytes)
    }
    const result = await client.callTool({ name: 'gw_search_knowledge', arguments: { bookId: id, query: 'exclusivo' } })
    const hits = JSON.parse((result.content as { text: string }[])[0].text).results
    assert.deepEqual(hits.map((hit: {path:string}) => hit.path).sort(), ['Contrato.doc', 'Contrato.docx'])
  } finally {
    await client.close()
    await server.close()
  }
})
