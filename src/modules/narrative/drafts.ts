export type LocalDraft = {
  key: string
  proposalId?: string
  source: string
  revision: string
  time: number
}
export function draftsFor(storage: Storage, prefix: string, source: string) {
  const drafts: LocalDraft[] = []
  let damaged = false
  for (const key of Object.keys(storage)) {
    if (key !== prefix && !key.startsWith(prefix + ':')) continue
    try {
      const item = JSON.parse(storage.getItem(key) ?? 'null')
      if (typeof item?.source !== 'string') throw Error('invalid_draft')
      if (item.source !== source)
        drafts.push({
          key,
          proposalId: typeof item.proposalId === 'string' ? item.proposalId : undefined,
          source: item.source,
          revision: item.revision,
          time: Number(item.time) || 0,
        })
    } catch {
      damaged = true
    }
  }
  return { drafts: drafts.sort((a, b) => b.time - a.time), damaged }
}
export function removeIfUnchanged(storage: Storage, draft: LocalDraft) {
  const item = JSON.parse(storage.getItem(draft.key) ?? 'null')
  if (
    item &&
    item.source === draft.source &&
    item.revision === draft.revision &&
    (Number(item.time) || 0) === draft.time
  )
    storage.removeItem(draft.key)
}

// A second tab may be editing the same book. Only resume this tab's own copy.
export function resumableDraft(
  drafts: LocalDraft[],
  tabKey: string | null,
  revision: string,
  proposal?: string,
) {
  return drafts.find(
    (d) => d.key === tabKey && d.revision === revision && (d.proposalId || d.source !== proposal),
  )
}
