// Validation never writes to the book. Retain a bounded set across compact MCP
// sessions so the model need not regenerate an entire novel to submit it.
const lifetime = 30 * 60 * 1000
const capacity = 8_000_000
type Entry = { source: string; expires: number }
const entries = new Map<string, Entry>()
function key(dir: string, revision: string, candidateRevision: string) {
  return JSON.stringify([dir, revision, candidateRevision])
}
export function rememberCandidate(
  dir: string,
  revision: string,
  candidateRevision: string,
  source: string,
) {
  if (source.length > capacity) return false
  const id = key(dir, revision, candidateRevision)
  entries.delete(id)
  let size = source.length
  const now = Date.now()
  for (const [k, v] of entries) {
    if (v.expires <= now) entries.delete(k)
    else size += v.source.length
  }
  for (const [k, v] of entries) {
    if (size <= capacity && entries.size < 24) break
    size -= v.source.length
    entries.delete(k)
  }
  entries.set(id, { source, expires: now + lifetime })
  return true
}
export function candidateInput<
  T extends { revision: string; candidateRevision?: string; source?: string; edits?: unknown },
>(dir: string, input: T) {
  if (input.source !== undefined || input.edits !== undefined || !input.candidateRevision)
    return input
  const entry = entries.get(key(dir, input.revision, input.candidateRevision))
  if (!entry || entry.expires <= Date.now())
    throw Error('Ensaio indisponível. Releia a revisão salva e repita dryRun com edits ou source.')
  return { ...input, source: entry.source }
}
