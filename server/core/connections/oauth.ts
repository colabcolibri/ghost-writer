import { randomUUID } from 'node:crypto'
import {
  discoverAuthorizationServerMetadata,
  discoverOAuthProtectedResourceMetadata,
  exchangeAuthorization,
  refreshAuthorization,
  registerClient,
  startAuthorization,
} from '@modelcontextprotocol/sdk/client/auth.js'
import type {
  AuthorizationServerMetadata,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js'
import type { FetchLike } from '@modelcontextprotocol/sdk/shared/transport.js'
import { catalog, contextFor, type Connection, type Context } from './catalog.ts'

type Session = NonNullable<Connection['oauth']>
type Client = Pick<Session, 'issuer' | 'clientId' | 'redirectUri'>
type Pending = Client & {
  root: string
  context: Context
  id: string
  version: string
  resource: string
  metadata: AuthorizationServerMetadata
  codeVerifier: string
}
const pending = new Map<string, Pending>()

// A proposed MCP URL is not permission to register or send tokens at a different origin.
function sameOrigin(resource: string, value: string | URL) {
  const url = new URL(value)
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.origin !== new URL(resource).origin ||
    url.username ||
    url.password ||
    url.hash
  )
    throw Error('origin')
  return url
}
function restrictedFetch(resource: string): FetchLike {
  const signal = AbortSignal.timeout(15000)
  return (url, init) => fetch(sameOrigin(resource, url), { ...init, signal, redirect: 'error' })
}
async function provider(resource: string, issuer: string, fetchFn: FetchLike) {
  sameOrigin(resource, issuer)
  const metadata = await discoverAuthorizationServerMetadata(issuer, { fetchFn })
  if (!metadata || metadata.issuer !== issuer) throw Error('issuer')
  sameOrigin(resource, metadata.token_endpoint)
  sameOrigin(resource, metadata.authorization_endpoint)
  return metadata
}

function clientInformation(clientId: string) {
  return { client_id: clientId, token_endpoint_auth_method: 'none' }
}
function session({ issuer, clientId, redirectUri }: Client, tokens: OAuthTokens): Session {
  if (tokens.token_type.toLowerCase() !== 'bearer') throw Error('token')
  return {
    issuer,
    clientId,
    redirectUri,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: tokens.expires_in === undefined ? undefined : Date.now() + tokens.expires_in * 1000,
  }
}

export async function beginLogin(
  root: string,
  context: Context,
  c: Connection,
  redirectUri: string,
) {
  if (c.transport !== 'http' || !c.url) throw Error('transport')
  const resource = c.url
  const fetchFn = restrictedFetch(resource)
  const info = await discoverOAuthProtectedResourceMetadata(resource, {}, fetchFn)
  const issuer = info.authorization_servers?.[0]
  if (!issuer || new URL(info.resource).href !== new URL(resource).href) throw Error('resource')
  const metadata = await provider(resource, issuer, fetchFn)
  const scopes = info.scopes_supported ?? metadata.scopes_supported
  const scope = scopes?.includes('mcp') ? 'mcp' : undefined
  let clientId =
    c.oauth?.issuer === issuer && c.oauth.redirectUri === redirectUri ? c.oauth.clientId : undefined
  if (!clientId) {
    const registered = await registerClient(issuer, {
      metadata,
      fetchFn,
      scope,
      clientMetadata: {
        client_name: 'Ghost Writer',
        redirect_uris: [redirectUri],
        grant_types: metadata.grant_types_supported?.includes('refresh_token')
          ? ['authorization_code', 'refresh_token']
          : ['authorization_code'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      },
    })
    if (registered.token_endpoint_auth_method && registered.token_endpoint_auth_method !== 'none')
      throw Error('client')
    clientId = registered.client_id
  }
  const state = randomUUID()
  const { authorizationUrl, codeVerifier } = await startAuthorization(issuer, {
    metadata,
    scope,
    state,
    resource,
    clientInformation: clientInformation(clientId),
    redirectUrl: redirectUri,
  })
  for (const [key, login] of pending) if (login.id === c.id) pending.delete(key)
  pending.set(state, {
    root,
    context,
    id: c.id,
    version: c.version,
    resource,
    issuer,
    clientId,
    metadata,
    redirectUri,
    codeVerifier,
  })
  setTimeout(() => pending.delete(state), 600000).unref()
  return { authorizationUrl: authorizationUrl.href, state }
}

export async function finishLogin(root: string, host: string, params: URLSearchParams) {
  const state = params.get('state') ?? ''
  const login = pending.get(state)
  if (!login || login.root !== root || new URL(login.redirectUri).host !== host) return undefined
  pending.delete(state)
  const code = params.get('code')
  const checkIssuer =
    params.has('iss') ||
    ('authorization_response_iss_parameter_supported' in login.metadata &&
      login.metadata.authorization_response_iss_parameter_supported === true)
  if (!code || params.has('error') || (checkIssuer && params.get('iss') !== login.issuer))
    return { state, ok: false }
  try {
    const { id, version, resource, issuer, metadata, codeVerifier, redirectUri } = login
    const context = await contextFor(root, login.context.bookId)
    const store = await catalog(root)
    await store.current(context, id, version)
    const tokens = await exchangeAuthorization(issuer, {
      metadata,
      clientInformation: clientInformation(login.clientId),
      authorizationCode: code,
      codeVerifier,
      redirectUri,
      resource,
      fetchFn: restrictedFetch(resource),
    })
    await store.update(context, id, version, (c) => ({
      ...c,
      oauth: session(login, tokens),
      credentials: Object.fromEntries(
        Object.entries(c.credentials).filter(([k]) => k.toLowerCase() !== 'authorization'),
      ),
      tested: false,
      tools: [],
      allowed: [],
    }))
    return { state, ok: true }
  } catch {
    return { state, ok: false }
  }
}

export class LoginExpired extends Error {}

// Only refresh after the caller has checked scope, pause and tool permissions.
export async function refreshLogin(
  store: Awaited<ReturnType<typeof catalog>>,
  context: Context,
  c: Connection,
) {
  const auth = c.oauth
  if (!auth || auth.expiresAt === undefined || auth.expiresAt > Date.now() + 30000) return c
  if (!auth.refreshToken) {
    if (auth.expiresAt > Date.now()) return c
    throw new LoginExpired()
  }
  return store.rotateOAuth(context, c, async (current) => {
    const refreshToken = current.refreshToken
    if (!refreshToken) throw new LoginExpired()
    const resource = c.url!
    const fetchFn = restrictedFetch(resource)
    try {
      const metadata = await provider(resource, auth.issuer, fetchFn)
      const tokens = await refreshAuthorization(auth.issuer, {
        metadata,
        clientInformation: clientInformation(auth.clientId),
        refreshToken,
        resource,
        fetchFn,
      })
      return session(current, tokens)
    } catch {
      throw new LoginExpired()
    }
  })
}
