import fs from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'

export type LiveEventTopic =
  | 'chapters'
  | 'meta'
  | 'characters'
  | 'tags'
  | 'threads'
  | 'knowledge'
  | 'illustrations'
  | 'assets'
  | 'collections'
  | 'history'
  | 'subtasks'

export interface LiveChangeEvent {
  topics: LiveEventTopic[]
  timestamp: number
}

const clients = new Set<ServerResponse>()
let watcher: fs.FSWatcher | null = null
let watchedRoot: string | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let pendingTopics = new Set<LiveEventTopic>()

function classifyPath(relPath: string): LiveEventTopic | null {
  const norm = relPath.replace(/\\/g, '/')
  if (!norm || norm.includes('.DS_Store') || norm.includes('.tmp-')) return null

  // Git commits / checkouts / refs update history
  if (norm.includes('/.git/') || norm.startsWith('.git/')) {
    if (norm.endsWith('/HEAD') || norm.includes('/refs/heads/') || norm.endsWith('/index')) {
      return 'history'
    }
    return null
  }

  if (norm.includes('/chapters/') || norm.endsWith('.md')) return 'chapters'
  if (norm.includes('/conhecimento/')) return 'knowledge'
  if (norm.endsWith('threads.json')) return 'threads'
  if (norm.endsWith('characters.json') || norm.endsWith('concepts.json')) return 'characters'
  if (norm.endsWith('tags.json')) return 'tags'
  if (norm.endsWith('illustrations.json')) return 'illustrations'
  if (norm.endsWith('collection.json')) return 'collections'
  if (norm.endsWith('book.json')) return 'meta'
  if (norm.includes('/assets/') || norm.includes('/referencias/')) return 'assets'

  return 'meta'
}

function broadcast(event: LiveChangeEvent): void {
  if (clients.size === 0) return
  const payload = `event: gw-change\ndata: ${JSON.stringify(event)}\n\n`
  for (const res of clients) {
    try {
      res.write(payload)
    } catch {
      clients.delete(res)
    }
  }
}

export function publishLiveTopics(topics: LiveEventTopic[]): void {
  if (topics.length === 0) return
  broadcast({ topics, timestamp: Date.now() })
}

function scheduleBroadcast(topic: LiveEventTopic): void {
  pendingTopics.add(topic)
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    const topics = Array.from(pendingTopics)
    pendingTopics = new Set<LiveEventTopic>()
    debounceTimer = null
    if (topics.length > 0) {
      broadcast({ topics, timestamp: Date.now() })
    }
  }, 220)
}

export function ensureBooksWatcher(booksRoot: string): void {
  const resolved = path.resolve(booksRoot)
  if (watcher && watchedRoot === resolved) return

  if (watcher) {
    try {
      watcher.close()
    } catch {
      // ignore close errors
    }
    watcher = null
    watchedRoot = null
  }

  try {
    if (!fs.existsSync(resolved)) return
    watcher = fs.watch(resolved, { recursive: true }, (_eventType, fileName) => {
      if (!fileName) return
      const topic = classifyPath(String(fileName))
      if (topic) {
        scheduleBroadcast(topic)
        // Any content mutation also affects working tree status in History
        if (topic !== 'history') {
          scheduleBroadcast('history')
        }
      }
    })
    watcher.on('error', () => {
      // keep server resilient if watched directory is moved
    })
    watchedRoot = resolved
  } catch {
    // Graceful no-op on environments that don't support recursive fs.watch
  }
}

export function emitLiveTopics(topics: LiveEventTopic[]): void {
  for (const topic of topics) {
    scheduleBroadcast(topic)
  }
}

export async function handleLiveEventsRequest(
  req: IncomingMessage,
  res: ServerResponse,
  getBooksRoot: () => Promise<string>,
): Promise<void> {
  const booksRoot = await getBooksRoot()
  ensureBooksWatcher(booksRoot)

  res.statusCode = 200
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, timestamp: Date.now() })}\n\n`)
  clients.add(res)

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n')
    } catch {
      clearInterval(heartbeat)
      clients.delete(res)
    }
  }, 25000)

  req.on('close', () => {
    clearInterval(heartbeat)
    clients.delete(res)
  })
}
