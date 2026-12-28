import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createBook, readChapter, saveChapter } from '../server/core/book-service.ts'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'
import { resolveMcpBookScope } from '../server/mcp/scope-guard.ts'

test('Compact writer preserves direct calls and scopes nested operations', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-compact-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Fiction' })
  const other = await createBook(root, { title: 'Other' })
  const body = '# Sunrise\n' + 'Long content '.repeat(400) + 'Sunset'
  await saveChapter(root, id, 'cap-01', body)
  const scope = await resolveMcpBookScope(root, id)
  async function connect(compact: boolean) {
    const server = createGhostWriterMcpServer(root, scope, compact)
    const client = new Client({ name: 'gw-test', version: '1' })
    const [a, b] = InMemoryTransport.createLinkedPair()
    await Promise.all([client.connect(a), server.connect(b)])
    t.after(async () => {
      await client.close()
      await server.close()
    })
    return client
  }
  const compact = await connect(true)
  const classic = await connect(false)
  const full = (await classic.listTools()).tools
  const tools = (await compact.listTools()).tools
  const chars = (array: typeof tools) => JSON.stringify(array).length
  console.log({
    classic: full.length,
    compact: tools.length,
    classicChars: chars(full),
    compactChars: chars(tools),
  })
  assert.ok(tools.length <= 10 && chars(tools) < chars(full))
  const call = (name: string, args: Record<string, unknown>) =>
    compact.callTool({ name, arguments: args })
  async function load(name: string, args: Record<string, unknown>) {
    const result = await call(name, args)
    assert.ok(!result.isError, JSON.stringify(result.content))
    return JSON.parse((result.content as { text: string }[])[0].text)
  }
  const savedResearch=await load('gw_action',{name:'gw_record_research',args:{question:'Cartas da ilha',summary:'Manuscrito encontrado'}})
  assert.ok(savedResearch.saved)
  const reused=await load('gw_execute',{reads:[{name:'gw_research',args:{query:'cartas'}}]})
  assert.ok(JSON.stringify(reused).includes(savedResearch.id))
  assert.ok((await call('gw_action',{name:'gw_record_research',args:{bookId:other.id,question:'X',summary:'other'}})).isError)
  const { editSkill } = await import('../server/core/coauthor-skills.ts')
  const skill = (
    await editSkill(root, {
      action: 'save',
      name: 'Narrador',
      description: 'Revisar voz',
      body: 'Primeira pessoa.',
    })
  ).find((s) => !s.builtin)!
  assert.equal((await load('gw_read_skill', { skillId: skill.slug })).body, skill.body)
  const { locateMemory, readPreferences, savePreference } =
    await import('../server/core/author-memory.ts')
  const address = { bookId: id, chapterId: 'cap-01' }
  const pref = (await readPreferences(root, await locateMemory(root, address))).find(
    (s) => s.scope === 'chapter',
  )!
  await savePreference(root, { ...pref, ...address, text: 'Use o presente.' })
  const profile = await load('gw_execute', {
    code: 'const c=read("gw_review_overview").rows[0];return read("gw_editorial_memory",{chapterId:c.id}).preferences',
  })
  assert.deepEqual(profile.result, [{ scope: 'chapter', text: 'Use o presente.' }])
  assert.equal(profile.operations, 2)
  assert.ok(
    (
      await call('gw_execute', {
        code: 'return read("gw_editorial_memory",{bookId:' + JSON.stringify(other.id) + '})',
      })
    ).isError,
  )
  const review = await load('gw_action', { name: 'gw_review_overview', args: { scope: 'book' } })
  assert.equal(review.rows[0].id, 'cap-01')
  assert.ok(!JSON.stringify(review).includes('Sunrise'))
  const memory = await load('gw_action', {
    name: 'gw_editorial_memory',
    args: { chapterId: 'cap-01', query: 'Sunrise' },
  })
  assert.equal(memory.bookId, id)
  assert.equal(memory.chapter.id, 'cap-01')
  assert.ok(!JSON.stringify(memory).includes('Sunrise'))
  assert.ok(
    (await call('gw_action', { name: 'gw_editorial_memory', args: { bookId: other.id } })).isError,
  )
  const issues = await load('gw_action', { name: 'gw_get_threads', args: { section: 'issues' } })
  assert.equal(issues.total, 0)
  assert.ok(
    (await call('gw_action', { name: 'gw_review_overview', args: { bookId: other.id } })).isError,
  )
  const read = { name: 'gw_get_chapter', args: { chapterId: 'cap-01' } }
  const direct = await load(read.name, { ...read.args, bookId: id })
  assert.deepEqual(await load('gw_action', read), direct)
  const discovery = await load('gw_discover', { query: 'gw_get_threads' })
  assert.equal(discovery.items[0].name, 'gw_get_threads')
  assert.ok((await load('gw_describe', { name: read.name })).composable)
  const result = await load('gw_execute', { reads: [read, read], recipe: 'continuity' })
  assert.equal(result.operations, 1)
  assert.ok(result.result[0].ending.endsWith('Sunset'))
  assert.ok(JSON.stringify(result).length < body.length)
  const dynamic = await load('gw_execute', {
    code: 'const row = read("gw_review_overview",{scope:"book"}).rows[0]; return read("gw_get_chapter",{chapterId:row.id}).content.slice(-6)',
  })
  assert.equal(dynamic.operations, 2)
  assert.equal(dynamic.result, 'Sunset')
  const shared = await load('gw_execute', {
    reads: [read],
    code: 'return [typeof process,typeof fetch,data[0].revision===read("gw_get_chapter",{chapterId:"cap-01"}).revision]',
  })
  assert.deepEqual(shared.result, ['undefined', 'undefined', true])
  assert.equal(shared.operations, 1)
  const foreign = { ...read, args: { ...read.args, bookId: other.id } }
  for (const [name, args] of [
    ['gw_execute', { reads: [foreign] }],
    ['gw_execute', { code: 'return read("gw_mutate_chapter",{})' }],
    ['gw_execute', { code: 'return read("gw_get_chapter",' + JSON.stringify(foreign.args) + ')' }],
    [
      'gw_execute',
      { code: 'for(let i=0;i<7;i++)read("gw_get_chapter",{chapterId:"cap-01"});return true' },
    ],
    ['gw_execute', { code: 'return "a".repeat(8001)' }],
    ['gw_execute', { code: 'while(true){}' }],
    ['gw_action', foreign],
    ['gw_action', { name: 'gw_execute' }],
    ['gw_execute', { reads: [{ name: 'gw_mutate_chapter' }] }],
    ['gw_execute', { reads: Array(7).fill(read) }],
  ] as const)
    assert.ok((await call(name, args)).isError, name)
  const edit = {
    name: 'gw_mutate_chapter',
    args: {
      chapterId: 'cap-01',
      action: 'replace',
      search: 'Sunrise',
      replace: 'Dawn',
      expectedRevision: direct.revision,
    },
  }
  await load('gw_action', edit)
  assert.ok((await call('gw_action', edit)).isError)
  assert.ok((await readChapter(root, id, 'cap-01')).content.startsWith('# Dawn'))
})

test('HTTP exposes book tools only to the signed workspace and never to the global connection', async (t) => {
  const { createServer } = await import('node:http')
  const { signMcpScopeUrl } = await import('@ghost/engine')
  const { StreamableHTTPClientTransport } =
    await import('@modelcontextprotocol/sdk/client/streamableHttp.js')
  const { handleMcpHttpRequest } = await import('../server/mcp/http-handler.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-mcp-http-'))
  const { id } = await createBook(root, { title: 'HTTP' })
  const server = createServer((req, res) => void handleMcpHttpRequest(req, res, root))
  t.after(async () => {
    server.close()
    server.closeAllConnections()
    await rm(root, { recursive: true, force: true })
  })
  await new Promise<void>((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', resolve),
  )
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port + '/mcp'
  const other = await createBook(root, { title: 'Another book' })
  await saveChapter(root,other.id,'cap-01','Private original')
  const signed = signMcpScopeUrl(url, {workspaceId:id})
  const connect = async (target: string) => {
    const client = new Client({ name: 'qa', version: '1' })
    t.after(() => client.close())
    await client.connect(new StreamableHTTPClientTransport(new URL(target)))
    return client
  }
  const overview = (bookId:string) => ({ name:'gw_get_book_overview',arguments:{bookId} })
  const write = {name:'gw_mutate_chapter',arguments:{action:'save',bookId:other.id,chapterId:'cap-01',content:'Should not be saved'}}
  const [book, classic] = await Promise.all([connect(signed+'&catalog=compact'),connect(signed)])
  assert.ok((await book.listTools()).tools.some(tool=>tool.name==='gw_discover'))
  for (const client of [book,classic]) {
    assert.ok(!(await client.callTool(overview(id))).isError)
    assert.match(JSON.stringify((await client.callTool(overview(other.id))).content),/Acesso negado/)
    assert.match(JSON.stringify((await client.callTool(write)).content),/Acesso negado/)
  }
  const listing=await classic.callTool({name:'gw_list_books',arguments:{}})
  assert.ok(!JSON.stringify(listing.content).includes(other.id))
  for (const target of [url,url+'?scopeBook='+other.id,url+'?workspaceId='+other.id,signed+'&scopeBook='+other.id,signed+'&workspaceId='+other.id,signed+'x']) {
    const global = await connect(target)
    assert.ok(!global.getServerCapabilities()?.tools)
    assert.ok((await global.listResources()).resources.length)
    for (const request of [overview(other.id),write]) {
      await assert.rejects(global.callTool(request),/method not found|does not support|not supported/i)
    }
  }
  assert.equal((await readChapter(root,other.id,'cap-01')).content,'Private original')
})
