import { sha256 } from '@ghost/engine'
import {
  sourceKey,
  type Research,
  type ResearchSource,
  type ResearchScope,
  type ResearchEntry,
  type SourceEntry,
} from '../../src/lib/research.ts'
import type { LibraryLocation } from './library-location.ts'
import { knowledgeAccess } from './knowledge-access.ts'

// A citation has the same identity across records within a scope, even after
// reordering or author review. The persisted layout never needs its URL or DOI.
const sourceId = (source: ResearchSource) => 'ref-' + sha256(sourceKey(source))
export function researchRevisions(items: Research[], section: 'research' | 'sources') {
  const revisions = new Map<string, string>()
  for (const item of items) {
    if (section === 'research') revisions.set(item.id, item.updatedAt)
    else
      for (const source of item.sources) {
        const id = sourceId(source)
        if ((revisions.get(id) ?? '') < item.updatedAt) revisions.set(id, item.updatedAt)
      }
  }
  return revisions
}

export async function researchAccess(loc: LibraryLocation, scope: ResearchScope, volume?: string) {
  const [research, sources] = await Promise.all([
    knowledgeAccess(loc, scope, volume, 'research'),
    knowledgeAccess(loc, scope, volume, 'sources'),
  ])
  const visible = (s: ResearchSource) => sources.status(sourceId(s)).active
  // A manually entered citation mirrors the source in the question and summary.
  function mirror(r: Research) {
    return (
      r.origin === 'author' &&
      r.sources.length === 1 &&
      r.question === r.sources[0].title &&
      (r.summary === r.question || r.summary === r.sources[0].evidence)
    )
  }
  function project(r: Research): Research[] {
    if (!research.status(r.id).active) return []
    const filtered = r.sources.filter(visible)
    if (!filtered.length && mirror(r)) return []
    return [{ ...r, sources: filtered }]
  }
  function catalog(records: Research[]) {
    const refs = new Map<string, SourceEntry>()
    const revisions = researchRevisions(records, 'sources')
    const items: ResearchEntry[] = records.map((r) => {
      const access = research.status(r.id)
      const show = access.active || !loc.bookDir
      const sourceIndexes: number[] = []
      r.sources.forEach((s, index) => {
        const id = sourceId(s)
        const state = sources.status(id)
        if (show && (state.active || !loc.bookDir)) sourceIndexes.push(index)
        if (r.archived) return
        const entry = refs.get(id) ?? {
          scope,
          path: id,
          label: s.title,
          updatedAt: revisions.get(id)!,
          access: state,
          source: s,
          parents: [] as string[],
        }
        if (access.active) {
          if (!entry.parents.length || s.checkedAt) {
            entry.source = s
            entry.label = s.title
          }
          entry.parents.push(r.id)
        }
        refs.set(id, entry)
      })
      const partial = sourceIndexes.length !== r.sources.length
      const redact = !show || (partial && mirror(r))
      return {
        ...r,
        path: r.id,
        label: r.question,
        access,
        sourceIndexes,
        partial,
        summary: redact ? '' : r.summary,
        gaps: redact ? [] : r.gaps,
        chapterIds: redact ? [] : r.chapterIds,
        sources: sourceIndexes.map((i) => r.sources[i]),
      }
    })
    for (const entry of refs.values()) {
      if (!entry.parents.length && entry.access)
        entry.access = { ...entry.access, active: false, researchPaused: true }
      if (loc.bookDir && !entry.access?.active)
        entry.source = { title: entry.source.title, accessedAt: entry.source.accessedAt }
    }
    return { items, references: [...refs.values()] }
  }
  function checkRecord(r: Research) {
    research.check(r.id)
    for (const s of r.sources) sources.check(sourceId(s))
  }
  return { research, sources, catalog, project, checkRecord, visible }
}
