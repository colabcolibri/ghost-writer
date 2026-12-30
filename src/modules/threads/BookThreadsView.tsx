import { canonCategoryId, canonCategoryKeys } from '@/lib/canon-categories'
import {AuditHistory} from './AuditHistory'
import {AuditContext} from './useAuditLabels'
import {engineVersion} from '@/lib/evaluation'
import {confirmed,eventText} from '@/lib/event-links'
import {locationLabel,otherVolume} from '@/lib/chapter-location'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Clock,
  GitBranch,
  Layers,
  Lightbulb,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppMultiSelect,
  AppSectionHeader,
  AppSplitDetail,
  AppStatCard,
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import { useLiveSync } from '@/hooks/use-live-sync'
import { markLocalMutation } from '@/lib/live-sync'
import {
  buildFullAuditPrompt,
  buildIssueWorkPrompt,
  buildSpecificAuditPrompt,
  buildThreadWorkPrompt,
  buildWritingReviewPrompt,
  getAuditPasses,
  getAuditPassLabel,
  WRITING_REVIEW_PASSES,
  type AuditPassId,
} from '@/lib/audit-prompts'
import {
  CanonFilterBar,
  CoherenceFilterBar,
  DEFAULT_CANON_FILTERS,
  DEFAULT_ISSUE_FILTERS,
  DEFAULT_THREAD_FILTERS,
  filterCanonFacts,
  filterCoherenceIssues,
  filterThreads,
  ThreadsFilterBar,
  type CanonFilterState,
  type IssueFilterState,
  type ThreadFilterState,
} from './AnalysisFilters'
import { AuditPassCard } from './AuditPassCard'
import { CanonFactCard } from './CanonFactCard'
import { CoherenceIssueInspector } from './CoherenceIssueInspector'
import { ThreadInspector } from './ThreadInspector'
import {
  formatChapterRangeLabel,
  getCanonCategoryVisual,
  getThreadKindLabel,
  getThreadStatusLabel,
  ISSUE_SEVERITY_VISUALS,
  ISSUE_STATUS_VISUALS,
  THREAD_KIND_VISUALS,
  THREAD_STATUS_VISUALS,
} from './thread-visuals'
import { threadsRepository } from '@/lib/threads-repository'
import { createId } from '@ghost/ui/base'
import type {
  BookChapter,
  BookBundle,
  BookThreadsData,
  CanonFact,
  CanonFactStatus,
  CoherenceIssue,
  CoherenceIssueStatus,
  NarrativeThread,
  NarrativeThreadKind,
  NarrativeThreadStatus,
  ThreadBeat,
  ThreadBeatKind,
} from '@/types/book'

interface BookThreadsViewProps {
  initialIssues?:boolean
  initialIssueId?:string|null
  bundle: BookBundle
  onOpenChapter: (chapterId: string) => void
  onOpenInAgentChat?: (prompt: string, displayLabel?: string) => void
}

export function BookThreadsView({
  initialIssues,initialIssueId=null,
  bundle,
  onOpenChapter,
  onOpenInAgentChat,
}: BookThreadsViewProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const { meta, characters } = bundle
  const bookKind = resolveBookKind(meta)
  const kindLabels = getBookKindLabels(bookKind, t)

  const [activeTab, setActiveTab] = useState<'threads' | 'coherence' | 'canon'>(initialIssues?'coherence':'threads')
  const [data, setData] = useState<BookThreadsData>({ threads: [], canon: [], issues: [] })
  const [syncError,setSyncError] = useState('')
  const [loading, setLoading] = useState(true)
  const [auditDialogOpen, setAuditDialogOpen] = useState(false)
  const [copiedPassId, setCopiedPassId] = useState<AuditPassId | 'full' | 'writing_full' | null>(null)
  const [copiedWorkId, setCopiedWorkId] = useState<string | null>(null)
  const [threadFilters, setThreadFilters] = useState<ThreadFilterState>(DEFAULT_THREAD_FILTERS)
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null)
  const [issueFilters, setIssueFilters] = useState<IssueFilterState>(DEFAULT_ISSUE_FILTERS)
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(initialIssueId)
  const [canonFilters, setCanonFilters] = useState<CanonFilterState>(DEFAULT_CANON_FILTERS)
  const [selectedCanonId, setSelectedCanonId] = useState<string | null>(null)

  // Thread editor dialog
  const [threadDialogOpen, setThreadDialogOpen] = useState(false)
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null)
  const [threadTitle, setThreadTitle] = useState('')
  const [threadKind, setThreadKind] = useState<NarrativeThreadKind>('plot')
  const [threadStatus, setThreadStatus] = useState<NarrativeThreadStatus>('open')
  const [threadScope, setThreadScope] = useState<'book' | 'collection'>('book')
  const [threadDesc, setThreadDesc] = useState('')
  const [threadBeats, setThreadBeats] = useState<ThreadBeat[]>([])

  // Canon dialog
  const [canonDialogOpen, setCanonDialogOpen] = useState(false)
  const [editingCanon, setEditingCanon] = useState<CanonFact | null>(null)
  const [newCanonText, setNewCanonText] = useState('')
  const [newCanonCategory, setNewCanonCategory] = useState('')
  const [newCanonStatus, setNewCanonStatus] = useState<CanonFactStatus>('established')
  const [originBook,setOriginBook]=useState<string>()
  const [newCanonSourceChapterId, setNewCanonSourceChapterId] = useState('')
  const [newCanonSourceRef, setNewCanonSourceRef] = useState('')
  const [newCanonRelatedChars, setNewCanonRelatedChars] = useState<string[]>([])
  const [newCanonRelatedThreads, setNewCanonRelatedThreads] = useState<string[]>([])
  const [newCanonTags, setNewCanonTags] = useState('')
  const [newCanonNotes, setNewCanonNotes] = useState('')
  const [newCanonScope, setNewCanonScope] = useState<'book' | 'collection'>('book')
  const [confirmDeleteThreadId, setConfirmDeleteThreadId] = useState<string | null>(null)
  const [confirmDeleteCanonId, setConfirmDeleteCanonId] = useState<string | null>(null)

  const refresh = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const res = await threadsRepository.getThreads(meta.id)
        setData(res)
        setSyncError('')
      } catch {
        setSyncError(t('desk.unavailable'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [meta.id,t],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  useLiveSync(['threads', 'chapters', 'characters', 'tags'], () => {
    void refresh(true)
  })

  async function persist(next: BookThreadsData) {
    if(!next.revision){setSyncError(t('desk.unavailable'));return false}
    markLocalMutation()
    try {
      setData(await threadsRepository.saveThreads(meta.id,next))
      setSyncError('')
      markLocalMutation()
      return true
    } catch(error) {
      setSyncError(t(error instanceof Error && error.message==='revision_conflict'?'desk.conflict':'desk.unavailable'))
      return false
    }
  }

  const orderedChapters = useMemo<BookChapter[]>(
    () => data.scenes?.map((scene,order)=>({...scene,order,status:'rascunho' as const,file:'narrative.ghost',partId:''}))??[...meta.chapters].sort((a, b) => a.order - b.order),
    [meta.chapters,data.scenes],
  )
  const chapterById = useMemo(
    () => new Map(orderedChapters.map((c) => [c.id, c])),
    [orderedChapters],
  )
  const chapterOrderById = useMemo(() => {
    const map = new Map<string, number>()
    if(data.scenes)return map
    let seq = 0
    for (const ch of orderedChapters) {
      if (!ch.kind || ch.kind === 'chapter') {
        seq += 1
        map.set(ch.id, seq)
      }
    }
    return map
  }, [orderedChapters,data.scenes])
  const characterById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  )
  const threadById = useMemo(
    () => new Map(data.threads.map((tr) => [tr.id, tr])),
    [data.threads],
  )

  const openIssues = data.issues.filter((i) => i.status === 'open')
  const openIssuesCount = openIssues.length
  const openInconsistenciesCount = openIssues.filter((i) => i.severity === 'inconsistency').length
  const openWarningsAndSuggestionsCount = openIssuesCount - openInconsistenciesCount
  const activeThreadsCount = data.threads.filter(
    (tr) => tr.status === 'open' || tr.status === 'developing' || tr.status === 'ongoing',
  ).length
  const resolvedThreadsCount = data.threads.filter((tr) => tr.status === 'resolved').length
  const establishedCanonCount = data.canon.filter(confirmed).length

  function openNewThreadDialog() {
    setEditingThreadId(null)
    setThreadTitle('')
    setThreadKind('plot')
    setThreadStatus('open')
    setThreadScope('book')
    setThreadDesc('')
    setThreadBeats([])
    setThreadDialogOpen(true)
  }

  function openEditThreadDialog(thread: NarrativeThread) {
    setEditingThreadId(thread.id)
    setThreadTitle(thread.title)
    setThreadKind(thread.kind)
    setThreadStatus(thread.status)
    setThreadScope(thread.scope === 'collection' ? 'collection' : 'book')
    setThreadDesc(thread.description || '')
    setThreadBeats(thread.beats || [])
    setThreadDialogOpen(true)
  }

  async function handleSaveThread(event: React.FormEvent) {
    event.preventDefault()
    if (!threadTitle.trim()) return
    const now = new Date().toISOString()
    const record: NarrativeThread = {
      ...data.threads.find(item=>item.id===editingThreadId),
      id: editingThreadId || createId('thread'),
      title: threadTitle.trim(),
      kind: threadKind,
      status: threadStatus,
      scope: data.hasCollection ? threadScope : 'book',
      description: threadDesc.trim(),
      beats: threadBeats.filter((b) => b.chapterId && b.summary.trim()).map(b=>({...b,bookId:b.bookId||meta.id})),
      updatedAt: now,
    }
    const nextThreads = editingThreadId
      ? data.threads.map((tr) => (tr.id === editingThreadId ? record : tr))
      : [record, ...data.threads]
    if (!await persist({ ...data, threads: nextThreads })) return
    setThreadDialogOpen(false)
  }

  async function handleDeleteThread(id: string) {
    await persist({ ...data, threads: data.threads.filter((tr) => tr.id !== id) })
  }

  function openNewCanonDialog() {
    setEditingCanon(null)
    setNewCanonText('')
    setNewCanonCategory('')
    setNewCanonStatus('established')
    setOriginBook(undefined)
    setNewCanonSourceChapterId('')
    setNewCanonSourceRef('')
    setNewCanonRelatedChars([])
    setNewCanonRelatedThreads([])
    setNewCanonTags('')
    setNewCanonNotes('')
    setNewCanonScope('book')
    setCanonDialogOpen(true)
  }

  function openEditCanonDialog(fact: CanonFact) {
    setEditingCanon(fact)
    setNewCanonText(fact.statement)
    setNewCanonCategory(canonCategoryId(fact.category || ''))
    setNewCanonStatus(fact.status || 'established')
    setOriginBook(fact.sourceBookId)
    setNewCanonSourceChapterId(fact.sourceChapterId || '')
    setNewCanonSourceRef(fact.sourceRef || '')
    setNewCanonRelatedChars(fact.relatedCharacterIds || [])
    setNewCanonRelatedThreads(fact.relatedThreadIds || [])
    setNewCanonTags((fact.tags || []).join(', '))
    setNewCanonNotes(fact.notes || '')
    setNewCanonScope(fact.scope === 'collection' ? 'collection' : 'book')
    setCanonDialogOpen(true)
  }

  async function handleAddCanon(event: React.FormEvent) {
    event.preventDefault()
    if (!newCanonText.trim()) return
    const parsedTags = newCanonTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const fact: CanonFact = {
      id: editingCanon?.id || createId('canon'),
      statement: newCanonText.trim(),
      category: newCanonCategory || undefined,
      status: newCanonStatus,
      sourceBookId:newCanonSourceChapterId?originBook||meta.id:undefined,
      sourceChapterId: newCanonSourceChapterId || undefined,
      sourceRef: newCanonSourceRef.trim() || undefined,
      relatedCharacterIds: newCanonRelatedChars.length ? newCanonRelatedChars : undefined,
      relatedThreadIds: newCanonRelatedThreads.length ? newCanonRelatedThreads : undefined,
      tags: parsedTags.length ? parsedTags : undefined,
      notes: newCanonNotes.trim() || undefined,
      scope: data.hasCollection ? newCanonScope : 'book',
      ...(editingCanon?.auditPassId ? { auditPassId: editingCanon.auditPassId } : {}),
      ...(editingCanon?.auditRunAt ? { auditRunAt: editingCanon.auditRunAt } : {}),
      ...(editingCanon?.auditRefs ? { auditRefs: editingCanon.auditRefs } : {}),
      updatedAt: new Date().toISOString(),
    }
    const nextCanon = editingCanon
      ? data.canon.map((c) => (c.id === fact.id ? fact : c))
      : [fact, ...data.canon]
    if(!await persist({ ...data, canon: nextCanon }))return
    setEditingCanon(null)
    setNewCanonText('')
    setCanonDialogOpen(false)
  }

  const categoryLabels = useMemo(
    () => new Map(Object.entries(canonCategoryKeys).map(([id, key]) => [id, t(key)])),
    [t],
  )

  const latestAuditByPass = useMemo(() => {
    const map = new Map<string, { ranAt: string; summary?: string }>()
    for (const a of data.audits || []) {
      if(a.engineVersion!==engineVersion)continue
      const prev = map.get(a.passId)
      if (!prev || a.ranAt > prev.ranAt) {
        map.set(a.passId, { ranAt: a.ranAt, summary: a.summary })
      }
    }
    return map
  }, [data.audits])

  const latestAudit = useMemo(() => {
    const sorted = [...(data.audits || [])].filter(a=>a.engineVersion===engineVersion).sort((a, b) => b.ranAt.localeCompare(a.ranAt))
    return sorted[0] || null
  }, [data.audits])

  function formatAuditDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso))
    } catch {
      return iso
    }
  }

  async function handleDeleteCanon(id: string) {
    await persist({ ...data, canon: data.canon.filter((c) => c.id !== id) })
  }

  async function handleIssueStatus(issue: CoherenceIssue, status: CoherenceIssueStatus) {
    const nextIssues = data.issues.map((i) =>
      i.id === issue.id ? { ...i, status, updatedAt: new Date().toISOString() } : i,
    )
    await persist({ ...data, issues: nextIssues })
  }

  async function handleCopyFullAudit() {
    const prompt = buildFullAuditPrompt(
      { bookId: meta.id, title: meta.title, collectionId: data.collectionId, bookKind,editorialProfiles:meta.editorialProfiles },
      locale,
    )
    await navigator.clipboard.writeText(prompt)
    setCopiedPassId('full')
    window.setTimeout(() => setCopiedPassId((prev) => (prev === 'full' ? null : prev)), 2000)
  }

  async function handleCopySpecificPass(passId: AuditPassId) {
    const prompt = buildSpecificAuditPrompt(
      passId,
      { bookId: meta.id, title: meta.title, collectionId: data.collectionId, bookKind,editorialProfiles:meta.editorialProfiles },
      locale,
    )
    await navigator.clipboard.writeText(prompt)
    setCopiedPassId(passId)
    window.setTimeout(() => setCopiedPassId((prev) => (prev === passId ? null : prev)), 2000)
  }

  async function handleCopyIssueWorkPrompt(issue: CoherenceIssue) {
    const prompt = buildIssueWorkPrompt(issue, { bookId: meta.id, title: meta.title }, locale)
    if (onOpenInAgentChat) {
      onOpenInAgentChat(prompt, `${t('threads.workWithAi')}: ${issue.title}`)
      return
    }
    await navigator.clipboard.writeText(prompt)
    setCopiedWorkId(issue.id)
    window.setTimeout(() => setCopiedWorkId((prev) => (prev === issue.id ? null : prev)), 2000)
  }

  async function handleCopyThreadWorkPrompt(thread: NarrativeThread) {
    const prompt = buildThreadWorkPrompt(thread, { bookId: meta.id, title: meta.title }, locale)
    if (onOpenInAgentChat) {
      onOpenInAgentChat(prompt, `${t('threads.workWithAi')}: ${thread.title}`)
      return
    }
    await navigator.clipboard.writeText(prompt)
    setCopiedWorkId(thread.id)
    window.setTimeout(() => setCopiedWorkId((prev) => (prev === thread.id ? null : prev)), 2000)
  }

  const availableAuditPasses = useMemo(
    () => getAuditPasses(bookKind).filter((p) => !p.collectionOnly || data.hasCollection),
    [bookKind, data.hasCollection],
  )

  const filteredThreads = useMemo(
    () => filterThreads(data.threads, threadFilters),
    [data.threads, threadFilters],
  )

  const filteredIssues = useMemo(
    () => filterCoherenceIssues(data.issues, issueFilters),
    [data.issues, issueFilters],
  )

  const filteredCanon = useMemo(
    () => filterCanonFacts(data.canon, canonFilters, categoryLabels),
    [data.canon, canonFilters, categoryLabels],
  )

  return (
    <AuditContext.Provider value={{kind:bookKind,issues:data.issues}}><ScrollArea className="book-space h-full">
      <div className="studio-page mx-auto max-w-6xl space-y-6 p-6 md:p-8">
        {syncError && <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border p-3 text-sm">{syncError}<Button variant="outline" onClick={()=>void refresh()}>{t('library.retry')}</Button></div>}
        <AppSectionHeader
          title={t('threads.title')}
          subtitle={kindLabels.threadsSubtitle}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setAuditDialogOpen(true)}>
                <Sparkles className="size-3.5" />
                {t('threads.copyAuditPrompt')}
              </Button>
              <Button size="sm" onClick={openNewThreadDialog}>
                <Plus className="size-4" />
                {t('threads.newThread')}
              </Button>
            </div>
          }
        />

        {/* Executive Health & Triage Strip */}
        {!loading && (
          <div className="thread-metrics grid grid-cols-2 gap-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveTab('threads')}
              className="cursor-pointer text-left transition-transform hover:-translate-y-0.5"
            >
              <AppStatCard
                label={kindLabels.threadsTab}
                value={data.threads.length}
                hint={
                  isEn
                    ? `${activeThreadsCount} active · ${resolvedThreadsCount} resolved`
                    : `${activeThreadsCount} ativos · ${resolvedThreadsCount} resolvidos`
                }
                icon={<GitBranch className="size-4" />}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setIssueFilters({
                  ...DEFAULT_ISSUE_FILTERS,
                  statuses: ['open'],
                  severity: 'inconsistency',
                })
                setActiveTab('coherence')
              }}
              className="cursor-pointer text-left transition-transform hover:-translate-y-0.5"
            >
              <AppStatCard
                label={isEn ? 'Open Inconsistencies' : 'Inconsistências'}
                value={openInconsistenciesCount}
                hint={
                  openInconsistenciesCount === 0
                    ? isEn
                      ? 'No critical conflicts'
                      : 'Sem conflitos críticos'
                    : isEn
                      ? 'Click to filter critical'
                      : 'Clique para filtrar críticas'
                }
                icon={<AlertTriangle className="size-4 text-rose-500" />}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                setIssueFilters({ ...DEFAULT_ISSUE_FILTERS, statuses: ['open'] })
                setActiveTab('coherence')
              }}
              className="cursor-pointer text-left transition-transform hover:-translate-y-0.5"
            >
              <AppStatCard
                label={isEn ? 'Warnings & Suggestions' : 'Avisos & Sugestões'}
                value={openWarningsAndSuggestionsCount}
                hint={
                  isEn
                    ? `${openIssuesCount} total open alerts`
                    : `${openIssuesCount} alertas em aberto`
                }
                icon={<Lightbulb className="size-4 text-amber-500" />}
              />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('canon')}
              className="cursor-pointer text-left transition-transform hover:-translate-y-0.5"
            >
              <AppStatCard
                label={kindLabels.canonTitle}
                value={establishedCanonCount}
                hint={
                  isEn
                    ? `${data.canon.length} total recorded`
                    : `${data.canon.length} registrados no total`
                }
                icon={<BookMarked className="size-4" />}
              />
            </button>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <TabsList className="h-auto min-h-9 flex-wrap p-0.5">
            <TabsTrigger value="threads" className="h-8 gap-1.5 px-3 text-xs">
              <GitBranch className="size-3.5" />
              <span>{kindLabels.threadsTab}</span>
            </TabsTrigger>
            <TabsTrigger value="coherence" className="h-8 gap-1.5 px-3 text-xs">
              <ShieldAlert className="size-3.5" />
              <span>{t('threads.issuesTitle')}</span>
            </TabsTrigger>
            <TabsTrigger value="canon" className="h-8 gap-1.5 px-3 text-xs">
              <BookMarked className="size-3.5" />
              <span>{kindLabels.canonTitle}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {loading ? (
          <p className="text-muted-foreground py-12 text-center text-sm">{t('common.loading')}</p>
        ) : activeTab === 'threads' ? (
          data.threads.length === 0 ? (
            <Card className="editorial-sheet">
              <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <GitBranch className="text-muted-foreground size-7" />
                <p className="text-muted-foreground max-w-md text-sm">{t('threads.emptyThreads')}</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <ThreadsFilterBar
                value={threadFilters}
                onChange={setThreadFilters}
                chapters={orderedChapters}
                hasCollection={Boolean(data.hasCollection)}
                shownCount={filteredThreads.length}
                totalCount={data.threads.length}
              />

              {filteredThreads.length === 0 ? (
                <Card className="editorial-sheet">
                  <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                    <p className="text-muted-foreground text-sm">{t('threads.filterEmptyTitle')}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setThreadFilters(DEFAULT_THREAD_FILTERS)}
                    >
                      {t('threads.filterClear')}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <AppSplitDetail
                  listWidthClass="lg:grid-cols-[400px_1fr]"
                  list={
                    <>
                      {filteredThreads.map((thread) => {
                        const active = selectedThreadId
                          ? filteredThreads.some((tr) => tr.id === selectedThreadId)
                            ? selectedThreadId === thread.id
                            : filteredThreads[0]?.id === thread.id
                          : filteredThreads[0]?.id === thread.id
                        const statusVisual = THREAD_STATUS_VISUALS[thread.status]
                        const kindVisual = THREAD_KIND_VISUALS[thread.kind]
                        const spanLabel = data.scenes ? thread.beats.filter(b=>!otherVolume(meta.id,b)).map(b=>chapterById.get(b.chapterId)?.title??b.chapterId).join(' · ') : formatChapterRangeLabel(
                          thread.beats.filter(beat=>!otherVolume(meta.id,beat)),
                          chapterById,
                          chapterOrderById,
                          isEn,
                        )

                        return (
                          <button
                            key={thread.id}
                            type="button"
                            onClick={() => setSelectedThreadId(thread.id)}
                            className={`flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-lg p-3.5 text-left transition-colors ${
                              active ? 'bg-primary/10' : 'hover:bg-muted/40'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex items-start gap-2">
                                <span
                                  className={`mt-2 size-2 shrink-0 rounded-full ${statusVisual.dotClass}`}
                                />
                                <span className="line-clamp-2 font-serif text-base font-semibold leading-snug">
                                  {thread.title}
                                </span>
                              </div>
                              {thread.description && (
                                <p className="text-muted-foreground line-clamp-2 pl-4 text-xs leading-relaxed">
                                  {thread.description}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5 pl-4">
                                <Badge
                                  variant="outline"
                                  className={`px-2 py-0 text-xs font-medium ${statusVisual.badgeClass}`}
                                >
                                  {getThreadStatusLabel(thread.status, t)}
                                </Badge>
                                <Badge
                                  variant="outline"
                                  className={`px-2 py-0 text-xs font-medium ${kindVisual.badgeClass}`}
                                >
                                  {getThreadKindLabel(thread.kind, bookKind, t, locale)}
                                </Badge>
                                {thread.scope === 'collection' && (
                                  <Badge variant="outline" className="gap-1 px-2 py-0 text-xs">
                                    <Layers className="size-3" />
                                    {t('inspector.collectionBadge')}
                                  </Badge>
                                )}
                              </div>
                              {(spanLabel || thread.beats.length > 0) && (
                                <div className="text-muted-foreground flex items-center justify-between gap-2 pl-4 pt-0.5 text-xs tabular-nums">
                                  <span className="truncate font-medium">
                                    {spanLabel || ''}
                                  </span>
                                  {thread.beats.length > 0 && (
                                    <span className="shrink-0">
                                      {thread.beats.length}{' '}
                                      {bookKind === 'nonfiction'
                                        ? isEn
                                          ? 'steps'
                                          : 'etapas'
                                        : isEn
                                          ? 'beats'
                                          : 'marcos'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </>
                  }
                  detail={(() => {
                    const selectedThread =
                      (selectedThreadId
                        ? filteredThreads.find((tr) => tr.id === selectedThreadId)
                        : undefined) || filteredThreads[0]
                    if (!selectedThread) return null
                    return (
                      <ThreadInspector
                      bookId={meta.id}
                        thread={selectedThread}
                        bookKind={bookKind}
                        chapterById={chapterById}
                        chapterOrderById={chapterOrderById}
                        copied={copiedWorkId === selectedThread.id}
                        onOpenChapter={onOpenChapter}
                        onWorkWithAi={(item) => void handleCopyThreadWorkPrompt(item)}
                        onEdit={openEditThreadDialog}
                        onDelete={(id) => setConfirmDeleteThreadId(id)}
                      />
                    )
                  })()}
                />
              )}
            </div>
          )
        ) : activeTab === 'coherence' ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-3">
              {data.issues.length > 0 && (
                <div className="w-full">
                  <CoherenceFilterBar
                    value={issueFilters}
                    onChange={setIssueFilters}
                    hasCollection={Boolean(data.hasCollection)}
                    shownCount={filteredIssues.length}
                    totalCount={data.issues.length}
                  />
                </div>
              )}

              {latestAudit && (
                <div className="bg-surface/50 flex flex-col gap-2 rounded-xl border px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setAuditDialogOpen(true)}
                      className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-xs transition-colors"
                    >
                      <Clock className="size-3.5 shrink-0" />
                      <span>
                        {t('threads.lastAuditLabel')}{' '}
                        <strong className="text-foreground font-medium">
                          {getAuditPassLabel(latestAudit.passId, locale, bookKind)}
                        </strong>{' '}
                        · {formatAuditDate(latestAudit.ranAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuditDialogOpen(true)}
                      className="text-primary hover:underline cursor-pointer text-xs font-medium"
                    >
                      {isEn ? 'View all audit runs' : 'Ver histórico de auditorias'}
                    </button>
                  </div>
                  {latestAudit.summary && (
                    <div className="bg-card/80 border-border/70 rounded-lg border px-3 py-2 text-xs leading-relaxed">
                      <span className="text-primary mr-1.5 font-semibold">
                        {isEn ? 'AI analysis:' : 'Análise e sugestões da IA:'}
                      </span>
                      <span className="text-foreground/90 whitespace-pre-wrap">
                        {latestAudit.summary}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {data.issues.length === 0 ? (
              <Card className="editorial-sheet">
                <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                  <Sparkles className="text-muted-foreground size-6" />
                  <p className="text-muted-foreground max-w-sm text-sm">
                    {t('threads.emptyIssues')}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setAuditDialogOpen(true)}>
                    <Sparkles className="size-3.5" />
                    {t('threads.copyAuditPrompt')}
                  </Button>
                </CardContent>
              </Card>
            ) : filteredIssues.length === 0 ? (
              <Card className="editorial-sheet">
                <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                  <p className="text-muted-foreground text-sm">{t('threads.filterEmptyTitle')}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIssueFilters(DEFAULT_ISSUE_FILTERS)}
                  >
                    {t('threads.filterClear')}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <AppSplitDetail
                listWidthClass="lg:grid-cols-[400px_1fr]"
                list={
                  <>
                    {filteredIssues.map((issue) => {
                      const active = (selectedIssueId
                        ? filteredIssues.some((i) => i.id === selectedIssueId)
                          ? selectedIssueId === issue.id
                          : filteredIssues[0]?.id === issue.id
                        : filteredIssues[0]?.id === issue.id)
                      const sevVisual = ISSUE_SEVERITY_VISUALS[issue.severity]
                      const dotColor =
                        issue.severity === 'inconsistency'
                          ? 'bg-rose-500'
                          : issue.severity === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-sky-500'
                      const locs = issue.locations ?? []
                      const previewText = issue.suggestion || issue.description

                      return (
                        <div
                          key={issue.id}
                          onClick={() => setSelectedIssueId(issue.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setSelectedIssueId(issue.id)
                            }
                          }}
                          className={`group flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-lg p-3.5 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-muted/40'
                          } ${issue.status !== 'open' ? 'opacity-65' : ''}`}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start gap-2">
                              {issue.status === 'resolved' ? (
                                <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <span className={`mt-2 size-2 shrink-0 rounded-full ${dotColor}`} />
                              )}
                              <span
                                className={`line-clamp-2 font-serif text-base font-semibold leading-snug ${
                                  issue.status === 'resolved' ? 'text-muted-foreground line-through' : ''
                                }`}
                              >
                                {issue.title}
                              </span>
                            </div>
                            {previewText && (
                              <p className="text-muted-foreground line-clamp-2 pl-4 text-xs leading-relaxed">
                                {issue.suggestion ? (
                                  <span className="text-primary font-medium">
                                    {isEn ? 'Suggestion: ' : 'Sugestão: '}
                                  </span>
                                ) : null}
                                {previewText}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 pl-4">
                              {issue.status !== 'open' && (
                                <Badge
                                  variant="outline"
                                  className={`px-2 py-0 text-xs font-medium ${ISSUE_STATUS_VISUALS[issue.status]}`}
                                >
                                  {issue.status === 'resolved'
                                    ? t('threads.issueResolved')
                                    : t('threads.issueIntentional')}
                                </Badge>
                              )}
                              <Badge
                                variant="outline"
                                className={`px-2 py-0 text-xs ${sevVisual.badgeClass}`}
                              >
                                {issue.severity === 'inconsistency'
                                  ? t('threads.severityInconsistency')
                                  : issue.severity === 'warning'
                                    ? t('threads.severityWarning')
                                    : t('threads.severitySuggestion')}
                              </Badge>
                              {locs.slice(0, 3).map((loc, idx) => {
                                const chNum = otherVolume(meta.id,loc)?undefined:chapterOrderById.get(loc.chapterId)
                                const ch = otherVolume(meta.id,loc)?undefined:chapterById.get(loc.chapterId)
                                return (
                                  <span
                                    key={`${issue.id}-loc-${idx}`}
                                    className="bg-muted text-muted-foreground rounded px-1.5 py-0 font-mono text-xs"
                                  >
                                    {chNum ? `C${chNum}` : ch?.title.slice(0, 8) || locationLabel(meta.id,loc)}
                                  </span>
                                )
                              })}
                              {locs.length > 3 && (
                                <span className="text-muted-foreground text-xs">
                                  +{locs.length - 3}
                                </span>
                              )}
                            </div>
                          </div>

                          {issue.status === 'open' && (
                            <button
                              type="button"
                              title={t('threads.markResolved')}
                              onClick={(e) => {
                                e.stopPropagation()
                                void handleIssueStatus(issue, 'resolved')
                              }}
                              className="text-muted-foreground hover:bg-emerald-500/15 hover:text-emerald-600 mt-0.5 shrink-0 cursor-pointer rounded p-1 opacity-70 transition-all group-hover:opacity-100"
                            >
                              <CheckCircle2 className="size-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </>
                }
                detail={(() => {
                  const selectedIssue =
                    (selectedIssueId
                      ? filteredIssues.find((i) => i.id === selectedIssueId)
                      : undefined) || filteredIssues[0]
                  if (!selectedIssue) return null
                  return (
                    <CoherenceIssueInspector
                      bookId={meta.id}
                      issue={selectedIssue}
                      chapterById={chapterById}
                      copied={copiedWorkId === selectedIssue.id}
                      onOpenChapter={onOpenChapter}
                      onWorkWithAi={(item) => void handleCopyIssueWorkPrompt(item)}
                      onChangeStatus={(item, status) => void handleIssueStatus(item, status)}
                    />
                  )
                })()}
              />
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {data.canon.length > 0 ? (
                <div className="flex-1">
                  <CanonFilterBar
                    value={canonFilters}
                    onChange={setCanonFilters}
                    hasCollection={Boolean(data.hasCollection)}
                    shownCount={filteredCanon.length}
                    totalCount={data.canon.length}
                  />
                </div>
              ) : (
                <div />
              )}

              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={openNewCanonDialog}
              >
                <Plus className="size-3.5" />
                {kindLabels.addCanon}
              </Button>
            </div>

            {data.canon.length === 0 ? (
              <Card className="editorial-sheet">
                <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                  <BookMarked className="text-muted-foreground size-6" />
                  <p className="text-muted-foreground max-w-md text-sm">
                    {kindLabels.emptyCanon}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={openNewCanonDialog}
                  >
                    <Plus className="size-3.5" />
                    {kindLabels.addCanon}
                  </Button>
                </CardContent>
              </Card>
            ) : filteredCanon.length === 0 ? (
              <Card className="editorial-sheet">
                <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
                  <p className="text-muted-foreground text-xs">{t('threads.filterEmptyTitle')}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setCanonFilters(DEFAULT_CANON_FILTERS)}
                  >
                    {t('threads.filterClear')}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <AppSplitDetail
                listWidthClass="lg:grid-cols-[400px_1fr]"
                list={
                  <>
                    {filteredCanon.map((fact) => {
                      const active = selectedCanonId
                        ? filteredCanon.some((c) => c.id === selectedCanonId)
                          ? selectedCanonId === fact.id
                          : filteredCanon[0]?.id === fact.id
                        : filteredCanon[0]?.id === fact.id
                      const catLabel = fact.category
                        ? categoryLabels.get(canonCategoryId(fact.category)) || fact.category
                        : null
                      const visual = getCanonCategoryVisual(fact.category)
                      const isSuperseded = fact.status === 'superseded'
                      const isDraft = fact.status === 'draft'
                      const dotClass = isSuperseded
                        ? 'bg-muted-foreground/50'
                        : isDraft
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      const chNum = (!fact.sourceBookId||fact.sourceBookId===meta.id)&&fact.sourceChapterId
                        ? chapterOrderById.get(fact.sourceChapterId)
                        : undefined
                      const ch = (!fact.sourceBookId||fact.sourceBookId===meta.id)&&fact.sourceChapterId
                        ? chapterById.get(fact.sourceChapterId)
                        : undefined

                      return (
                        <button
                          key={fact.id}
                          type="button"
                          onClick={() => setSelectedCanonId(fact.id)}
                          className={`flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-lg p-3.5 text-left transition-colors ${
                            active ? 'bg-primary/10' : 'hover:bg-muted/40'
                          } ${isSuperseded ? 'opacity-65' : ''}`}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-start gap-2">
                              <span className={`mt-2 size-2 shrink-0 rounded-full ${dotClass}`} />
                              <span
                                className={`line-clamp-2 font-serif text-base font-semibold leading-snug ${
                                  isSuperseded ? 'text-muted-foreground line-through' : ''
                                }`}
                              >
                                {fact.statement}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 pl-4 text-xs">
                              {catLabel && (
                                <Badge
                                  variant="outline"
                                  className={`px-2 py-0 text-xs font-medium ${visual.badgeClass}`}
                                >
                                  {catLabel}
                                </Badge>
                              )}
                              {isDraft && (
                                <Badge
                                  variant="outline"
                                  className="border-amber-500/40 bg-amber-500/12 px-2 py-0 text-xs text-amber-800 dark:text-amber-300"
                                >
                                  {t('threads.canonStatusDraft')}
                                </Badge>
                              )}
                              {isSuperseded && (
                                <Badge
                                  variant="outline"
                                  className="border-muted-foreground/30 bg-muted px-2 py-0 text-xs text-muted-foreground"
                                >
                                  {t('threads.canonStatusSuperseded')}
                                </Badge>
                              )}
                              {fact.scope === 'collection' && (
                                <Badge variant="outline" className="gap-1 px-2 py-0 text-xs">
                                  <Layers className="size-3" />
                                  {t('inspector.collectionBadge')}
                                </Badge>
                              )}
                              {(chNum || ch) && (
                                <span className="text-muted-foreground font-medium tabular-nums">
                                  {chNum ? (isEn ? `Ch. ${chNum}` : `Cap. ${chNum}`) : ch?.title}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </>
                }
                detail={(() => {
                  const selectedFact =
                    (selectedCanonId
                      ? filteredCanon.find((c) => c.id === selectedCanonId)
                      : undefined) || filteredCanon[0]
                  if (!selectedFact) return null
                  const sourceChapter = (!selectedFact.sourceBookId||selectedFact.sourceBookId===meta.id)&&selectedFact.sourceChapterId
                    ? chapterById.get(selectedFact.sourceChapterId)
                    : undefined
                  const catLabel = selectedFact.category
                    ? categoryLabels.get(canonCategoryId(selectedFact.category)) || selectedFact.category
                    : null
                  return (
                    <CanonFactCard
                      bookId={meta.id}
                      fact={selectedFact}
                      categoryLabel={catLabel}
                      sourceChapter={sourceChapter}
                      characterById={characterById}
                      threadById={threadById}
                      onOpenChapter={onOpenChapter}
                      onEdit={openEditCanonDialog}
                      onDelete={(id) => setConfirmDeleteCanonId(id)}
                    />
                  )
                })()}
              />
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Thread Dialog */}
      <AppDialog
        open={threadDialogOpen}
        onOpenChange={setThreadDialogOpen}
        title={editingThreadId ? t('threads.editThread') : t('threads.newThread')}
        description={t('threads.newThreadDesc')}
        maxWidthClass="sm:max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setThreadDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="thread-form" disabled={!threadTitle.trim()}>
              {t('common.saveChanges')}
            </Button>
          </>
        }
      >
        <form id="thread-form" onSubmit={handleSaveThread} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="thread-title">{t('threads.threadTitleLabel')}</Label>
            <Input
              id="thread-title"
              placeholder={t('threads.threadTitlePh')}
              value={threadTitle}
              onChange={(e) => setThreadTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('threads.threadKindLabel')}</Label>
              <Select
                value={threadKind}
                onValueChange={(v) => setThreadKind(v as NarrativeThreadKind)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plot">{t('threads.kindPlot')}</SelectItem>
                  <SelectItem value="character_arc">{t('threads.kindCharacterArc')}</SelectItem>
                  <SelectItem value="mystery">{t('threads.kindMystery')}</SelectItem>
                  <SelectItem value="theme">{t('threads.kindTheme')}</SelectItem>
                  <SelectItem value="object">{t('threads.kindObject')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('threads.threadStatusLabel')}</Label>
              <Select
                value={threadStatus}
                onValueChange={(v) => setThreadStatus(v as NarrativeThreadStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">{t('threads.statusOpen')}</SelectItem>
                  <SelectItem value="developing">{t('threads.statusDeveloping')}</SelectItem>
                  <SelectItem value="ongoing">{t('threads.statusOngoing')}</SelectItem>
                  <SelectItem value="resolved">{t('threads.statusResolved')}</SelectItem>
                  <SelectItem value="abandoned">{t('threads.statusAbandoned')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {data.hasCollection && (
            <div className="space-y-1.5">
              <Label>{t('threads.threadScopeLabel')}</Label>
              <Select
                value={threadScope}
                onValueChange={(v) => setThreadScope(v as 'book' | 'collection')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="book">{t('threads.scopeBook')}</SelectItem>
                  <SelectItem value="collection">{t('threads.scopeCollection')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="thread-desc">{t('threads.threadDescLabel')}</Label>
            <Textarea
              id="thread-desc"
              placeholder={t('threads.threadDescPh')}
              value={threadDesc}
              onChange={(e) => setThreadDesc(e.target.value)}
              rows={2}
            />
          </div>

          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between">
              <Label>{isEn?'Events and causes':'Acontecimentos e causas'}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs" disabled={!orderedChapters.length}
                onClick={() =>
                  setThreadBeats((prev) => [
                    ...prev,
                    {
                      id: createId('beat'),
                      chapterId: orderedChapters[0]?.id || '',
                      kind: prev.length === 0 ? 'planted' : 'developed',
                      summary: '',
                    },
                  ])
                }
              >
                <Plus className="size-3.5" />
                {t('threads.addBeat')}
              </Button>
            </div>

            <p className="text-sm text-muted-foreground">{!orderedChapters.length?(isEn?'Save a scene or chapter first.':'Salve primeiro uma cena ou um capítulo.'):threadScope==='collection'?(isEn?'Add an event here. In another volume, edit this same thread and select the earlier event as its cause.':'Adicione um evento aqui. No outro volume, edite este mesmo fio e escolha o evento anterior como causa.'):(isEn?'Describe what changes. Link a cause only if the connection is established.':'Descreva o que mudou. Só vincule uma causa quando houver uma relação confirmada.')}</p>
            {threadBeats.map((beat, idx) => (
              <div key={beat.id} className="bg-surface/60 space-y-2 rounded-lg border p-3">
                <p className="text-xs font-medium">{idx+1} · {otherVolume(meta.id,beat)?(isEn?'Other volume':'Outro volume'):data.scenes?(isEn?'Scene':'Cena'):(isEn?'Chapter':'Capítulo')}</p>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_32px]">
                  <Select
                    value={otherVolume(meta.id,beat)?locationLabel(meta.id,beat):beat.chapterId}
                    onValueChange={(v) => {
                      if (v === null) return
                      setThreadBeats((prev) =>
                        prev.map((b, i) => (i === idx ? { ...b, bookId:meta.id, chapterId: v } : b)),
                      )
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {otherVolume(meta.id,beat)&&<SelectItem disabled value={locationLabel(meta.id,beat)}>{locationLabel(meta.id,beat)}</SelectItem>}
                      {orderedChapters.map((ch) => (
                        <SelectItem key={ch.id} value={ch.id}>
                          {ch.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={beat.kind}
                    onValueChange={(v) =>
                      setThreadBeats((prev) =>
                        prev.map((b, i) => (i === idx ? { ...b, kind: v as ThreadBeatKind } : b)),
                      )
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planted">{t('threads.beatPlanted')}</SelectItem>
                      <SelectItem value="developed">{t('threads.beatDeveloped')}</SelectItem>
                      <SelectItem value="twist">{t('threads.beatTwist')}</SelectItem>
                      <SelectItem value="resolved">{t('threads.beatResolved')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive size-8"
                    aria-label={isEn?'Remove event':'Remover acontecimento'}
                    disabled={threadBeats.some(b=>b.causeId===beat.id)}
                    onClick={() => setThreadBeats((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <Input
                  required pattern=".*\S.*"
                  value={beat.summary}
                  onChange={(e) =>
                    setThreadBeats((prev) =>
                      prev.map((b, i) => (i === idx ? { ...b, summary: e.target.value } : b)),
                    )
                  }
                  placeholder={t('threads.beatSummaryPh')}
                  className="h-8 text-xs"
                />
                {idx>0&&<div className="space-y-1">
                <Label>{isEn?'Caused by (optional)':'Causado por (opcional)'}</Label>
                <Select value={beat.causeId||'__none__'} onValueChange={v=>setThreadBeats(prev=>prev.map((b,i)=>idx===i?{...b,causeId:!v||v==='__none__'?undefined:v}:b))}>
                  <SelectTrigger className="w-full text-xs"><SelectValue/></SelectTrigger>
                  <SelectContent>
                  <SelectItem value="__none__">{isEn?'No declared cause':'Sem causa definida'}</SelectItem>
                  {threadBeats.slice(0,idx).map((prior,i)=><SelectItem key={prior.id} value={prior.id}>{i+1} · {eventText(prior,meta.id)}</SelectItem>)}
                  </SelectContent>
                </Select></div>}
                {threadBeats.some(b=>b.causeId===beat.id)&&<p className="text-xs text-muted-foreground">{isEn?'Unlink dependent events before removing this one.':'Para remover, desvincule os eventos que usam esta causa.'}</p>}
              </div>
            ))}
          </div>
        </form>
      </AppDialog>

      {/* Add / Edit Canon Fact Dialog */}
      <AppDialog
        open={canonDialogOpen}
        onOpenChange={(open) => {
          setCanonDialogOpen(open)
          if (!open) setEditingCanon(null)
        }}
        title={editingCanon ? t('threads.editCanonTitle') : kindLabels.addCanon}
        description={kindLabels.canonTitle}
        footer={
          <>
            <Button variant="outline" onClick={() => setCanonDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="canon-form" disabled={!newCanonText.trim()}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="canon-form" onSubmit={handleAddCanon} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="canon-statement">{kindLabels.canonTitle}</Label>
            <Textarea
              id="canon-statement"
              value={newCanonText}
              onChange={(e) => setNewCanonText(e.target.value)}
              placeholder={t('threads.canonPh')}
              rows={3}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('threads.canonCategoryLabel')}</Label>
              <Select
                value={newCanonCategory || '__none__'}
                onValueChange={(v) => setNewCanonCategory(!v || v === '__none__' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{t('threads.canonCategoryNone')}</SelectItem>
                  {[...categoryLabels].map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('threads.canonStatusLabel')}</Label>
              <Select
                value={newCanonStatus}
                onValueChange={(v) => setNewCanonStatus(v as CanonFactStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="established">{t('threads.canonStatusEstablished')}</SelectItem>
                  <SelectItem value="draft">{t('threads.canonStatusDraft')}</SelectItem>
                  <SelectItem value="superseded">{t('threads.canonStatusSuperseded')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{data.scenes?(isEn?'Source scene':'Cena de origem'):t('threads.canonSourceChapterLabel')}</Label>
              <Select
                value={originBook&&originBook!==meta.id&&newCanonSourceChapterId?'__external__':newCanonSourceChapterId || '__none__'}
                onValueChange={(v) => {if(v==='__external__')return;setOriginBook(meta.id);setNewCanonSourceChapterId(!v || v === '__none__' ? '' : v)}}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{t('threads.canonSourceChapterNone')}</SelectItem>
                  {originBook&&originBook!==meta.id&&<SelectItem disabled value="__external__">{originBook} · {newCanonSourceChapterId}</SelectItem>}
                  {orderedChapters.map((ch) => (
                    <SelectItem key={ch.id} value={ch.id}>
                      {ch.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="canon-source-ref">{t('threads.canonSourceRefLabel')}</Label>
              <Input
                id="canon-source-ref"
                value={newCanonSourceRef}
                onChange={(e) => setNewCanonSourceRef(e.target.value)}
                placeholder={t('threads.canonSourceRefPh')}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {characters.length > 0 && (
              <div className="space-y-1.5">
                <Label>{t('threads.canonRelatedCharactersLabel')}</Label>
                <AppMultiSelect
                  options={characters.map((ch) => ({ value: ch.id, label: ch.name }))}
                  value={newCanonRelatedChars}
                  onChange={setNewCanonRelatedChars}
                  placeholder={t('threads.canonRelatedCharactersPh')}
                  clearLabel={t('threads.filterClear')}
                />
              </div>
            )}
            {data.threads.length > 0 && (
              <div className="space-y-1.5">
                <Label>{t('threads.canonRelatedThreadsLabel')}</Label>
                <AppMultiSelect
                  options={data.threads.map((tr) => ({ value: tr.id, label: tr.title }))}
                  value={newCanonRelatedThreads}
                  onChange={setNewCanonRelatedThreads}
                  placeholder={t('threads.canonRelatedThreadsPh')}
                  clearLabel={t('threads.filterClear')}
                />
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="canon-tags">{t('threads.canonTagsLabel')}</Label>
            <Input
              id="canon-tags"
              value={newCanonTags}
              onChange={(e) => setNewCanonTags(e.target.value)}
              placeholder={t('threads.canonTagsPh')}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="canon-notes">{t('threads.canonNotesLabel')}</Label>
            <Input
              id="canon-notes"
              value={newCanonNotes}
              onChange={(e) => setNewCanonNotes(e.target.value)}
              placeholder={t('threads.canonNotesPh')}
            />
          </div>
          {data.hasCollection && (
            <div className="space-y-1.5">
              <Label>{t('threads.threadScopeLabel')}</Label>
              <Select
                value={newCanonScope}
                onValueChange={(v) => setNewCanonScope(v as 'book' | 'collection')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="book">{t('threads.scopeBook')}</SelectItem>
                  <SelectItem value="collection">{t('threads.scopeCollection')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </form>
      </AppDialog>

      {/* Specialized AI Audit Passes Dialog */}
      <AppDialog
        open={auditDialogOpen}
        onOpenChange={setAuditDialogOpen}
        title={t('threads.auditDialogTitle')}
        description={t('threads.auditDialogDesc')}
        maxWidthClass="sm:max-w-2xl"
        footer={
          <Button variant="outline" onClick={() => setAuditDialogOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-3">
          <AuditHistory runs={data.audits} kind={bookKind}/>
          <AuditPassCard
            highlighted
            title={
              bookKind === 'nonfiction'
                ? isEn
                  ? 'Full Non-Fiction Audit'
                  : 'Auditoria Completa de Não-Ficção'
                : isEn
                  ? 'Full Fiction Audit'
                  : 'Auditoria Completa de Ficção'
            }
            description={
              bookKind === 'nonfiction'
                ? isEn
                  ? 'Checks arguments, evidence and progression using the selected profiles.'
                  : 'Avalia argumentos, evidências e progressão conforme os perfis selecionados.'
                : isEn
                  ? 'Runs all fiction lenses in one pass and builds a prioritized action plan.'
                  : 'Executa todas as lentes de ficção em uma passada e gera plano de ação priorizado.'
            }
            badgeLabel={isEn ? 'Recommended' : 'Completa'}
            lastRunLabel={
              latestAuditByPass.get('full')
                ? t('threads.auditLastRunAt', {
                    date: formatAuditDate(latestAuditByPass.get('full')!.ranAt),
                  })
                : undefined
            }
            summary={latestAuditByPass.get('full')?.summary}
            isEn={isEn}
            copied={copiedPassId === 'full'}
            runInChatLabel={t('agent.runInChat')}
            copyLabel={t('threads.copyPassPrompt')}
            copiedLabel={t('threads.copiedAuditPrompt')}
            onCopy={() => void handleCopyFullAudit()}
            onRunInChat={
              onOpenInAgentChat
                ? () => {
                    const prompt = buildFullAuditPrompt(
                      {
                        bookId: meta.id,
                        title: meta.title,
                        collectionId: data.collectionId,
                        bookKind,editorialProfiles:meta.editorialProfiles,
                      },
                      locale,
                    )
                    setAuditDialogOpen(false)
                    onOpenInAgentChat(
                      prompt,
                      bookKind === 'nonfiction'
                        ? 'Auditoria Completa (Não-Ficção)'
                        : 'Auditoria Completa (Ficção)',
                    )
                  }
                : undefined
            }
          />

          <div className="space-y-1 pt-1">
            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              {isEn ? 'Writing Reviewers (Prose & Copy-Editing)' : 'Revisão de escrita e prosa'}
            </p>
          </div>

          <AuditHistory runs={data.audits} kind={bookKind}/>
          <AuditPassCard
            highlighted
            title={
              isEn
                ? 'Full Writing Review (4 Parallel Subagents)'
                : 'Revisão Completa de Escrita (4 Subagentes em Paralelo)'
            }
            description={
              isEn
                ? 'Checks flow, redundancy, rhythm and copy. Delegates only independent passages.'
                : 'Avalia continuidade, redundância, ritmo e copidesque. Delega apenas trechos independentes.'
            }
            badgeLabel={isEn ? 'Subagents' : 'Subagentes'}
            lastRunLabel={
              latestAuditByPass.get('writing_full')
                ? t('threads.auditLastRunAt', {
                    date: formatAuditDate(latestAuditByPass.get('writing_full')!.ranAt),
                  })
                : undefined
            }
            summary={latestAuditByPass.get('writing_full')?.summary}
            isEn={isEn}
            copied={copiedPassId === 'writing_full'}
            runInChatLabel={t('agent.runInChat')}
            copyLabel={t('threads.copyPassPrompt')}
            copiedLabel={t('threads.copiedAuditPrompt')}
            onCopy={() => {
              const prompt = buildWritingReviewPrompt(
                { bookId: meta.id, title: meta.title, bookKind },
                locale,
              )
              void navigator.clipboard.writeText(prompt)
              setCopiedPassId('writing_full')
              window.setTimeout(() => setCopiedPassId((prev) => (prev === 'writing_full' ? null : prev)), 2000)
            }}
            onRunInChat={
              onOpenInAgentChat
                ? () => {
                    const prompt = buildWritingReviewPrompt(
                      { bookId: meta.id, title: meta.title, bookKind },
                      locale,
                    )
                    setAuditDialogOpen(false)
                    onOpenInAgentChat(
                      prompt,
                      isEn ? 'Full Writing Review' : 'Revisão Completa de Escrita',
                    )
                  }
                : undefined
            }
          />

          {WRITING_REVIEW_PASSES.map((pass) => {
            const passAudit = latestAuditByPass.get(pass.id)
            return (
              <AuditPassCard
                key={pass.id}
                title={isEn ? pass.titleEn : pass.titlePt}
                description={isEn ? pass.descEn : pass.descPt}
                lastRunLabel={
                  passAudit
                    ? t('threads.auditLastRunAt', { date: formatAuditDate(passAudit.ranAt) })
                    : undefined
                }
                neverRunLabel={!passAudit ? t('threads.auditNeverRun') : undefined}
                summary={passAudit?.summary}
                isEn={isEn}
                copied={copiedPassId === pass.id}
                runInChatLabel={t('agent.runInChat')}
                copyLabel={t('threads.copyPassPrompt')}
                copiedLabel={t('threads.copiedAuditPrompt')}
                onCopy={() => void handleCopySpecificPass(pass.id)}
                onRunInChat={
                  onOpenInAgentChat
                    ? () => {
                        const prompt = buildSpecificAuditPrompt(
                          pass.id,
                          {
                            bookId: meta.id,
                            title: meta.title,
                            collectionId: data.collectionId,
                            bookKind,editorialProfiles:meta.editorialProfiles,
                          },
                          locale,
                        )
                        setAuditDialogOpen(false)
                        onOpenInAgentChat(prompt, isEn ? pass.titleEn : pass.titlePt)
                      }
                    : undefined
                }
              />
            )
          })}

          <div className="space-y-1 border-t pt-3">
            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              {isEn ? 'Structural & Coherence Audits' : 'Auditoria Estrutural & Coerência'}
            </p>
          </div>

          {availableAuditPasses.map((pass) => {
            const passAudit = latestAuditByPass.get(pass.id)
            return (
              <AuditPassCard
                key={pass.id}
                title={isEn ? pass.titleEn : pass.titlePt}
                description={isEn ? pass.descEn : pass.descPt}
                badgeLabel={pass.collectionOnly ? t('inspector.collectionBadge') : undefined}
                lastRunLabel={
                  passAudit
                    ? t('threads.auditLastRunAt', { date: formatAuditDate(passAudit.ranAt) })
                    : undefined
                }
                neverRunLabel={!passAudit ? t('threads.auditNeverRun') : undefined}
                summary={passAudit?.summary}
                isEn={isEn}
                copied={copiedPassId === pass.id}
                runInChatLabel={t('agent.runInChat')}
                copyLabel={t('threads.copyPassPrompt')}
                copiedLabel={t('threads.copiedAuditPrompt')}
                onCopy={() => void handleCopySpecificPass(pass.id)}
                onRunInChat={
                  onOpenInAgentChat
                    ? () => {
                        const prompt = buildSpecificAuditPrompt(
                          pass.id,
                          {
                            bookId: meta.id,
                            title: meta.title,
                            collectionId: data.collectionId,
                            bookKind,editorialProfiles:meta.editorialProfiles,
                          },
                          locale,
                        )
                        setAuditDialogOpen(false)
                        onOpenInAgentChat(
                          prompt,
                          `${t('threads.copyAuditPrompt')}: ${isEn ? pass.titleEn : pass.titlePt}`,
                        )
                      }
                    : undefined
                }
              />
            )
          })}
        </div>
      </AppDialog>

      <AppConfirmDialog
        open={Boolean(confirmDeleteThreadId)}
        onOpenChange={(open) => !open && setConfirmDeleteThreadId(null)}
        title={t('threads.deleteThreadConfirmTitle')}
        description={t('threads.deleteThreadConfirmDesc')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          if (confirmDeleteThreadId) {
            void handleDeleteThread(confirmDeleteThreadId)
            setConfirmDeleteThreadId(null)
          }
        }}
      />

      <AppConfirmDialog
        open={Boolean(confirmDeleteCanonId)}
        onOpenChange={(open) => !open && setConfirmDeleteCanonId(null)}
        title={t('threads.deleteCanonConfirmTitle')}
        description={t('threads.deleteCanonConfirmDesc')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          if (confirmDeleteCanonId) {
            void handleDeleteCanon(confirmDeleteCanonId)
            setConfirmDeleteCanonId(null)
          }
        }}
      />
    </ScrollArea></AuditContext.Provider>
  )
}
