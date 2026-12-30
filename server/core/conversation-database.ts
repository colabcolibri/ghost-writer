import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { getGwHomeDir, type AgentStreamEvent } from '@ghost/engine'
import { applyEvent, finishMessage, type ChatMessage } from '../../src/lib/conversation-events.ts'

export type Thread = {
  id: string
  bookId: string
  updatedAt: string
  title: string
  providerId: string
  model: string
  scopeVersion: number
  messages: ChatMessage[]
}
const live = new Set<string>()
export function transaction<T>(db: DatabaseSync, work: () => T) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function openHistory(root: string, book: string, home = getGwHomeDir()) {
  const dir = path.join(home, 'writer-conversations')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const base = path.join(
    dir,
    createHash('sha256')
      .update(JSON.stringify([root, book]))
      .digest('hex'),
  )
  const db = new DatabaseSync(base + '.sqlite')
  try {
    chmodSync(base + '.sqlite', 0o600)
    db.exec(`PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS threads(id TEXT PRIMARY KEY,meta TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS messages(seq INTEGER PRIMARY KEY,thread TEXT REFERENCES threads ON DELETE CASCADE,id TEXT,body TEXT NOT NULL,UNIQUE(thread,id));
 CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,thread TEXT REFERENCES threads ON DELETE CASCADE,run TEXT,body TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS events_run ON events(run,seq);
 CREATE TABLE IF NOT EXISTS deleted(id TEXT PRIMARY KEY);`)
    transaction(db, () => {
      if (db.prepare('PRAGMA user_version').get()?.user_version !== 0) return
      if (existsSync(base + '.json')) {
        const legacy = JSON.parse(readFileSync(base + '.json', 'utf8')) as {
          threads: Thread[]
          deleted: string[]
        }
        for (const t of legacy.threads) {
          if (t.bookId !== book) throw Error('Conversa de outra obra')
          append(db, t)
        }
        for (const id of legacy.deleted) remove(db, id)
      }
      db.exec('PRAGMA user_version=1')
    })
    return db
  } catch (e) {
    db.close()
    throw e
  }
}

export function remove(db: DatabaseSync, id: string) {
  db.prepare('DELETE FROM threads WHERE id=?').run(id)
  db.prepare('INSERT OR IGNORE INTO deleted VALUES(?)').run(id)
}

export function append(db: DatabaseSync, { messages, ...meta }: Thread) {
  if (db.prepare('SELECT 1 FROM deleted WHERE id=?').get(meta.id))
    throw Error('Conversa excluída. Abra uma nova conversa.')
  db.prepare(
    'INSERT INTO threads(id,meta) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET meta=excluded.meta',
  ).run(meta.id, JSON.stringify(meta))
  const insert = db.prepare('INSERT INTO messages(thread,id,body) VALUES(?,?,?)')
  for (const m of messages) insert.run(meta.id, m.id, JSON.stringify(m))
}

function fold(db: DatabaseSync, thread: string, initial: ChatMessage, closed: boolean) {
  let answer = initial
  let reason: ChatMessage['recovery'] = 'interrupted'
  for (const row of db
    .prepare('SELECT body FROM events WHERE run=? AND thread=? ORDER BY seq')
    .iterate(initial.runId!, thread)) {
    const event = JSON.parse(String(row.body)) as AgentStreamEvent
    answer = applyEvent(answer, event)
    if (event.type === 'done') reason = event.stopped ? 'stopped' : undefined
    if (event.type === 'error') reason = undefined
  }
  return !closed && live.has(initial.runId!) ? answer : finishMessage(answer, reason)
}
export function readThread(db: DatabaseSync, id: string): Thread | undefined {
  const row = db.prepare('SELECT meta FROM threads WHERE id=?').get(id)
  if (!row) return
  const messages = db
    .prepare('SELECT body FROM messages WHERE thread=? ORDER BY seq')
    .all(id)
    .map((row) => {
      const msg = JSON.parse(String(row.body)) as ChatMessage
      return msg.streaming && msg.runId ? fold(db, id, msg, false) : msg
    })
  return { ...JSON.parse(String(row.meta)), messages }
}

export function recordEvents(db: DatabaseSync, thread: string, initial: ChatMessage) {
  const run = initial.runId!
  live.add(run)
  const insert = db.prepare('INSERT INTO events(thread,run,body) VALUES(?,?,?)')
  let closed = false
  return (event: AgentStreamEvent | 'closed') => {
    if (closed) return
    if (event !== 'closed') {
      // Preserve event positions for SSE replay without archiving provider session handles.
      const safe =
        event.type === 'session'
          ? { type: 'session' }
          : event.type === 'done'
            ? { type: 'done', stopped: event.stopped }
            : event
      insert.run(thread, run, JSON.stringify(safe))
      return
    }
    closed = true
    live.delete(run)
    try {
      transaction(db, () => {
        const answer = fold(db, thread, initial, true)
        db.prepare('UPDATE messages SET body=? WHERE thread=? AND id=?').run(
          JSON.stringify(answer),
          thread,
          initial.id,
        )
        db.prepare('DELETE FROM events WHERE thread=? AND run=?').run(thread, run)
      })
    } finally {
      db.close()
    }
  }
}
