import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { externalToolCatalog, withExternalMcp, type ExternalEndpoint } from '@ghost/engine'
import { chapterRevision } from '../chapter-revision.ts'
import { pausedFor, type catalog, type Connection, type Context } from './catalog.ts'
import { refreshLogin } from './oauth.ts'

type Tool = Awaited<ReturnType<typeof externalToolCatalog>>[number]
function endpoint(c: Connection): ExternalEndpoint {
  return c.transport === 'http'
    ? {
        transport: 'http',
        url: c.url!,
        headers: c.oauth
          ? { ...c.credentials, Authorization: 'Bearer ' + c.oauth.accessToken }
          : c.credentials,
      }
    : { transport: 'stdio', command: c.command!, args: c.args, env: c.credentials }
}

function redact(c: Connection, text: string) {
  const secrets = Object.values(c.credentials)
  if (c.oauth) {
    secrets.push(c.oauth.accessToken)
    if (c.oauth.refreshToken) secrets.push(c.oauth.refreshToken)
  }
  for (const secret of secrets) {
    for (const value of new Set([secret, secret.replace(/^Bearer\s+/i, '')])) {
      if (value) text = text.replaceAll(value, '[redacted]')
    }
  }
  return text
}

function sanitized(c: Connection, value: unknown): unknown {
  if (typeof value === 'string') return redact(c, value)
  if (Array.isArray(value)) return value.map((v) => sanitized(c, v))
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [redact(c, k), sanitized(c, v)]),
    )
  return value
}
function describe(c: Connection, t: Tool) {
  return {
    name: t.name,
    description: redact(c, t.description ?? '').slice(0, 600),
    readOnly: t.annotations?.readOnlyHint === true && t.annotations.destructiveHint !== true,
    fingerprint: chapterRevision(
      JSON.stringify([t.name, t.description, t.inputSchema, t.annotations]),
    ),
  }
}

async function session<T>(
  c: Connection,
  signal: AbortSignal,
  run: (tools: Tool[], client: Client) => Promise<T>,
) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(45000)])
  return withExternalMcp(
    endpoint(c),
    'ghost-writer',
    async (client) => {
      const tools = await externalToolCatalog(client, deadline)
      if (
        new Set(tools.map((t) => t.name)).size !== tools.length ||
        tools.some((t) => !t.name || redact(c, t.name) !== t.name)
      )
        throw Error('catalog')
      return run(tools, client)
    },
    deadline,
  )
}

export async function testConnection(c: Connection, signal: AbortSignal) {
  return session(c, signal, async (tools) => tools.map((t) => describe(c, t)))
}

export async function useConnection(
  {
    store,
    context,
    id,
  }: { store: Awaited<ReturnType<typeof catalog>>; context: Context; id: string },
  signal: AbortSignal,
  request: { toolName?: string; args?: Record<string, unknown>; query?: string; offset?: number },
) {
  const current = await store.current(context, id)
  if (
    pausedFor(current, context) ||
    !current.allowed.length ||
    (request.toolName && !current.allowed.includes(request.toolName))
  )
    throw Error('denied')
  const c = await refreshLogin(store, context, current)
  return session(c, signal, async (tools, client) => {
    const permitted = tools.filter(
      (t) =>
        c.allowed.includes(t.name) &&
        c.tools.some((s) => s.name === t.name && s.fingerprint === describe(c, t).fingerprint),
    )
    if (permitted.length !== c.allowed.length) throw Error('changed')
    await store.current(context, id, c.version)
    signal.throwIfAborted()
    if (!request.toolName) {
      const filtered = permitted.filter((t) =>
        (t.name + ' ' + (t.description ?? ''))
          .toLowerCase()
          .includes(request.query?.toLowerCase() ?? ''),
      )
      const offset = request.offset ?? 0
      const items = filtered
        .slice(offset, offset + 5)
        .map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }))
      return sanitized(c, {
        items,
        total: filtered.length,
        nextOffset: offset + items.length < filtered.length ? offset + items.length : null,
      })
    }
    const result = await client.callTool(
      { name: request.toolName, arguments: request.args ?? {} },
      undefined,
      { signal, timeout: 30000 },
    )
    if (result.isError) throw Error('tool')
    const response = { content: result.content, structuredContent: result.structuredContent }
    if (JSON.stringify(response).length > 128000) throw Error('result')
    return sanitized(c, response)
  })
}
