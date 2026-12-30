import { canonCategoryId } from '../../src/lib/canon-categories.ts'
import {auditPolicy} from './audit-policy.ts'
import {engineVersion,type categories} from '../../src/lib/evaluation/index.ts'
import {chapterRevision} from './chapter-revision.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { validateLinks } from '../../src/lib/event-links.ts'
import { sections } from '../../narrative/authoring.ts'
import { readNarrative } from './narrative.ts'
import { resolveBookLocation, readJson, type BookMetaFile } from './book-service.ts'

export interface ThreadBeatRecord {
  causeId?: string
  id: string
  bookId?: string
  chapterId: string
  kind: 'planted' | 'developed' | 'twist' | 'resolved'
  summary: string
  quote?: string
}

export interface AuditRefRecord {
  passId: string
  ranAt: string
}

export interface NarrativeThreadRecord {
  id: string
  title: string
  kind: 'plot' | 'character_arc' | 'mystery' | 'theme' | 'object'
  status: 'open' | 'developing' | 'ongoing' | 'resolved' | 'abandoned'
  description?: string
  auditPassId?: string
  auditRunAt?: string
  auditRefs?: AuditRefRecord[]
  scope?: 'book' | 'collection'
  beats: ThreadBeatRecord[]
  updatedAt: string
}

export interface CanonFactRecord {
  id: string
  statement: string
  category?: string
  status?: 'established' | 'draft' | 'superseded'
  notes?: string
  sourceBookId?: string
  sourceChapterId?: string
  sourceRef?: string
  relatedCharacterIds?: string[]
  relatedThreadIds?: string[]
  tags?: string[]
  auditPassId?: string
  auditRunAt?: string
  auditRefs?: AuditRefRecord[]
  scope?: 'book' | 'collection'
  updatedAt: string
}

export interface AuditRunRecord {
  sourceRevision?:string
  engineVersion?:number
  id: string
  passId: string
  ranAt: string
  summary?: string
  issuesReported?: number
  scope?: 'book' | 'collection'
}

export interface CoherenceIssueRecord {
  id: string
  title: string
  description: string
  suggestion?: string
  severity: 'inconsistency' | 'warning' | 'suggestion'
  category: typeof categories[number]
  status: 'open' | 'resolved' | 'intentional'
  locations: Array<{ bookId?: string; chapterId: string; quote?: string }>
  auditPassId?: string
  auditRunAt?: string
  auditRefs?: AuditRefRecord[]
  scope?: 'book' | 'collection'
  createdAt: string
  updatedAt: string
}

export interface ThreadsFile {
  threads: NarrativeThreadRecord[]
  canon: CanonFactRecord[]
  issues: CoherenceIssueRecord[]
  audits?: AuditRunRecord[]
}

const EMPTY_THREADS: ThreadsFile = { threads: [], canon: [], issues: [], audits: [] }

export async function readThreadsFile(dir: string): Promise<ThreadsFile> {
  try {
    const raw = await fs.readFile(path.join(dir, 'threads.json'), 'utf-8')
    const parsed = JSON.parse(raw) as Partial<ThreadsFile>
    for(const key of ['threads','canon','issues','audits'] as const) {
      if(parsed[key]!==undefined&&!Array.isArray(parsed[key])) throw Error('Invalid threads.json')
    }
    return {
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      canon: Array.isArray(parsed.canon) ? parsed.canon : [],
      issues: Array.isArray(parsed.issues) ? parsed.issues : [],
      audits: Array.isArray(parsed.audits) ? parsed.audits : [],
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return { threads: [], canon: [], issues: [], audits: [] }
  }
}

async function writeThreadsFile(dir: string, data: ThreadsFile): Promise<void> {
  await fs.mkdir(dir, { recursive: true })
  const target = path.join(dir, 'threads.json')
  const tmp = `${target}.${Date.now()}.tmp`
  await fs.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf-8')
  await fs.rename(tmp, target)
}

function mergeById<T extends { id: string }>(
  collectionItems: T[],
  bookItems: T[],
): Array<T & { scope: 'book' | 'collection' }> {
  const colTagged = collectionItems.map((item) => ({ ...item, scope: 'collection' as const }))
  const colIds = new Set(colTagged.map((item) => item.id))
  const bookTagged = bookItems
    .filter((item) => !colIds.has(item.id))
    .map((item) => ({ ...item, scope: 'book' as const }))
  return [...colTagged, ...bookTagged]
}

/**
 * Reads merged threads, canon facts, and coherence issues for a book.
 * If the book belongs to a collection, collection-level items are merged with scope: 'collection'.
 */
export async function readBookThreads(
  booksRoot: string,
  bookId: string,
): Promise<ThreadsFile & { hasCollection: boolean; collectionId?: string }> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  const bookData = await readThreadsFile(loc.bookDir)
  if (!loc.collectionDir) {
    return {
      threads: bookData.threads.map((t) => ({ ...t, scope: 'book' })),
      canon: bookData.canon.map((c) => ({ ...c, scope: 'book' })),
      issues: bookData.issues.map((i) => ({ ...i, scope: 'book' })),
      audits: (bookData.audits || []).map(a => ({...a,scope:'book'})),
      hasCollection: false,
    }
  }

  const colData = await readThreadsFile(loc.collectionDir)
  return {
    threads: mergeById(colData.threads, bookData.threads),
    canon: mergeById(colData.canon, bookData.canon),
    issues: mergeById(colData.issues, bookData.issues),
    audits: mergeById(colData.audits || [], bookData.audits || []),
    hasCollection: true,
    collectionId: loc.collectionId,
  }
}

async function resolveTargetDir(
  booksRoot: string,
  bookId: string,
  scope?: 'book' | 'collection',
): Promise<{ targetDir: string; resolvedScope: 'book' | 'collection'; gitRoot: string }> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  if (scope === 'collection' && loc.collectionDir) {
    return { targetDir: loc.collectionDir, resolvedScope: 'collection', gitRoot: loc.gitRoot }
  }
  return { targetDir: loc.bookDir, resolvedScope: 'book', gitRoot: loc.gitRoot }
}

export async function saveBookThreads(
  booksRoot: string,
  bookId: string,
  data: ThreadsFile,
): Promise<void> {
  const loc = await resolveBookLocation(booksRoot, bookId)
  for(const thread of data.threads) validateLinks(thread.beats)
  // The form edits threads, facts and alerts. Audit history belongs to recordAuditRun.
  const local = await readThreadsFile(loc.bookDir)
  if (!loc.collectionDir) {
    await writeThreadsFile(loc.bookDir, {
      threads: data.threads.map(({ scope: _s, ...rest }) => rest),
      canon: data.canon.map(({ scope: _s, ...rest }) => rest),
      issues: data.issues.map(({ scope: _s, ...rest }) => rest),
      audits: local.audits,
    })
    return
  }

  const colPayload: ThreadsFile = {
    threads: data.threads.filter((t) => t.scope === 'collection').map(({ scope: _s, ...r }) => r),
    canon: data.canon.filter((c) => c.scope === 'collection').map(({ scope: _s, ...r }) => r),
    issues: data.issues.filter((i) => i.scope === 'collection').map(({ scope: _s, ...r }) => r),
    audits: (await readThreadsFile(loc.collectionDir)).audits,
  }
  const bookPayload: ThreadsFile = {
    threads: data.threads.filter((t) => t.scope !== 'collection').map(({ scope: _s, ...r }) => r),
    canon: data.canon.filter((c) => c.scope !== 'collection').map(({ scope: _s, ...r }) => r),
    issues: data.issues.filter((i) => i.scope !== 'collection').map(({ scope: _s, ...r }) => r),
    audits: local.audits,
  }
  await Promise.all([
    writeThreadsFile(loc.collectionDir, colPayload),
    writeThreadsFile(loc.bookDir, bookPayload),
  ])
}

function resolveAuditMetadata(
  input: { auditPassId?: string; auditRunAt?: string; auditRefs?: AuditRefRecord[] },
  existing: { auditPassId?: string; auditRunAt?: string; auditRefs?: AuditRefRecord[] } | null | undefined,
  now: string,
): { auditPassId?: string; auditRunAt?: string; auditRefs?: AuditRefRecord[] } {
  const baseRefs: AuditRefRecord[] = Array.isArray(existing?.auditRefs)
    ? [...existing.auditRefs]
    : existing?.auditPassId
      ? [{ passId: existing.auditPassId, ranAt: existing.auditRunAt || now }]
      : []

  const incomingPass = input.auditPassId?.trim()
  let nextRefs = baseRefs
  if (Array.isArray(input.auditRefs) && input.auditRefs.length > 0) {
    nextRefs = input.auditRefs
  }
  if (incomingPass) {
    const ranAt = input.auditRunAt?.trim() || now
    nextRefs = [
      { passId: incomingPass, ranAt },
      ...nextRefs.filter((r) => r.passId !== incomingPass),
    ]
  }

  const latest = nextRefs[0]
  if (!latest) return {}
  return {
    auditPassId: latest.passId,
    auditRunAt: latest.ranAt,
    auditRefs: nextRefs,
  }
}

export async function upsertThread(
  booksRoot: string,
  bookId: string,
  input: Pick<NarrativeThreadRecord,'title'> & Partial<NarrativeThreadRecord>,
) {
  const { targetDir, resolvedScope } = await resolveTargetDir(booksRoot, bookId, input.scope)
  const data = await readThreadsFile(targetDir)
  const id = input.id?.trim() || `thread-${Date.now()}`
  const now = new Date().toISOString()
  const idx = data.threads.findIndex((t) => t.id === id)
  const existing = idx >= 0 ? data.threads[idx] : null
  const record: NarrativeThreadRecord = {
    id,
    title: input.title.trim(),
    kind: input.kind || existing?.kind || 'plot',
    status: input.status || existing?.status || 'open',
    description: input.description?.trim() ?? existing?.description ?? '',
    ...resolveAuditMetadata(input, existing, now),
    beats: input.beats===undefined ? existing?.beats??[] : input.beats.map((b, idx) => ({
      ...b,
      id: b.id || `beat-${Date.now()}-${idx}`,
      bookId: b.bookId || bookId,
    })),
    updatedAt: now,
  }
  validateLinks(record.beats)
  const action = idx === -1 ? 'inserted' : 'updated'
  if (idx === -1) data.threads.push(record)
  else data.threads[idx] = record
  await writeThreadsFile(targetDir, data)
  return { ok: true, action, scope: resolvedScope, thread: { ...record, scope: resolvedScope } }
}

export async function deleteThread(
  booksRoot: string,
  bookId: string,
  threadId: string,
  scope?: 'book' | 'collection',
) {
  const { targetDir } = await resolveTargetDir(booksRoot, bookId, scope)
  const data = await readThreadsFile(targetDir)
  data.threads = data.threads.filter((t) => t.id !== threadId)
  await writeThreadsFile(targetDir, data)
  return { ok: true, deleted: threadId }
}

export async function upsertCanonFact(
  booksRoot: string,
  bookId: string,
  input: Omit<CanonFactRecord, 'id' | 'updatedAt'> & { id?: string },
) {
  const { targetDir, resolvedScope } = await resolveTargetDir(booksRoot, bookId, input.scope)
  const data = await readThreadsFile(targetDir)
  const id = input.id?.trim() || `canon-${Date.now()}`
  const now = new Date().toISOString()
  const idx = data.canon.findIndex((c) => c.id === id)
  const existing = idx >= 0 ? data.canon[idx] : null
  const cleanList = (arr?: string[]) =>
    arr
      ?.map((s) => s.trim())
      .filter(Boolean)
  const relatedCharacterIds =
    input.relatedCharacterIds !== undefined
      ? cleanList(input.relatedCharacterIds)
      : existing?.relatedCharacterIds
  const relatedThreadIds =
    input.relatedThreadIds !== undefined
      ? cleanList(input.relatedThreadIds)
      : existing?.relatedThreadIds
  const tags = input.tags !== undefined ? cleanList(input.tags) : existing?.tags
  const sourceRef =
    input.sourceRef !== undefined ? input.sourceRef.trim() || undefined : existing?.sourceRef
  const status = input.status || existing?.status

  const record: CanonFactRecord = {
    id,
    statement: input.statement.trim(),
    category: canonCategoryId(input.category?.trim() || existing?.category || ''),
    ...(status ? { status } : {}),
    notes: input.notes !== undefined ? input.notes.trim() : existing?.notes || '',
    sourceBookId: input.sourceBookId || existing?.sourceBookId || bookId,
    sourceChapterId:
      input.sourceChapterId !== undefined ? input.sourceChapterId : existing?.sourceChapterId,
    ...(sourceRef ? { sourceRef } : {}),
    ...(relatedCharacterIds?.length ? { relatedCharacterIds } : {}),
    ...(relatedThreadIds?.length ? { relatedThreadIds } : {}),
    ...(tags?.length ? { tags } : {}),
    ...resolveAuditMetadata(input, existing, now),
    updatedAt: now,
  }
  const action = idx === -1 ? 'inserted' : 'updated'
  if (idx === -1) data.canon.push(record)
  else data.canon[idx] = record
  await writeThreadsFile(targetDir, data)
  return { ok: true, action, scope: resolvedScope, fact: { ...record, scope: resolvedScope } }
}

export async function deleteCanonFact(
  booksRoot: string,
  bookId: string,
  factId: string,
  scope?: 'book' | 'collection',
) {
  const { targetDir } = await resolveTargetDir(booksRoot, bookId, scope)
  const data = await readThreadsFile(targetDir)
  data.canon = data.canon.filter((c) => c.id !== factId)
  await writeThreadsFile(targetDir, data)
  return { ok: true, deleted: factId }
}

export async function upsertCoherenceIssue(
  booksRoot: string,
  bookId: string,
  input: Omit<CoherenceIssueRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'> & {
    id?: string
    status?: 'open' | 'resolved' | 'intentional'
  },
) {
  const { targetDir, resolvedScope } = await resolveTargetDir(booksRoot, bookId, input.scope)
  const data = await readThreadsFile(targetDir)
  // An audit can rediscover a deliberate passage under a different generated ID.
  // Reopening it is a separate, explicit status change.
  if (input.auditPassId) {
    const evidence = (locations: CoherenceIssueRecord['locations']) =>
      JSON.stringify(locations.map(loc => JSON.stringify([loc.bookId || bookId, loc.chapterId, loc.quote?.trim()])).sort())
    const quoted = input.locations?.length && input.locations.every(loc => loc.quote?.trim())
    const previous = data.issues.find(issue => {
      const sameId = issue.id === input.id?.trim()
      const sameEvidence = quoted && evidence(issue.locations) === evidence(input.locations)
      // Labels and titles can change when a work moves between editorial engines.
      if (issue.status !== 'open') return sameId || sameEvidence
      return !sameId && sameEvidence && issue.category === input.category
    })
    if (previous) return { ok: true, action: 'preserved', scope: resolvedScope, issue: previous }
  }
  const id = input.id?.trim() || `issue-${Date.now()}`
  const now = new Date().toISOString()
  const idx = data.issues.findIndex((i) => i.id === id)
  const existing = idx >= 0 ? data.issues[idx] : null
  const record: CoherenceIssueRecord = {
    id,
    title: input.title.trim(),
    description: input.description.trim(),
    ...(input.suggestion?.trim()
      ? { suggestion: input.suggestion.trim() }
      : existing?.suggestion
        ? { suggestion: existing.suggestion }
        : {}),
    severity: input.severity || 'warning',
    category: input.category || 'continuity',
    status: input.status || existing?.status || 'open',
    locations: (input.locations || []).map((loc) => ({
      bookId: loc.bookId || bookId,
      chapterId: loc.chapterId,
      quote: loc.quote,
    })),
    ...resolveAuditMetadata(input, existing, now),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  }
  const action = idx === -1 ? 'inserted' : 'updated'
  if (idx === -1) data.issues.unshift(record)
  else data.issues[idx] = record
  await writeThreadsFile(targetDir, data)
  return { ok: true, action, scope: resolvedScope, issue: { ...record, scope: resolvedScope } }
}

export async function updateCoherenceIssueStatus(
  booksRoot: string,
  bookId: string,
  issueId: string,
  status: 'open' | 'resolved' | 'intentional',
  scope?: 'book' | 'collection',
) {
  const { targetDir } = await resolveTargetDir(booksRoot, bookId, scope)
  const data = await readThreadsFile(targetDir)
  const idx = data.issues.findIndex((i) => i.id === issueId)
  if (idx === -1) throw new Error(`Alerta de coerência "${issueId}" não encontrado.`)
  data.issues[idx] = { ...data.issues[idx], status, updatedAt: new Date().toISOString() }
  await writeThreadsFile(targetDir, data)
  return { ok: true, issue: data.issues[idx] }
}

export async function recordAuditRun(
  booksRoot: string,
  bookId: string,
  input: {
    sourceRevision?:string
    passId: string
    summary?: string
    issuesReported?: number
    scope?: 'book' | 'collection'
  },
) {
  const { targetDir, resolvedScope } = await resolveTargetDir(booksRoot, bookId, input.scope)
  const data = await readThreadsFile(targetDir)
  await auditPolicy(booksRoot,bookId,input.passId,resolvedScope)
  const audits = data.audits || []
  const record: AuditRunRecord = {
    engineVersion,
    sourceRevision:input.sourceRevision,
    id: `audit-${input.passId}-${Date.now()}`,
    passId: input.passId,
    ranAt: new Date().toISOString(),
    summary: input.summary?.trim() || '',
    issuesReported: input.issuesReported,
  }
  data.audits = [record, ...audits]
  await writeThreadsFile(targetDir, data)
  return { ok: true, scope: resolvedScope, audit: { ...record, scope: resolvedScope } }
}

export { EMPTY_THREADS }

export async function editorialState(root:string,bookId:string){
  const data = await readBookThreads(root,bookId)
  const {bookDir}=await resolveBookLocation(root,bookId)
  const meta=await readJson<BookMetaFile|null>(path.join(bookDir,'book.json'),null)
  const scenes=meta?.format==='interactive'?sections((await readNarrative(bookDir)).source).map(({id,title})=>({id,title})):undefined
  return {...data,scenes,revision:chapterRevision(JSON.stringify([data,scenes]))}
}

export async function saveEditorialState(root:string,bookId:string,data:ThreadsFile & {revision?:string}){
  if(data.revision!==undefined && data.revision!==(await editorialState(root,bookId)).revision) return null
  await saveBookThreads(root,bookId,data)
  return editorialState(root,bookId)
}
