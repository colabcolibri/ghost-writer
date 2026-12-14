import { Search, X } from 'lucide-react'
import {
  AppMultiSelect,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useI18n } from '@/i18n'
import type {
  BookChapter,
  CanonFact,
  CoherenceIssue,
  CoherenceIssueStatus,
  NarrativeThread,
  NarrativeThreadKind,
  NarrativeThreadStatus,
} from '@/types/book'

export type ScopeFilter = 'all' | 'book' | 'collection'

export interface ThreadFilterState {
  query: string
  kind: 'all' | NarrativeThreadKind
  statuses: NarrativeThreadStatus[]
  chapterId: 'all' | string
  scope: ScopeFilter
}

export const DEFAULT_THREAD_FILTERS: ThreadFilterState = {
  query: '',
  kind: 'all',
  statuses: [],
  chapterId: 'all',
  scope: 'all',
}

export interface IssueFilterState {
  query: string
  statuses: CoherenceIssueStatus[]
  severity: 'all' | CoherenceIssue['severity']
  category: 'all' | CoherenceIssue['category']
  scope: ScopeFilter
}

export const DEFAULT_ISSUE_FILTERS: IssueFilterState = {
  query: '',
  statuses: [],
  severity: 'all',
  category: 'all',
  scope: 'all',
}

export interface CanonFilterState {
  query: string
  scope: ScopeFilter
}

export const DEFAULT_CANON_FILTERS: CanonFilterState = {
  query: '',
  scope: 'all',
}

export function hasActiveThreadFilters(f: ThreadFilterState): boolean {
  return (
    f.query.trim().length > 0 ||
    f.kind !== 'all' ||
    f.statuses.length > 0 ||
    f.chapterId !== 'all' ||
    f.scope !== 'all'
  )
}

export function hasActiveIssueFilters(f: IssueFilterState): boolean {
  return (
    f.query.trim().length > 0 ||
    f.statuses.length > 0 ||
    f.severity !== 'all' ||
    f.category !== 'all' ||
    f.scope !== 'all'
  )
}

export function hasActiveCanonFilters(f: CanonFilterState): boolean {
  return f.query.trim().length > 0 || f.scope !== 'all'
}

export function filterThreads(
  threads: NarrativeThread[],
  f: ThreadFilterState,
): NarrativeThread[] {
  const q = f.query.trim().toLowerCase()
  return threads.filter((tr) => {
    if (f.kind !== 'all' && tr.kind !== f.kind) return false
    if (f.statuses.length > 0 && !f.statuses.includes(tr.status)) {
      return false
    }
    if (f.scope !== 'all') {
      const effectiveScope = tr.scope === 'collection' ? 'collection' : 'book'
      if (effectiveScope !== f.scope) return false
    }
    if (f.chapterId !== 'all') {
      const inChapter = (tr.beats ?? []).some((b) => b.chapterId === f.chapterId)
      if (!inChapter) return false
    }
    if (q) {
      const haystack = [
        tr.title,
        tr.description || '',
        ...(tr.beats ?? []).map((b) => b.summary),
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

export function filterCoherenceIssues(
  issues: CoherenceIssue[],
  f: IssueFilterState,
): CoherenceIssue[] {
  const q = f.query.trim().toLowerCase()
  return issues.filter((issue) => {
    if (f.statuses.length > 0 && !f.statuses.includes(issue.status)) return false
    if (f.severity !== 'all' && issue.severity !== f.severity) return false
    if (f.category !== 'all' && issue.category !== f.category) return false
    if (f.scope !== 'all') {
      const effectiveScope = issue.scope === 'collection' ? 'collection' : 'book'
      if (effectiveScope !== f.scope) return false
    }
    if (q) {
      const haystack = `${issue.title} ${issue.description}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

export function filterCanonFacts(facts: CanonFact[], f: CanonFilterState): CanonFact[] {
  const q = f.query.trim().toLowerCase()
  return facts.filter((fact) => {
    if (f.scope !== 'all') {
      const effectiveScope = fact.scope === 'collection' ? 'collection' : 'book'
      if (effectiveScope !== f.scope) return false
    }
    if (q) {
      const haystack = [
        fact.statement,
        fact.notes || '',
        fact.sourceRef || '',
        fact.category || '',
        ...(fact.tags || []),
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

interface ThreadsFilterBarProps {
  value: ThreadFilterState
  onChange: (next: ThreadFilterState) => void
  chapters: BookChapter[]
  hasCollection: boolean
  shownCount: number
  totalCount: number
}

export function ThreadsFilterBar({
  value,
  onChange,
  chapters,
  hasCollection,
  shownCount,
  totalCount,
}: ThreadsFilterBarProps) {
  const { t } = useI18n()
  const active = hasActiveThreadFilters(value)

  return (
    <div className="bg-surface/50 space-y-2.5 rounded-xl border p-3">
      <div className="relative w-full">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
        <Input
          value={value.query}
          onChange={(e) => onChange({ ...value, query: e.target.value })}
          placeholder={t('threads.filterSearchThreadsPh')}
          className="h-9 pl-9 text-xs"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={value.kind}
          onValueChange={(v) => onChange({ ...value, kind: v as ThreadFilterState['kind'] })}
        >
          <SelectTrigger className="h-8 w-auto min-w-36 whitespace-nowrap text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('threads.filterAllKinds')}</SelectItem>
            <SelectItem value="plot">{t('threads.kindPlot')}</SelectItem>
            <SelectItem value="character_arc">{t('threads.kindCharacterArc')}</SelectItem>
            <SelectItem value="mystery">{t('threads.kindMystery')}</SelectItem>
            <SelectItem value="theme">{t('threads.kindTheme')}</SelectItem>
            <SelectItem value="object">{t('threads.kindObject')}</SelectItem>
          </SelectContent>
        </Select>

        <AppMultiSelect<NarrativeThreadStatus>
          value={value.statuses}
          onChange={(statuses) => onChange({ ...value, statuses })}
          placeholder={t('threads.filterAllStatuses')}
          clearLabel={t('threads.filterClear')}
          className="min-w-44"
          options={[
            { value: 'open', label: t('threads.statusOpen'), dotClass: 'bg-amber-500' },
            { value: 'developing', label: t('threads.statusDeveloping'), dotClass: 'bg-sky-500' },
            { value: 'ongoing', label: t('threads.statusOngoing'), dotClass: 'bg-violet-500' },
            { value: 'resolved', label: t('threads.statusResolved'), dotClass: 'bg-emerald-500' },
            { value: 'abandoned', label: t('threads.statusAbandoned'), dotClass: 'bg-muted-foreground/60' },
          ]}
        />

        {chapters.length > 0 && (
          <Select
            value={value.chapterId}
            onValueChange={(v) => v !== null && onChange({ ...value, chapterId: v })}
          >
            <SelectTrigger className="h-8 w-auto min-w-40 max-w-60 whitespace-nowrap text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('threads.filterAllChapters')}</SelectItem>
              {chapters.map((ch) => (
                <SelectItem key={ch.id} value={ch.id}>
                  {ch.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {hasCollection && (
          <Select
            value={value.scope}
            onValueChange={(v) => onChange({ ...value, scope: v as ScopeFilter })}
          >
            <SelectTrigger className="h-8 w-auto min-w-36 whitespace-nowrap text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('threads.filterAllScopes')}</SelectItem>
              <SelectItem value="book">{t('threads.scopeBook')}</SelectItem>
              <SelectItem value="collection">{t('threads.scopeCollection')}</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {active && (
        <div className="flex items-center justify-between gap-2 border-t pt-2">
          <span className="text-muted-foreground text-xs">
            {t('threads.filterShowingCount', { shown: shownCount, total: totalCount })}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={() => onChange(DEFAULT_THREAD_FILTERS)}
          >
            <X className="size-3.5" />
            {t('threads.filterClear')}
          </Button>
        </div>
      )}
    </div>
  )
}

interface CoherenceFilterBarProps {
  value: IssueFilterState
  onChange: (next: IssueFilterState) => void
  hasCollection: boolean
  shownCount: number
  totalCount: number
}

export function CoherenceFilterBar({
  value,
  onChange,
  hasCollection,
  shownCount,
  totalCount,
}: CoherenceFilterBarProps) {
  const { t } = useI18n()
  const active = hasActiveIssueFilters(value)

  return (
    <div className="bg-surface/50 space-y-2.5 rounded-xl border p-3">
      <div className="relative w-full">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
        <Input
          value={value.query}
          onChange={(e) => onChange({ ...value, query: e.target.value })}
          placeholder={t('threads.filterSearchIssuesPh')}
          className="h-9 pl-9 text-xs"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <AppMultiSelect<CoherenceIssueStatus>
          value={value.statuses}
          onChange={(statuses) => onChange({ ...value, statuses })}
          placeholder={t('threads.filterAllStatuses')}
          clearLabel={t('threads.filterClear')}
          className="min-w-40"
          options={[
            { value: 'open', label: t('threads.issueOpen'), dotClass: 'bg-amber-500' },
            { value: 'resolved', label: t('threads.issueResolved'), dotClass: 'bg-emerald-500' },
            { value: 'intentional', label: t('threads.issueIntentional'), dotClass: 'bg-sky-500' },
          ]}
        />

        <Select
          value={value.severity}
          onValueChange={(v) =>
            onChange({ ...value, severity: v as IssueFilterState['severity'] })
          }
        >
          <SelectTrigger className="h-8 w-auto min-w-40 whitespace-nowrap text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('threads.filterAllSeverities')}</SelectItem>
            <SelectItem value="inconsistency">{t('threads.severityInconsistency')}</SelectItem>
            <SelectItem value="warning">{t('threads.severityWarning')}</SelectItem>
            <SelectItem value="suggestion">{t('threads.severitySuggestion')}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={value.category}
          onValueChange={(v) =>
            onChange({ ...value, category: v as IssueFilterState['category'] })
          }
        >
          <SelectTrigger className="h-8 w-auto min-w-36 whitespace-nowrap text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('threads.filterAllCategories')}</SelectItem>
            <SelectItem value="loose_thread">{t('threads.catLooseThread')}</SelectItem>
            <SelectItem value="continuity">{t('threads.catContinuity')}</SelectItem>
            <SelectItem value="character">{t('threads.catCharacter')}</SelectItem>
            <SelectItem value="timeline">{t('threads.catTimeline')}</SelectItem>
            <SelectItem value="voice">{t('threads.catVoice')}</SelectItem>
            <SelectItem value="world_rule">{t('threads.catWorldRule')}</SelectItem>
          </SelectContent>
        </Select>

        {hasCollection && (
          <Select
            value={value.scope}
            onValueChange={(v) => onChange({ ...value, scope: v as ScopeFilter })}
          >
            <SelectTrigger className="h-8 w-auto min-w-36 whitespace-nowrap text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('threads.filterAllScopes')}</SelectItem>
              <SelectItem value="book">{t('threads.scopeBook')}</SelectItem>
              <SelectItem value="collection">{t('threads.scopeCollection')}</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {active && (
        <div className="flex items-center justify-between gap-2 border-t pt-2">
          <span className="text-muted-foreground text-xs">
            {t('threads.filterShowingCount', { shown: shownCount, total: totalCount })}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={() => onChange(DEFAULT_ISSUE_FILTERS)}
          >
            <X className="size-3.5" />
            {t('threads.filterClear')}
          </Button>
        </div>
      )}
    </div>
  )
}

interface CanonFilterBarProps {
  value: CanonFilterState
  onChange: (next: CanonFilterState) => void
  hasCollection: boolean
  shownCount: number
  totalCount: number
}

export function CanonFilterBar({
  value,
  onChange,
  hasCollection,
  shownCount,
  totalCount,
}: CanonFilterBarProps) {
  const { t } = useI18n()
  const active = hasActiveCanonFilters(value)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={value.query}
            onChange={(e) => onChange({ ...value, query: e.target.value })}
            placeholder={t('threads.filterSearchCanonPh')}
            className="h-8 pl-8 text-xs"
          />
        </div>
        {hasCollection && (
          <Select
            value={value.scope}
            onValueChange={(v) => onChange({ ...value, scope: v as ScopeFilter })}
          >
            <SelectTrigger className="h-8 w-auto min-w-36 whitespace-nowrap text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('threads.filterAllScopes')}</SelectItem>
              <SelectItem value="book">{t('threads.scopeBook')}</SelectItem>
              <SelectItem value="collection">{t('threads.scopeCollection')}</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {active && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs">
            {t('threads.filterShowingCount', { shown: shownCount, total: totalCount })}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={() => onChange(DEFAULT_CANON_FILTERS)}
          >
            <X className="size-3.5" />
            {t('threads.filterClear')}
          </Button>
        </div>
      )}
    </div>
  )
}
