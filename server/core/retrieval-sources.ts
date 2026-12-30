import { confirmed, eventText } from '../../src/lib/event-links.ts'
import { readBookThreads } from './threads-service.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { sections } from '../../narrative/index.ts'
import type { Evidence } from '../../src/lib/context-evidence.ts'
import type { Research } from '../../src/lib/research.ts'
import { readBookEntities, type BookMetaFile } from './book-service.ts'
import { knowledgeEntries, readKnowledgeFile } from './knowledge-service.ts'
import { readNarrative } from './narrative.ts'
import { readText } from './narrative-history.ts'

export type Source = Pick<Evidence, 'id' | 'kind' | 'title' | 'scope'> & {
  version: string
  truncated?: boolean
  read: () => Promise<string>
}
type Scope = { bookDir: string; collectionDir?: string }
export async function collectSources(
  root: string,
  book: string,
  loc: Scope,
  meta: BookMetaFile,
  interactive: boolean,
  research: Research[],
) {
  const sources: Source[] = []
  let partial = false
  const { bookDir } = loc
  const add = (
    kind: Source['kind'],
    id: string,
    title: string,
    scope: Source['scope'],
    body: string,
  ) => {
    if (body.trim())
      sources.push({
        id: kind + ':' + id,
        kind,
        title,
        scope,
        version: body,
        read: async () => body,
      })
  }
  if (interactive) {
    const { source } = await readNarrative(bookDir)
    const lines = source.split(/\r?\n/)
    for (const row of sections(source))
      add('scene', row.id, row.title, 'book', lines.slice(row.start + 1, row.end).join('\n'))
  } else {
    const base = await fs.realpath(bookDir)
    for (const ch of meta.chapters ?? []) {
      try {
        const target = await fs.realpath(path.join(bookDir, ch.file))
        if (!target.startsWith(base + path.sep)) {
          partial = true
          continue
        }
        const stat = await fs.stat(target)
        if (!stat.isFile()) {
          partial = true
          continue
        }
        sources.push({
          id: 'chapter:' + ch.id,
          kind: 'chapter',
          scope: 'book',
          title: ch.title,
          version: JSON.stringify([target, stat.size, stat.ctimeMs, stat.mtimeMs, ch.title]),
          read: () => readText(target),
        })
      } catch {
        partial = true
      }
    }
  }
  try {
    for (const card of await readBookEntities(loc, meta.bookKind)) {
      const fields = [
        'name',
        'role',
        'description',
        'summary',
        'definition',
        'traits',
        'motivation',
        'goals',
        'backstory',
        'relationships',
        'applicationSteps',
        'commonPitfalls',
      ]
      const body = fields
        .flatMap((key) =>
          typeof card[key] === 'string'
            ? [card[key]]
            : Array.isArray(card[key])
              ? card[key].filter((x) => typeof x === 'string')
              : [],
        )
        .join('\n')
      add(
        meta.bookKind === 'nonfiction' ? 'concept' : 'character',
        String(card.id),
        String(card.name || card.id),
        card.scope === 'collection' ? 'collection' : 'book',
        body,
      )
    }
  } catch {
    partial = true
  }
  try {
    const { canon, threads } = await readBookThreads(root, book)
    for (const fact of canon)
      if (confirmed(fact))
        add(
          'canon',
          fact.id,
          fact.statement,
          fact.scope ?? 'book',
          [fact.sourceBookId, fact.sourceChapterId, fact.statement, ...(fact.tags ?? [])]
            .filter(Boolean)
            .join(' · '),
        )
    for (const thread of threads) {
      if (thread.status === 'abandoned') continue
      const events = new Map(thread.beats.map((b) => [b.id, b]))
      const fallback = thread.scope === 'collection' ? undefined : book
      for (const beat of thread.beats) {
        const cause = beat.causeId && events.get(beat.causeId)
        add(
          'event',
          JSON.stringify([thread.id, beat.id]),
          thread.title,
          thread.scope ?? 'book',
          [cause && eventText(cause, fallback), eventText(beat, fallback)]
            .filter(Boolean)
            .join(' → '),
        )
      }
    }
  } catch {
    partial = true
  }
  for (const r of research) {
    if (r.archived) continue
    add(
      'research',
      r.scope + ':' + r.id,
      r.question,
      r.scope,
      [r.summary, ...r.sources.map((s) => [s.title, s.evidence].filter(Boolean).join(' '))].join(
        '\n',
      ),
    )
  }
  // Enumerate the effective permissions every turn, even on a warm index.
  try {
    for await (const file of knowledgeEntries(loc)) {
      const { scope, rel, stat } = file
      const material: Source = {
        id: 'knowledge:' + scope + ':' + rel,
        kind: 'knowledge',
        scope,
        title: rel,
        version: JSON.stringify([file.target, stat.ctimeMs, stat.mtimeMs, stat.size]),
        read: async () => {
          const data = await readKnowledgeFile(root, book, rel, scope, { maxChars: 250000 })
          material.truncated = data.hasMore
          return data.content
        },
      }
      sources.push(material)
    }
  } catch {
    partial = true
  }
  return { sources, partial: () => partial }
}
