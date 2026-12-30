import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdtemp, rm, readdir, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { z } from 'zod'
import { createMcpHttpHandler } from '@ghost/engine'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createWriterApiDispatcher } from '../server/api-handler.ts'
import { createGhostWriterMcpServer } from '../server/mcp/create-server.ts'
import { resolveMcpBookScope } from '../server/mcp/scope-guard.ts'
import { catalog as privateCatalog } from '../server/core/connections/catalog.ts'
import { createBook } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'

async function fixture(t: TestContext) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-mcp-hub-'))
  const root = path.join(dir, 'books')
  const home = path.join(dir, 'private')
  const previous = { ...process.env }
  process.env.GW_MCP_HOME = home
  process.env.GW_BOOKS_DIR = root
  t.after(async () => {
    for (const key of ['GW_MCP_HOME', 'GW_BOOKS_DIR'])
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    await rm(dir, { recursive: true, force: true })
  })
  const { id } = await createCollection(root, { title: 'Coleção' })
  const { bookId: a } = await addTomeToCollection(root, id, { title: 'Um' })
  const { bookId: b } = await addTomeToCollection(root, id, { title: 'Dois' })
  const { id: other } = await createBook(root, { title: 'Outro' })
  const api = createWriterApiDispatcher({ projectRoot: dir, apiBaseUrl: 'http://127.0.0.1' })
  const counters = { requests: 0, calls: 0, change: false }
  const oauth = {
    registrations: 0,
    challenge: '',
    redirect: '',
    exchanges: 0,
    refreshes: 0,
    foreign: false,
    reject: false,
  }
  const mock = createMcpHttpHandler({
    createServer: async () => {
      const server = new McpServer({ name: 'test', version: '1' })
      server.registerTool(
        'find',
        { description: counters.change ? 'different' : 'Lookup', inputSchema: { q: z.string() } },
        async ({ q }) => {
          counters.calls++
          return { content: [{ type: 'text', text: q + ' private-key' }] }
        },
      )
      server.registerTool('other', { inputSchema: {} }, async () => ({ content: [] }))
      return server
    },
  })
  const server = createServer(async (req, res) => {
    const send = (payload: unknown, status = 200) =>
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload))
    if (req.url === '/.well-known/oauth-protected-resource/example')
      return send({ resource: url, authorization_servers: [base], scopes_supported: ['mcp'] })
    if (req.url === '/.well-known/oauth-authorization-server')
      return send({
        issuer: base,
        authorization_endpoint: base + '/authorize',
        token_endpoint: oauth.foreign ? 'https://other.invalid/token' : base + '/token',
        registration_endpoint: base + '/register',
        response_types_supported: ['code'],
        code_challenge_methods_supported: ['S256'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        token_endpoint_auth_methods_supported: ['none'],
      })
    if (req.url === '/register' || req.url === '/token') {
      let body = ''
      for await (const chunk of req) body += chunk
      if (req.headers.authorization || body.includes('private-key'))
        return send({ error: 'unexpected_credential' }, 400)
      if (req.url === '/register') {
        const input = JSON.parse(body)
        oauth.registrations++
        oauth.redirect = input.redirect_uris[0]
        return send({ ...input, client_id: 'test-client' }, 201)
      }
      const data = new URLSearchParams(body)
      if (data.get('client_id') !== 'test-client' || data.get('resource') !== url)
        return send({ error: 'invalid_client' }, 400)
      if (
        data.get('grant_type') === 'refresh_token' &&
        data.get('refresh_token') === 'refresh-secret'
      ) {
        oauth.refreshes++
        if (oauth.reject)
          return send({ error: 'invalid_grant', error_description: 'private-key' }, 400)
        return send({ access_token: 'private-key', token_type: 'Bearer', expires_in: 3600 })
      }
      if (
        data.get('redirect_uri') !== oauth.redirect ||
        data.get('code') !== 'ok' ||
        createHash('sha256')
          .update(data.get('code_verifier') ?? '')
          .digest('base64url') !== oauth.challenge
      )
        return send({ error: 'invalid_grant' }, 400)
      oauth.exchanges++
      return send({
        access_token: 'short-secret',
        token_type: 'Bearer',
        refresh_token: 'refresh-secret',
        expires_in: 1,
      })
    }
    if (req.url === '/forbidden') return send({ error: 'private-key' }, 403)
    if (req.url === '/example') {
      counters.requests++
      if (req.headers.authorization !== 'Bearer private-key') {
        res.writeHead(401, { 'WWW-Authenticate': 'Bearer scope="mcp"' }).end('private-key')
        return
      }
      return mock(req, res)
    }
    if (!(await api.handleRequest(req, res))) res.writeHead(404).end()
  })
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  await new Promise<void>((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const base = 'http://127.0.0.1:' + address.port
  const url = base + '/example'
  const admin = (action = '', body?: unknown, method = body ? 'POST' : 'GET', headers = {}) =>
    fetch(base + '/api/mcp/connections' + action + '?bookId=' + a, {
      method,
      headers: { 'X-Writer-MCP': 'settings', 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
  const list = async () => {
    const result = await admin()
    assert.equal(result.status, 200)
    const data = await result.json()
    assert.doesNotMatch(JSON.stringify(data), /private-key|refresh-secret|short-secret/)
    return data.connections
  }
  async function agent(book: string, compact = false) {
    const server = createGhostWriterMcpServer(root, await resolveMcpBookScope(root, book), compact)
    const client = new Client({ name: 'tests', version: '1' })
    const [l, r] = InMemoryTransport.createLinkedPair()
    await Promise.all([server.connect(l), client.connect(r)])
    t.after(async () => {
      await client.close()
      await server.close()
    })
    return async (name: string, args = {}, fail = false) => {
      const reply = await client.callTool(
        compact && !['gw_discover', 'gw_execute'].includes(name)
          ? { name: 'gw_action', arguments: { name, args } }
          : { name, arguments: args },
      )
      assert.equal(Boolean(reply.isError), fail, JSON.stringify(reply.content))
      if (fail) return
      const text = (reply.content as { text: string }[])[0].text
      assert.doesNotMatch(text, /private-key|refresh-secret|short-secret/)
      return JSON.parse(text)
    }
  }
  return { url, a, b, other, agent, admin, list, counters, home, oauth, root }
}
const key = (row: { id: string; version: string }) => ({ id: row.id, version: row.version })
test('agent registers inactive MCP, author grants one tool, access stays scoped and revocable', async (t) => {
  const { a, b, other, admin, list, counters, url, agent, home } = await fixture(t)
  const first = await agent(a, true),
    sibling = await agent(b),
    outside = await agent(other)
  const draft = { name: 'Referências', scope: 'collection', transport: 'http', url }
  const catalog = await first('gw_discover', { query: 'gw_ext_register_server' })
  assert.equal(catalog.items[0].name, 'gw_ext_register_server')
  await first('gw_ext_register_server', { ...draft, scope: 'library' }, true)
  await first('gw_ext_register_server', { ...draft, url: 'http://public.example/mcp' }, true)
  const reg = await first('gw_ext_register_server', draft)
  assert.equal(reg.pendingApproval, true)
  const serverId = reg.id
  await first('gw_ext_inspect_tools', { serverId }, true)
  assert.equal(counters.requests, 0)
  assert.equal((await outside('gw_ext_list_servers')).servers.length, 0)
  assert.equal((await sibling('gw_ext_list_servers')).servers.length, 1)
  const [pending] = await list()
  assert.equal(pending.fromAgent, true)
  assert.equal(
    (
      await admin('', {
        previous: key(pending),
        connection: draft,
        credentials: { Authorization: 'Bearer private-key' },
      })
    ).status,
    200,
  )
  const [saved] = await list()
  assert.equal((await admin('/test', key(saved))).status, 200)
  const [tested] = await list()
  assert.equal(tested.tools.length, 2)
  assert.equal((await admin('/access', { ...key(saved), allowed: ['find'] })).status, 409)
  assert.equal((await admin('/access', { ...key(tested), allowed: ['unknown'] })).status, 400)
  assert.equal((await admin('/access', { ...key(tested), allowed: ['find'] })).status, 200)
  const inspected = await first('gw_ext_inspect_tools', { serverId })
  assert.deepEqual(
    inspected.items.map((i) => i.name),
    ['find'],
  )
  const args = { serverId, toolName: 'find', args: { q: 'ondas' } }
  await first('gw_ext_call_tool', { ...args, toolName: 'other' }, true)
  await first('gw_execute', { reads: [{ name: 'gw_ext_call_tool', args }] }, true)
  await outside('gw_ext_call_tool', args, true)
  assert.equal(counters.calls, 0)
  const [shared] = await list()
  assert.equal((await admin('/pause', { ...key(shared), paused: true })).status, 200)
  assert.equal((await first('gw_ext_list_servers')).servers.length, 0)
  await first('gw_ext_call_tool', args, true)
  assert.match((await sibling('gw_ext_call_tool', args)).content[0].text, /ondas/)
  assert.equal(counters.calls, 1)
  const [paused] = await list()
  assert.ok(paused.paused)
  assert.equal((await admin('/pause', { ...key(paused), paused: false })).status, 200)
  counters.change = true
  await first('gw_ext_call_tool', args, true)
  assert.equal(counters.calls, 1)
  const [active] = await list()
  assert.equal((await admin('/access', { ...key(active), allowed: [] })).status, 200)
  const count = counters.requests
  await first('gw_ext_call_tool', args, true)
  assert.equal(counters.requests, count)
  assert.equal(
    (await stat(path.join(home, (await readdir(home))[0], serverId + '.json'))).mode & 0o777,
    0o600,
  )
  const [disabled] = await list()
  assert.equal((await admin('', key(disabled), 'DELETE')).status, 200)
  assert.equal((await list()).length, 0)
})
test('local MCP requires explicit testing, supports stdio and isolates individual books', async (t) => {
  const { agent, a, b, admin, list } = await fixture(t)
  const first = await agent(a),
    second = await agent(b)
  assert.equal((await admin('', undefined, 'GET', { Origin: 'https://example.org' })).status, 403)
  assert.equal((await admin('', undefined, 'GET', { 'X-Writer-MCP': '' })).status, 403)
  const args = [
    '--input-type=module',
    '-e',
    `import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';const server=new McpServer({name:'mock',version:'1'});server.registerTool('ok',{inputSchema:{}},async()=>({content:[{type:'text',text:process.env.KEY?'ready':'missing'}]}));await server.connect(new StdioServerTransport())`,
  ]
  const connection = {
    name: 'Local',
    transport: 'stdio',
    command: process.execPath,
    args,
    scope: 'book',
  }
  assert.equal((await admin('', { connection, credentials: { KEY: 'private-key' } })).status, 200)
  const [saved] = await list()
  const serverId = saved.id
  assert.equal((await second('gw_ext_list_servers')).servers.length, 0)
  assert.equal((await admin('/test', key(saved))).status, 200)
  const [tested] = await list()
  assert.equal((await admin('/access', { ...key(tested), allowed: ['ok'] })).status, 200)
  assert.equal(
    (await first('gw_ext_call_tool', { serverId, toolName: 'ok' })).content[0].text,
    'ready',
  )
  await second('gw_ext_call_tool', { serverId, toolName: 'ok' }, true)
  const [active] = await list()
  assert.equal(
    (await admin('', { connection: { ...connection, args: [] }, previous: key(active) })).status,
    200,
  )
  const [edited] = await list()
  assert.deepEqual(edited.credentialKeys, [])
  assert.deepEqual(edited.allowed, [])
})

test('HTTP diagnostics distinguish authentication, permissions and endpoint without exposing response bodies', async (t) => {
  const { url, admin, list } = await fixture(t)
  for (const [path, status] of [
    ['/example', 401],
    ['/forbidden', 403],
    ['/invalid', 404],
  ] as const) {
    await admin('', { connection: { name: path, url: new URL(path, url).href, transport: 'http' } })
    const saved = (await list()).find((c) => c.name === path)
    const res = await admin('/test', key(saved))
    const { error } = await res.json()
    assert.equal(res.status, 400)
    assert.match(error, new RegExp('HTTP ' + status))
    assert.doesNotMatch(error, /private-key/)
    if (status === 401) assert.match(error, /OAuth.*Bearer/)
  }
})

test('OAuth public client binds PKCE and state to one connection, refreshes and requires separate tool grants', async (t) => {
  const { url, admin, list, oauth, agent, a, root } = await fixture(t)
  const connection = { name: 'Login', url, transport: 'http' }
  await admin('', { connection, credentials: { authorization: 'Bearer private-key' } })
  const [saved] = await list()
  oauth.foreign = true
  assert.equal((await admin('/oauth/start', key(saved))).status, 400)
  assert.equal(oauth.registrations, 0)
  oauth.foreign = false
  const begin = async (row = saved) => {
    const res = await admin('/oauth/start', key(row))
    const data = await res.json()
    assert.equal(res.status, 200, JSON.stringify(data))
    const params = new URL(data.authorizationUrl).searchParams
    assert.equal(params.get('scope'), 'mcp')
    assert.equal(params.get('resource'), url)
    assert.equal(params.get('code_challenge_method'), 'S256')
    assert.equal(params.get('state'), data.state)
    oauth.challenge = params.get('code_challenge')!
    return oauth.redirect + '?state=' + data.state
  }
  const canceled = await begin()
  assert.equal((await fetch(canceled + '&error=access_denied')).status, 400)
  assert.equal((await fetch(canceled + '&code=ok')).status, 400)
  assert.equal((await fetch((await begin()) + '&code=ok&iss=https://wrong.example')).status, 400)
  assert.equal(oauth.exchanges, 0)
  assert.deepEqual((await list())[0].credentialKeys, ['authorization'])
  const callback = (await begin()) + '&code=ok&iss=' + encodeURIComponent(new URL(url).origin)
  const res = await fetch(callback)
  assert.equal(res.status, 200)
  assert.doesNotMatch(await res.text(), /private-key|refresh-secret|short-secret/)
  assert.equal((await fetch(callback)).status, 400)
  assert.equal(oauth.exchanges, 1)
  const [connected] = await list()
  assert.equal(connected.oauthConnected, true)
  assert.deepEqual(connected.credentialKeys, [])
  const client = await agent(a)
  const serverId = connected.id
  await client('gw_ext_inspect_tools', { serverId }, true)
  assert.equal(oauth.refreshes, 0)
  assert.equal((await admin('/test', key(connected))).status, 200)
  assert.equal(oauth.refreshes, 1)
  const [tested] = await list()
  assert.deepEqual(tested.allowed, [])
  await admin('/access', { ...key(tested), allowed: ['find'] })
  await client('gw_ext_call_tool', { serverId, toolName: 'find', args: { q: 'ok' } })
  const [active] = await list()
  const store = await privateCatalog(root)
  await store.update({ bookId: a }, serverId, active.version, (c) => ({
    ...c,
    oauth: { ...c.oauth!, expiresAt: Date.now() - 1 },
  }))
  const [enabled] = await list()
  await Promise.all([
    client('gw_ext_inspect_tools', { serverId }),
    client('gw_ext_inspect_tools', { serverId }),
  ])
  assert.equal(oauth.refreshes, 2)
  assert.equal((await list())[0].version, enabled.version)
  const registrations = oauth.registrations
  assert.equal((await fetch((await begin(enabled)) + '&code=ok')).status, 200)
  assert.equal(oauth.registrations, registrations)
  const [again] = await list()
  assert.deepEqual(again.allowed, [])
  assert.equal(again.tested, false)
  oauth.reject = true
  const error = await (await admin('/test', key(again))).json()
  assert.match(error.error, /OAuth/)
  assert.doesNotMatch(error.error, /private-key/)
  const stale = await begin(again)
  assert.equal((await admin('/oauth/disconnect', key(again))).status, 200)
  assert.equal((await fetch(stale + '&code=ok')).status, 400)
  assert.equal((await list())[0].oauthConnected, false)
  assert.equal(oauth.exchanges, 2)
})
