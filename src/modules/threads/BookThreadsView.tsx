import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BookMarked,
  Check,
  Clock,
  Copy,
  GitBranch,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppMultiSelect,
  AppSectionHeader,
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
  AUDIT_PASSES,
  buildIssueWorkPrompt,
  buildSpecificAuditPrompt,
  buildThreadWorkPrompt,
  getAuditPassLabel,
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
import { CanonFactCard } from './CanonFactCard'
import { CoherenceIssueCard } from './CoherenceIssueCard'
import { ThreadCard } from './ThreadCard'
import { buildCharacterMap } from '@/lib/character-detector'
import { resolveMarkAnchor } from '@/lib/mark-anchoring'
import { countWords, formatNumber } from '@/lib/text-metrics'
import { threadsRepository } from '@/lib/threads-repository'
import { createId } from '@/lib/utils'
import type {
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
  bundle: BookBundle
  onOpenChapter: (chapterId: string) => void
  onOpenInAgentChat?: (prompt: string, displayLabel?: string) => void
}

export function BookThreadsView({
  bundle,
  onOpenChapter,
  onOpenInAgentChat,
}: BookThreadsViewProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const { meta, characters, chaptersContent, tags } = bundle
  const kindLabels = getBookKindLabels(resolveBookKind(meta), t)

  const [activeTab, setActiveTab] = useState<'threads' | 'coherence' | 'canon' | 'xray'>('threads')
  const [data, setData] = useState<BookThreadsData>({ threads: [], canon: [], issues: [] })
  const [loading, setLoading] = useState(true)
  const [auditDialogOpen, setAuditDialogOpen] = useState(false)
  const [copiedPassId, setCopiedPassId] = useState<AuditPassId | null>(null)
  const [copiedWorkId, setCopiedWorkId] = useState<string | null>(null)
  const [threadFilters, setThreadFilters] = useState<ThreadFilterState>(DEFAULT_THREAD_FILTERS)
  const [issueFilters, setIssueFilters] = useState<IssueFilterState>(DEFAULT_ISSUE_FILTERS)
  const [canonFilters, setCanonFilters] = useState<CanonFilterState>(DEFAULT_CANON_FILTERS)
  const [pacingFilter, setPacingFilter] = useState<'all' | 'short' | 'long'>('all')
  const [castFilter, setCastFilter] = useState<'all' | 'absent' | 'mentioned'>('all')
  const [castQuery, setCastQuery] = useState('')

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
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [meta.id],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  useLiveSync(['threads', 'chapters', 'characters', 'tags'], () => {
    void refresh(true)
  })

  async function persist(next: BookThreadsData) {
    markLocalMutation()
    setData(next)
    await threadsRepository.saveThreads(meta.id, next)
    markLocalMutation()
  }

  const orderedChapters = useMemo(
    () => [...meta.chapters].sort((a, b) => a.order - b.order),
    [meta.chapters],
  )
  const chapterById = useMemo(
    () => new Map(orderedChapters.map((c) => [c.id, c])),
    [orderedChapters],
  )
  const characterById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  )
  const threadById = useMemo(
    () => new Map(data.threads.map((tr) => [tr.id, tr])),
    [data.threads],
  )

  // X-Ray metrics (100% deterministic local computation)
  const bodyChapters = useMemo(
    () => orderedChapters.filter((c) => !c.kind || c.kind === 'chapter'),
    [orderedChapters],
  )

  const pacingStats = useMemo(() => {
    const rows = bodyChapters.map((ch) => ({
      chapter: ch,
      words: countWords(chaptersContent[ch.id] || ''),
    }))
    const maxWords = Math.max(1, ...rows.map((r) => r.words))
    const total = rows.reduce((acc, r) => acc + r.words, 0)
    const avg = rows.length > 0 ? Math.round(total / rows.length) : 0
    return { rows, maxWords, avg }
  }, [bodyChapters, chaptersContent])

  const castMatrix = useMemo(() => {
    const charMap = buildCharacterMap(bodyChapters, chaptersContent, characters, tags.ignoredMentions || [])
    return charMap.map((entry) => {
      const countsByChapter = new Map(entry.chapters.map((c) => [c.chapterId, c.count]))
      let trailingAbsent = 0
      for (let i = bodyChapters.length - 1; i >= 0; i -= 1) {
        if ((countsByChapter.get(bodyChapters[i].id) || 0) > 0) break
        trailingAbsent += 1
      }
      return {
        character: entry.character,
        totalMentions: entry.totalMentions,
        countsByChapter,
        trailingAbsent: entry.totalMentions > 0 ? trailingAbsent : 0,
      }
    })
  }, [characters, bodyChapters, chaptersContent, tags.ignoredMentions])

  const unanchoredNotesCount = useMemo(
    () =>
      tags.marks.filter(
        (m) =>
          resolveMarkAnchor(m, chaptersContent[m.chapterId] || '', chaptersContent).status ===
          'unanchored',
      ).length,
    [tags.marks, chaptersContent],
  )

  const openIssuesCount = data.issues.filter((i) => i.status === 'open').length
  const openThreadsCount = data.threads.filter(
    (tr) => tr.status === 'open' || tr.status === 'developing',
  ).length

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
      id: editingThreadId || createId('thread'),
      title: threadTitle.trim(),
      kind: threadKind,
      status: threadStatus,
      scope: data.hasCollection ? threadScope : 'book',
      description: threadDesc.trim(),
      beats: threadBeats.filter((b) => b.chapterId && b.summary.trim()),
      updatedAt: now,
    }
    const nextThreads = editingThreadId
      ? data.threads.map((tr) => (tr.id === editingThreadId ? record : tr))
      : [record, ...data.threads]
    await persist({ ...data, threads: nextThreads })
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
    setNewCanonCategory(fact.category || '')
    setNewCanonStatus(fact.status || 'established')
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
      status: newCanonStatus !== 'established' ? newCanonStatus : undefined,
      sourceChapterId: newCanonSourceChapterId || undefined,
      sourceRef: newCanonSourceRef.trim() || undefined,
      relatedCharacterIds: newCanonRelatedChars.length ? newCanonRelatedChars : undefined,
      relatedThreadIds: newCanonRelatedThreads.length ? newCanonRelatedThreads : undefined,
      tags: parsedTags.length ? parsedTags : undefined,
      notes: newCanonNotes.trim() || undefined,
      scope: data.hasCollection ? newCanonScope : 'book',
      sourceBookId: editingCanon?.sourceBookId || meta.id,
      ...(editingCanon?.auditPassId ? { auditPassId: editingCanon.auditPassId } : {}),
      ...(editingCanon?.auditRunAt ? { auditRunAt: editingCanon.auditRunAt } : {}),
      ...(editingCanon?.auditRefs ? { auditRefs: editingCanon.auditRefs } : {}),
      updatedAt: new Date().toISOString(),
    }
    setEditingCanon(null)
    setNewCanonText('')
    setCanonDialogOpen(false)
    const nextCanon = editingCanon
      ? data.canon.map((c) => (c.id === fact.id ? fact : c))
      : [fact, ...data.canon]
    await persist({ ...data, canon: nextCanon })
  }

  const CANON_CATEGORY_LABELS: Record<string, string> = {
    world: t('threads.canonCatWorld'),
    geography: t('threads.canonCatGeography'),
    location: t('threads.canonCatLocation'),
    organization: t('threads.canonCatOrganization'),
    rule: t('threads.canonCatRule'),
    world_rule: t('threads.canonCatWorldRule'),
    timeline: t('threads.canonCatTimeline'),
    calendar: t('threads.canonCatCalendar'),
    character: t('threads.canonCatCharacter'),
    object: t('threads.canonCatObject'),
    terminology: t('threads.canonCatTerminology'),
    plot_fact: t('threads.canonCatPlotFact'),
    thesis: t('threads.canonCatThesis'),
    principle: t('threads.canonCatPrinciple'),
    evidence: t('threads.canonCatEvidence'),
    case_study: t('threads.canonCatCaseStudy'),
  }

  const latestAuditByPass = useMemo(() => {
    const map = new Map<string, { ranAt: string; summary?: string }>()
    for (const a of data.audits || []) {
      const prev = map.get(a.passId)
      if (!prev || a.ranAt > prev.ranAt) {
        map.set(a.passId, { ranAt: a.ranAt, summary: a.summary })
      }
    }
    return map
  }, [data.audits])

  const latestAudit = useMemo(() => {
    const sorted = [...(data.audits || [])].sort((a, b) => b.ranAt.localeCompare(a.ranAt))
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

  async function handleCopySpecificPass(passId: AuditPassId) {
    const prompt = buildSpecificAuditPrompt(
      passId,
      { bookId: meta.id, title: meta.title, collectionId: data.collectionId },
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
    () => AUDIT_PASSES.filter((p) => !p.collectionOnly || data.hasCollection),
    [data.hasCollection],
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
    () => filterCanonFacts(data.canon, canonFilters),
    [data.canon, canonFilters],
  )

  const filteredPacingRows = useMemo(() => {
    if (pacingFilter === 'short') {
      return pacingStats.rows.filter((r) => r.words < pacingStats.avg * 0.7)
    }
    if (pacingFilter === 'long') {
      return pacingStats.rows.filter((r) => r.words > pacingStats.avg * 1.3)
    }
    return pacingStats.rows
  }, [pacingStats, pacingFilter])

  const filteredCastMatrix = useMemo(() => {
    const q = castQuery.trim().toLowerCase()
    return castMatrix.filter((entry) => {
      if (castFilter === 'absent' && entry.trailingAbsent < 3) return false
      if (castFilter === 'mentioned' && entry.totalMentions === 0) return false
      if (q && !entry.character.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [castMatrix, castFilter, castQuery])

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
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

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <TabsList className="h-auto min-h-9 flex-wrap p-0.5">
            <TabsTrigger value="threads" className="h-8 gap-1.5 px-3 text-xs">
              <GitBranch className="size-3.5" />
              {kindLabels.threadsTab} ({data.threads.length})
            </TabsTrigger>
            <TabsTrigger value="coherence" className="h-8 gap-1.5 px-3 text-xs">
              <ShieldAlert className="size-3.5" />
              {t('threads.issuesTitle')} ({openIssuesCount})
            </TabsTrigger>
            <TabsTrigger value="canon" className="h-8 gap-1.5 px-3 text-xs">
              <BookMarked className="size-3.5" />
              {kindLabels.canonTitle} ({data.canon.length})
            </TabsTrigger>
            <TabsTrigger value="xray" className="h-8 gap-1.5 px-3 text-xs">
              <Activity className="size-3.5" />
              {t('threads.tabXray')}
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
                filteredThreads.map((thread) => (
                  <ThreadCard
                    key={thread.id}
                    thread={thread}
                    chapterById={chapterById}
                    copied={copiedWorkId === thread.id}
                    onOpenChapter={onOpenChapter}
                    onWorkWithAi={(item) => void handleCopyThreadWorkPrompt(item)}
                    onEdit={openEditThreadDialog}
                    onDelete={(id) => setConfirmDeleteThreadId(id)}
                  />
                ))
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
                          {getAuditPassLabel(latestAudit.passId, locale)}
                        </strong>{' '}
                        · {formatAuditDate(latestAudit.ranAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuditDialogOpen(true)}
                      className="text-primary hover:underline cursor-pointer text-[11px] font-medium"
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
              <div className="grid gap-4 lg:grid-cols-2">
                {filteredIssues.map((issue) => (
                  <CoherenceIssueCard
                    key={issue.id}
                    issue={issue}
                    chapterById={chapterById}
                    copied={copiedWorkId === issue.id}
                    onOpenChapter={onOpenChapter}
                    onWorkWithAi={(item) => void handleCopyIssueWorkPrompt(item)}
                    onChangeStatus={(item, status) => void handleIssueStatus(item, status)}
                  />
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'canon' ? (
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
              <div className="grid gap-4 md:grid-cols-2">
                {filteredCanon.map((fact) => {
                  const sourceChapter = fact.sourceChapterId
                    ? chapterById.get(fact.sourceChapterId)
                    : undefined
                  const catLabel = fact.category
                    ? CANON_CATEGORY_LABELS[fact.category] || fact.category
                    : null
                  return (
                    <CanonFactCard
                      key={fact.id}
                      fact={fact}
                      categoryLabel={catLabel}
                      sourceChapter={sourceChapter}
                      characterById={characterById}
                      threadById={threadById}
                      onOpenChapter={onOpenChapter}
                      onEdit={openEditCanonDialog}
                      onDelete={(id) => setConfirmDeleteCanonId(id)}
                    />
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          /* TAB 3: AUTOMATIC X-RAY */
          <div className="space-y-6">
            {/* Structural health summary */}
            <div className="grid gap-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setThreadFilters({ ...DEFAULT_THREAD_FILTERS, statuses: ['open', 'developing'] })
                  setActiveTab('threads')
                }}
                className="text-left cursor-pointer"
              >
                <Card className="editorial-sheet hover:border-primary/40 transition-colors">
                  <CardContent className="flex items-center gap-3 p-4">
                    <GitBranch className="text-primary size-5 shrink-0" />
                    <span className="text-sm font-medium">
                      {t('threads.xrayOpenThreads', { count: openThreadsCount })}
                    </span>
                  </CardContent>
                </Card>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIssueFilters({ ...DEFAULT_ISSUE_FILTERS, statuses: ['open'] })
                  setActiveTab('coherence')
                }}
                className="text-left cursor-pointer"
              >
                <Card className="editorial-sheet hover:border-primary/40 transition-colors">
                  <CardContent className="flex items-center gap-3 p-4">
                    <ShieldAlert className="size-5 shrink-0 text-amber-500" />
                    <span className="text-sm font-medium">
                      {t('threads.xrayOpenIssues', { count: openIssuesCount })}
                    </span>
                  </CardContent>
                </Card>
              </button>
              <Card className="editorial-sheet">
                <CardContent className="flex items-center gap-3 p-4">
                  <BookMarked className="text-muted-foreground size-5 shrink-0" />
                  <span className="text-sm font-medium">
                    {t('threads.xrayUnanchoredNotes', { count: unanchoredNotesCount })}
                  </span>
                </CardContent>
              </Card>
            </div>

            {/* Pacing bar chart */}
            <Card className="editorial-sheet">
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-xl font-semibold">
                      {t('threads.xrayPacingTitle')}
                    </h3>
                    <span className="text-muted-foreground text-xs">
                      {t('threads.xrayPacingAvg', { avg: formatNumber(pacingStats.avg, locale) })}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'short', 'long'] as const).map((mode) => (
                      <Button
                        key={mode}
                        type="button"
                        size="sm"
                        variant={pacingFilter === mode ? 'default' : 'outline'}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setPacingFilter(mode)}
                      >
                        {mode === 'all'
                          ? t('threads.xrayPacingAll')
                          : mode === 'short'
                            ? t('threads.xrayPacingShort')
                            : t('threads.xrayPacingLong')}
                      </Button>
                    ))}
                  </div>
                </div>
                {filteredPacingRows.length === 0 ? (
                  <p className="text-muted-foreground py-6 text-center text-xs">
                    {t('threads.filterEmptyTitle')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {filteredPacingRows.map(({ chapter, words }) => {
                      const pct = Math.max(2, Math.round((words / pacingStats.maxWords) * 100))
                      return (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => onOpenChapter(chapter.id)}
                          className="hover:bg-accent/50 grid w-full grid-cols-[180px_1fr_72px] items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer"
                        >
                          <span className="truncate text-xs font-medium">{chapter.title}</span>
                          <div className="bg-muted h-2.5 overflow-hidden rounded-full">
                            <div
                              className="bg-primary/80 h-full rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-muted-foreground text-right font-mono text-xs">
                            {formatNumber(words, locale)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Cast presence matrix */}
            <Card className="editorial-sheet">
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl font-semibold">{t('threads.xrayCastTitle')}</h3>
                    <p className="text-muted-foreground text-xs">{t('threads.xrayCastSubtitle')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-44">
                      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                      <Input
                        value={castQuery}
                        onChange={(e) => setCastQuery(e.target.value)}
                        placeholder={t('threads.filterSearchCastPh')}
                        className="h-7 pl-8 text-xs"
                      />
                    </div>
                    {(['all', 'absent', 'mentioned'] as const).map((mode) => (
                      <Button
                        key={mode}
                        type="button"
                        size="sm"
                        variant={castFilter === mode ? 'default' : 'outline'}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setCastFilter(mode)}
                      >
                        {mode === 'all'
                          ? t('threads.xrayCastAll')
                          : mode === 'absent'
                            ? t('threads.xrayCastAbsentOnly')
                            : t('threads.xrayCastMentionedOnly')}
                      </Button>
                    ))}
                  </div>
                </div>
                {filteredCastMatrix.length === 0 ? (
                  <p className="text-muted-foreground py-6 text-center text-xs">
                    {t('threads.filterEmptyTitle')}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredCastMatrix.map(({ character, countsByChapter, trailingAbsent }) => (
                      <div key={character.id} className="space-y-1.5 border-b pb-3 last:border-b-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-3 rounded-full"
                              style={{ backgroundColor: character.color }}
                            />
                            <span className="text-sm font-medium">{character.name}</span>
                          </div>
                          {trailingAbsent >= 3 && (
                            <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                              <AlertTriangle className="size-3.5" />
                              {t('threads.xrayMissingWarning', { count: trailingAbsent })}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {bodyChapters.map((ch, idx) => {
                            const count = countsByChapter.get(ch.id) || 0
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                title={`${ch.title}: ${count}`}
                                onClick={() => onOpenChapter(ch.id)}
                                className="flex h-6 min-w-7 items-center justify-center rounded border px-1.5 font-mono text-xs transition-opacity cursor-pointer"
                                style={
                                  count > 0
                                    ? {
                                        backgroundColor: `${character.color}28`,
                                        borderColor: `${character.color}66`,
                                        color: character.color,
                                      }
                                    : undefined
                                }
                              >
                                {idx + 1}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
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
              <Label>{t('threads.beatsLabel')}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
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

            {threadBeats.map((beat, idx) => (
              <div key={beat.id} className="bg-surface/60 space-y-2 rounded-lg border p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_140px_32px]">
                  <Select
                    value={beat.chapterId}
                    onValueChange={(v) =>
                      setThreadBeats((prev) =>
                        prev.map((b, i) => (i === idx ? { ...b, chapterId: v } : b)),
                      )
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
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
                    onClick={() => setThreadBeats((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <Input
                  value={beat.summary}
                  onChange={(e) =>
                    setThreadBeats((prev) =>
                      prev.map((b, i) => (i === idx ? { ...b, summary: e.target.value } : b)),
                    )
                  }
                  placeholder={t('threads.beatSummaryPh')}
                  className="h-8 text-xs"
                />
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
                onValueChange={(v) => setNewCanonCategory(v === '__none__' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{t('threads.canonCategoryNone')}</SelectItem>
                  {Object.entries(CANON_CATEGORY_LABELS).map(([k, label]) => (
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
              <Label>{t('threads.canonSourceChapterLabel')}</Label>
              <Select
                value={newCanonSourceChapterId || '__none__'}
                onValueChange={(v) => setNewCanonSourceChapterId(v === '__none__' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{t('threads.canonSourceChapterNone')}</SelectItem>
                  {meta.chapters.map((ch) => (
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
        <div className="space-y-2.5">
          {availableAuditPasses.map((pass) => {
            const copied = copiedPassId === pass.id
            return (
              <div
                key={pass.id}
                className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">
                      {isEn ? pass.titleEn : pass.titlePt}
                    </p>
                    {pass.collectionOnly && (
                      <Badge variant="outline" className="text-xs">
                        {t('inspector.collectionBadge')}
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {isEn ? pass.descEn : pass.descPt}
                  </p>
                  <p className="text-muted-foreground/80 flex items-center gap-1 pt-0.5 text-[11px]">
                    <Clock className="size-3 shrink-0" />
                    {latestAuditByPass.get(pass.id)
                      ? t('threads.auditLastRunAt', {
                          date: formatAuditDate(latestAuditByPass.get(pass.id)!.ranAt),
                        })
                      : t('threads.auditNeverRun')}
                  </p>
                  {latestAuditByPass.get(pass.id)?.summary && (
                    <p className="bg-surface/70 text-foreground/90 mt-1.5 rounded-md border px-2.5 py-1.5 text-xs leading-relaxed whitespace-pre-wrap">
                      <span className="text-primary mr-1 font-medium">
                        {isEn ? 'AI summary:' : 'Síntese da IA:'}
                      </span>
                      {latestAuditByPass.get(pass.id)!.summary}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {onOpenInAgentChat && (
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1.5 text-xs"
                      onClick={() => {
                        const prompt = buildSpecificAuditPrompt(
                          pass.id,
                          { bookId: meta.id, title: meta.title, collectionId: data.collectionId },
                          locale,
                        )
                        setAuditDialogOpen(false)
                        onOpenInAgentChat(
                          prompt,
                          `${t('threads.copyAuditPrompt')}: ${isEn ? pass.titleEn : pass.titlePt}`,
                        )
                      }}
                    >
                      <Sparkles className="size-3.5" />
                      {t('agent.runInChat')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant={copied ? 'default' : 'outline'}
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => void handleCopySpecificPass(pass.id)}
                  >
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copied ? t('threads.copiedAuditPrompt') : t('threads.copyPassPrompt')}
                  </Button>
                </div>
              </div>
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
    </ScrollArea>
  )
}
