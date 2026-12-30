import { randomUUID } from 'node:crypto'
import {
  mkdir,
  lstat,
  readFile,
  readdir,
  rename,
  unlink,
  writeFile,
  realpath,
} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { withWriteLock } from '@ghost/engine'
import { z } from 'zod'
import type { ConnectionView, AccessScope } from '../../../src/types/mcp-connections.ts'
import { chapterRevision } from '../chapter-revision.ts'
import { resolveBookLocation } from '../book-service.ts'

export type Context = { bookId?: string; collectionId?: string }
const plain = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u)
export const draftFields = {
  name: plain,
  description: z.string().trim().max(500).default(''),
  scope: z.enum(['book', 'collection', 'library']).default('book'),
  transport: z.enum(['http', 'stdio']),
  url: z.string().max(2048).optional(),
  command: plain.optional(),
  args: z
    .array(
      z
        .string()
        .max(2000)
        .regex(/^[^\p{Cc}\p{Cf}]*$/u),
    )
    .max(50)
    .optional(),
}
export const draft = z
  .object(draftFields)
  .strict()
  .superRefine((item, ctx) => {
    const invalid = () => ctx.addIssue({ code: 'custom', message: 'Invalid MCP endpoint' })
    if (item.transport === 'stdio') {
      if (!item.command || item.url) invalid()
      return
    }
    if (!item.url || item.command || item.args || !URL.canParse(item.url)) return invalid()
    const url = new URL(item.url)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !(url.protocol === 'https:' || (local && url.protocol === 'http:'))
    )
      invalid()
  })
export const credentials = z.record(
  z.string().regex(/^[a-zA-Z_][\w-]{0,80}$/),
  z
    .string()
    .min(1)
    .max(8192)
    .regex(/^[^\r\n\0]+$/),
)
export const identity = { id: z.string().uuid(), version: z.string().uuid() }
const entry = draft.safeExtend({
  ...identity,
  owner: z.string().optional(),
  fromAgent: z.boolean(),
  credentials,
  oauth: z
    .object({
      issuer: z.string().url(),
      clientId: z.string().min(1),
      redirectUri: z.string().url(),
      accessToken: z
        .string()
        .min(1)
        .regex(/^[^\r\n\0]+$/),
      refreshToken: z.string().optional(),
      expiresAt: z.number().optional(),
    })
    .optional(),
  tools: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      readOnly: z.boolean(),
      fingerprint: z.string(),
    }),
  ),
  allowed: z.array(z.string()),
  pausedBooks: z.array(z.string()).default([]),
  tested: z.boolean(),
})
export type Connection = z.infer<typeof entry>
export function visible(item: Connection, context: Context) {
  if (!context.bookId) return true
  return (
    item.scope === 'library' ||
    (item.scope === 'book'
      ? item.owner === context.bookId
      : !!context.collectionId && item.owner === context.collectionId)
  )
}
export function pausedFor(item: Connection, context: Context) {
  return !!context.bookId && item.pausedBooks.includes(context.bookId)
}
export function display(item: Connection, context: Context): ConnectionView {
  const { credentials, oauth, tools, pausedBooks: _, ...info } = item
  return {
    ...info,
    paused: pausedFor(item, context),
    oauthConnected: !!oauth,
    credentialKeys: Object.keys(credentials),
    tools: tools.map(({ fingerprint: _, ...tool }) => tool),
  }
}
export async function contextFor(root: string, bookId?: string): Promise<Context> {
  if (!bookId) return {}
  const { bookDir, collectionId } = await resolveBookLocation(root, bookId)
  if (!(await lstat(path.join(bookDir, 'book.json'))).isFile()) throw Error('book')
  return { bookId, collectionId }
}
function ownership(scope: AccessScope, context: Context, previous?: Connection) {
  if (scope === 'library') return undefined
  const owner = scope === 'book' ? context.bookId : context.collectionId
  if (owner) return owner
  if (previous?.scope === scope && previous.owner) return previous.owner
  throw Error('scope')
}
export function configure(
  raw: unknown,
  context: Context,
  fromAgent: boolean,
  secret?: unknown,
  prev?: Connection,
): Connection {
  const input = draft.parse(raw)
  if (fromAgent && input.scope === 'library') throw Error('scope')
  const owner = ownership(input.scope, context, prev)
  const sameTarget =
    prev &&
    input.transport === prev.transport &&
    input.url === prev.url &&
    input.command === prev.command &&
    JSON.stringify(input.args ?? []) === JSON.stringify(prev.args ?? [])
  const values =
    secret === undefined && sameTarget ? prev.credentials : credentials.parse(secret ?? {})
  for (const key of Object.keys(values)) {
    if (/^(?:__proto__|constructor|prototype)$/i.test(key)) throw Error('key')
    if (
      input.transport === 'http' &&
      /^(?:host|cookie|origin|content-length|connection|transfer-encoding|upgrade|proxy-.*|sec-.*|x-writer-.*)$/i.test(
        key,
      )
    )
      throw Error('header')
  }
  return entry.parse({
    ...input,
    owner,
    fromAgent,
    id: prev?.id ?? randomUUID(),
    version: randomUUID(),
    credentials: values,
    oauth:
      sameTarget && !Object.keys(values).some((key) => key.toLowerCase() === 'authorization')
        ? prev.oauth
        : undefined,
    pausedBooks: input.scope === 'book' ? [] : (prev?.pausedBooks ?? []),
    tools: [],
    allowed: [],
    tested: false,
  })
}

// One private file per registration. Concurrent agent proposals never rewrite another connection.
export async function catalog(root: string) {
  const library = await realpath(root)
  const dir = path.resolve(
    process.env.GW_MCP_HOME || path.join(os.homedir(), '.ghost-writer', 'mcp'),
    chapterRevision(library),
  )
  if (dir === library || dir.startsWith(library + path.sep)) throw Error('private storage')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  if (!(await lstat(dir)).isDirectory() || (await realpath(dir)).startsWith(library + path.sep))
    throw Error('private storage')
  function file(id: string) {
    return path.join(dir, z.string().uuid().parse(id) + '.json')
  }
  async function read(id: string) {
    if (!(await lstat(file(id))).isFile()) throw Error('private storage')
    const item = entry.parse(JSON.parse(await readFile(file(id), 'utf8')))
    if (item.id !== id) throw Error('id')
    return item
  }
  async function write(item: Connection) {
    const temp = file(randomUUID()) + '.tmp'
    await writeFile(temp, JSON.stringify(entry.parse(item)), { flag: 'wx', mode: 0o600 })
    try {
      await rename(temp, file(item.id))
    } finally {
      await unlink(temp).catch(() => {})
    }
    return item
  }
  async function list(context: Context) {
    const files = (await readdir(dir, { withFileTypes: true })).filter(
      (f) => f.isFile() && /^[a-f0-9-]{36}\.json$/.test(f.name),
    )
    const rows = await Promise.all(files.map((f) => read(f.name.slice(0, -5))))
    return rows.filter((r) => visible(r, context)).sort((a, b) => a.name.localeCompare(b.name))
  }
  async function current(context: Context, id: string, version?: string) {
    const item = await read(id)
    if (!visible(item, context) || (version && version !== item.version)) throw Error('conflict')
    return item
  }
  async function update(
    context: Context,
    id: string,
    version: string,
    change: (before: Connection) => Connection | null,
  ) {
    return withWriteLock('external:' + file(id), async () => {
      const before = await current(context, id, version)
      const next = change(before)
      if (!next) return unlink(file(id))
      return write({ ...next, id, version: randomUUID() })
    })
  }
  // Rotation changes no settings. Keep the revision visible to already-open permission forms.
  async function rotateOAuth(
    context: Context,
    c: Connection,
    renew: (auth: NonNullable<Connection['oauth']>) => Promise<NonNullable<Connection['oauth']>>,
  ) {
    return withWriteLock('external:' + file(c.id), async () => {
      const latest = await current(context, c.id, c.version)
      if (!latest.oauth) throw Error('conflict')
      if (
        latest.oauth.accessToken !== c.oauth?.accessToken ||
        latest.oauth.expiresAt !== c.oauth.expiresAt
      )
        return latest
      return write({ ...latest, oauth: await renew(latest.oauth) })
    })
  }
  return { list, current, create: write, update, rotateOAuth }
}
