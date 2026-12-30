import type { ConnectionDraft, ConnectionList, ConnectionView } from '@/types/mcp-connections'
import { requestJson } from './book-repository'

export function connectionsApi(bookId?: string) {
  const route = (action = '') =>
    '/api/mcp/connections' + action + (bookId ? '?bookId=' + encodeURIComponent(bookId) : '')
  const headers = { 'Content-Type': 'application/json', 'X-Writer-MCP': 'settings' }
  const key = ({ id, version }: ConnectionView) => ({ id, version })
  const send = (action: string, data: unknown, method = 'POST') =>
    requestJson<{ ok: true }>(route(action), { method, headers, body: JSON.stringify(data) })
  return {
    list: () => requestJson<ConnectionList>(route(), { headers, cache: 'no-store' }),
    save: (
      connection: ConnectionDraft,
      credentials?: Record<string, string>,
      previous?: ConnectionView,
    ) => send('', { connection, credentials, previous: previous && key(previous) }),
    login: (item: ConnectionView) =>
      requestJson<{ authorizationUrl: string; state: string }>(route('/oauth/start'), {
        method: 'POST',
        headers,
        body: JSON.stringify(key(item)),
      }),
    disconnect: (item: ConnectionView) => send('/oauth/disconnect', key(item)),
    test: (item: ConnectionView) => send('/test', key(item)),
    pause: (item: ConnectionView, paused: boolean) => send('/pause', { ...key(item), paused }),
    permit: (item: ConnectionView, allowed: string[]) => send('/access', { ...key(item), allowed }),
    remove: (item: ConnectionView) => send('', key(item), 'DELETE'),
  }
}
