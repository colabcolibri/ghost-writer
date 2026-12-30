import { confirmed, eventChain, eventText } from '../../src/lib/event-links.ts'
import { terms, relevance } from '../../src/lib/relevance.ts'
import type { ThreadsFile } from './threads-service.ts'

type Focus = {
  bookId: string
  chapterId?: string
  passageId?: string
  query: string
  refs?: string[]
}
export function select(data: ThreadsFile, input: Focus, scope: 'book' | 'collection') {
  const words = terms(input.query)
  const section = input.passageId ?? input.chapterId
  const local = scope === 'book' ? input.bookId : undefined
  const related = (loc: { bookId?: string; chapterId?: string }) =>
    !!section && section === loc.chapterId && (loc.bookId || local) === input.bookId
  const candidates: { kind: string; id: string; text: string; score: number; updated: string }[] =
    []
  function add(kind: string, id: string, text: string, updated: string, score: number) {
    if (words.size && !score) return
    candidates.push({ kind, id, text: text.slice(0, 600), updated, score })
  }
  const rank = (s: string) => Math.min(8, relevance(words, s.slice(0, 2000)))
  const facts = data.canon.filter(confirmed)
  const links = new Map<string, number>()
  const scored = facts.map((f) => {
    const score =
      related({ bookId: f.sourceBookId, chapterId: f.sourceChapterId }) ||
      input.refs?.includes('canon:' + f.id)
        ? 20
        : rank([f.statement, ...(f.tags ?? [])].join(' '))
    for (const id of f.relatedThreadIds ?? []) links.set(id, Math.max(score, links.get(id) ?? 0))
    return { f, score }
  })
  const threads = new Map<string, number>()
  for (const t of data.threads) {
    if (t.status === 'abandoned') continue
    const beats = t.beats.map((b) => ({ b, score: related(b) ? 20 : rank(b.summary) }))
    const best = beats.sort((a, b) => b.score - a.score)[0]
    const score = Math.max(
      rank(t.title + ' ' + (t.description ?? '')),
      best?.score ?? 0,
      input.refs?.includes('thread:' + t.id) ? 20 : 0,
    )
    threads.set(t.id, score)
    const weight = Math.max(score, (links.get(t.id) ?? 0) * 0.8)
    if (t.status === 'resolved' && !weight) continue
    const beat = best?.score ? best.b : t.beats.at(-1)
    const chain = beat ? eventChain(t.beats, beat, local) : (t.description ?? '')
    const effects = beat ? t.beats.filter((x) => x.causeId === beat.id) : []
    add(
      'thread',
      t.id,
      [
        t.title.slice(0, 80),
        t.status,
        chain,
        ...effects.slice(0, 3).map((e) => '→ ' + eventText(e, local).slice(0, 120)),
        effects.length > 3 ? '…' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      t.updatedAt,
      weight,
    )
  }
  for (const { f, score } of scored) {
    const linked = (f.relatedThreadIds ?? []).reduce(
      (n, id) => Math.max(n, threads.get(id) ?? 0),
      0,
    )
    const source = [f.sourceBookId || local, f.sourceChapterId].filter(Boolean).join('/')
    add(
      'canon',
      f.id,
      [source, f.statement].filter(Boolean).join(' · '),
      f.updatedAt,
      Math.max(score, linked * 0.8),
    )
  }
  for (const i of data.issues)
    if (i.status !== 'resolved') {
      const text = i.title + ' · ' + i.description
      add(
        i.status,
        i.id,
        text,
        i.updatedAt,
        (i.locations.some(related) ? 20 : rank(text)) + (i.status === 'intentional' ? 3 : 0),
      )
    }
  candidates.sort((a, b) => b.score - a.score || (b.updated ?? '').localeCompare(a.updated ?? ''))
  return {
    scope,
    matches: candidates.length,
    items: candidates.slice(0, 5).map(({ kind, id, text }) => ({ kind, id, text })),
  }
}
