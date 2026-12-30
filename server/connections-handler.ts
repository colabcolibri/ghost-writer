import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import {
  catalog,
  configure,
  contextFor,
  credentials,
  display,
  draft,
  identity,
} from './core/connections/catalog.ts'
import { testConnection } from './core/connections/gateway.ts'
import { beginLogin, refreshLogin } from './core/connections/oauth.ts'
import { connectionFailure } from './core/connections/diagnostics.ts'
import { oauthCallback } from './connections-callback.ts'
import { readBody, sendJson } from './http.ts'

const key = z.object(identity).strict()
const save = z
  .object({ previous: key.optional(), connection: draft, credentials: credentials.optional() })
  .strict()
const permissions = key.extend({ allowed: z.array(z.string()).max(1000) })
function trusted(req: IncomingMessage) {
  const { origin, host } = req.headers
  if (origin && origin !== 'http://' + host && origin !== 'https://' + host) return false
  return (
    req.headers['x-writer-mcp'] === 'settings' &&
    (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin')
  )
}

export async function connectionsRequest(req: IncomingMessage, res: ServerResponse, root: string) {
  const host = req.headers.host
  if (!host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host))
    return sendJson(res, 403, { error: 'Apenas acesso local.' })
  res.setHeader('Cache-Control', 'no-store')
  const url = new URL(req.url || '/', 'http://localhost')
  const action = url.pathname
  if (req.method === 'GET' && action === '/oauth/callback')
    return oauthCallback(res, root, host, url.searchParams)
  if (!trusted(req)) return sendJson(res, 403, { error: 'Use as configurações locais do Writer.' })
  try {
    const context = await contextFor(root, url.searchParams.get('bookId') ?? undefined)
    const store = await catalog(root)
    if (req.method === 'GET' && action === '/') {
      return sendJson(res, 200, {
        ...context,
        connections: (await store.list(context)).map((c) => display(c, context)),
      })
    }
    if (req.method === 'POST' && action === '/') {
      const { previous, connection, credentials } = save.parse(await readBody(req))
      const make = (prev?: Parameters<typeof configure>[4]) =>
        configure(connection, context, false, credentials, prev)
      if (previous) await store.update(context, previous.id, previous.version, make)
      else await store.create(make())
    } else if (req.method === 'POST' && action === '/oauth/start') {
      const { id, version } = key.parse(await readBody(req))
      const c = await store.current(context, id, version)
      const origin = req.headers.origin ?? 'http://' + host
      try {
        return sendJson(
          res,
          200,
          await beginLogin(root, context, c, origin + '/api/mcp/connections/oauth/callback'),
        )
      } catch {
        return sendJson(res, 400, {
          error:
            'Não foi possível iniciar o login. Verifique se o servidor oferece OAuth com registro dinâmico no mesmo domínio ou use um token em Editar.',
        })
      }
    } else if (req.method === 'POST' && action === '/oauth/disconnect') {
      const { id, version } = key.parse(await readBody(req))
      await store.update(context, id, version, (c) => {
        if (!c.oauth) throw Error('login')
        return { ...c, oauth: undefined, tested: false, tools: [], allowed: [] }
      })
    } else if (req.method === 'POST' && action === '/test') {
      const { id, version } = key.parse(await readBody(req))
      const current = await store.current(context, id, version)
      const ctrl = new AbortController()
      res.once('close', () => ctrl.abort())
      let tools
      try {
        const c = await refreshLogin(store, context, current)
        tools = await testConnection(c, ctrl.signal)
      } catch (error) {
        if (error instanceof Error && error.message === 'conflict') throw error
        return sendJson(res, 400, { error: connectionFailure(error) })
      }
      await store.update(context, id, version, (prev) => ({
        ...prev,
        tested: true,
        tools,
        allowed: prev.allowed.filter((name) =>
          tools.some(
            (t) =>
              t.name === name &&
              prev.tools.some((s) => s.name === name && t.fingerprint === s.fingerprint),
          ),
        ),
      }))
    } else if (req.method === 'POST' && action === '/pause') {
      const { id, version, paused } = key.extend({ paused: z.boolean() }).parse(await readBody(req))
      const { bookId } = context
      if (!bookId) throw Error('scope')
      await store.update(context, id, version, (c) => {
        if (c.scope === 'book') throw Error('scope')
        const books = new Set(c.pausedBooks)
        if (paused) books.add(bookId)
        else books.delete(bookId)
        return { ...c, pausedBooks: [...books] }
      })
    } else if (req.method === 'POST' && action === '/access') {
      const { id, version, allowed } = permissions.parse(await readBody(req))
      await store.update(context, id, version, (c) => {
        if (!c.tested || allowed.some((name) => !c.tools.some((t) => t.name === name)))
          throw Error('denied')
        return { ...c, allowed: [...new Set(allowed)] }
      })
    } else if (req.method === 'DELETE' && action === '/') {
      const { id, version } = key.parse(await readBody(req))
      await store.update(context, id, version, () => null)
    } else return sendJson(res, 404, { error: 'Operação indisponível.' })
    return sendJson(res, 200, { ok: true })
  } catch (error) {
    if (error instanceof Error && error.message === 'conflict')
      return sendJson(res, 409, { error: 'A conexão mudou. Atualize a lista antes de continuar.' })
    return sendJson(res, 400, {
      error: 'Confira o escopo, os dados da conexão e os nomes das credenciais.',
    })
  }
}
