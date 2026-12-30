import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import { finishLogin } from './core/connections/oauth.ts'

export async function oauthCallback(
  res: ServerResponse,
  root: string,
  host: string,
  params: URLSearchParams,
) {
  const result = await finishLogin(root, host, params)
  const nonce = randomUUID()
  res.writeHead(result?.ok ? 200 : 400, {
    'Content-Type': 'text/html; charset=utf-8',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`,
  })
  // Only a state generated and consumed by this server can notify the settings tab.
  const notification = result
    ? `new BroadcastChannel('writer-mcp-${result.state}').postMessage(${result.ok}); window.close()`
    : ''
  res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Ghost Writer · OAuth</title>
    <h1>Ghost Writer</h1><p>${
      result?.ok
        ? 'Login concluído. Volte ao Writer, atualize as conexões e teste o servidor.'
        : 'Login cancelado, inválido ou expirado. Volte ao Writer e inicie a conexão novamente.'
    }</p>
    <script nonce="${nonce}">history.replaceState(null,'',location.pathname); ${notification}</script></html>`)
}
