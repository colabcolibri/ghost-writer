import { useMemo } from 'react'
import {
  BookMarked,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Plus,
  ShieldAlert,
} from 'lucide-react'
import { AppMultiSelect, AppPopover, Badge } from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import type {
  BookChapter,
  BookMeta,
  BookThreadsData,
  KnowledgeFileSummary,
} from '@/types/book'

interface ChapterContextStripProps {
  bookMeta: BookMeta
  chapter: BookChapter
  threadsData: BookThreadsData | null
  knowledgeFiles: KnowledgeFileSummary[]
  onUpdateKnowledgeRefs: (refs: string[]) => void
}

export function ChapterContextStrip({
  bookMeta,
  chapter,
  threadsData,
  knowledgeFiles,
  onUpdateKnowledgeRefs,
}: ChapterContextStripProps) {
  const { t } = useI18n()
  const kindLabels = getBookKindLabels(resolveBookKind(bookMeta), t)

  const chapterThreads = useMemo(() => {
    if (!threadsData) return []
    return threadsData.threads.filter((tr) =>
      tr.beats.some((b) => b.chapterId === chapter.id),
    )
  }, [threadsData, chapter.id])

  const chapterThreadIds = useMemo(
    () => new Set(chapterThreads.map((tr) => tr.id)),
    [chapterThreads],
  )

  const chapterCanon = useMemo(() => {
    if (!threadsData) return []
    return threadsData.canon.filter(
      (fact) =>
        fact.sourceChapterId === chapter.id ||
        (fact.relatedThreadIds || []).some((tid) => chapterThreadIds.has(tid)),
    )
  }, [threadsData, chapter.id, chapterThreadIds])

  const chapterOpenIssues = useMemo(() => {
    if (!threadsData) return []
    return threadsData.issues.filter(
      (issue) =>
        issue.status === 'open' &&
        issue.locations.some((loc) => loc.chapterId === chapter.id),
    )
  }, [threadsData, chapter.id])

  const directRefs = chapter.knowledgeRefs || []
  const canonSourceRefs = useMemo(() => {
    const directSet = new Set(directRefs)
    return Array.from(
      new Set(
        chapterCanon
          .map((f) => f.sourceRef?.trim())
          .filter((r): r is string => Boolean(r) && !directSet.has(r!)),
      ),
    )
  }, [chapterCanon, directRefs])

  const allDisplayRefs = [...directRefs, ...canonSourceRefs]

  const hasLinkedContext =
    allDisplayRefs.length > 0 ||
    chapterCanon.length > 0 ||
    chapterThreads.length > 0 ||
    chapterOpenIssues.length > 0

  if (!hasLinkedContext && knowledgeFiles.length === 0) return null

  const refOptions = knowledgeFiles.map((f) => ({
    value: f.path,
    label: f.name,
  }))

  return (
    <div
      className={
        hasLinkedContext
          ? 'bg-card/75 mb-4 flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2 text-xs'
          : 'mb-2.5 flex flex-wrap items-center justify-end gap-2 text-xs'
      }
    >
      {hasLinkedContext && (
        <span className="text-muted-foreground text-[11px] font-medium">
          {t('editor.ctxLinkedLabel')}
        </span>
      )}

      {/* Knowledge references (direct chapter.knowledgeRefs + canon sourceRefs) */}
      {(allDisplayRefs.length > 0 || knowledgeFiles.length > 0) && (
        <AppPopover
          title={t('editor.ctxRefsPopoverTitle')}
          description={t('editor.ctxRefsPopoverDesc')}
          className="w-80 sm:w-96"
          trigger={
            <button
              type="button"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                allDisplayRefs.length > 0
                  ? 'border-teal-500/35 bg-teal-500/12 text-teal-700 hover:bg-teal-500/20 dark:text-teal-300'
                  : 'border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              {allDisplayRefs.length > 0 ? (
                <>
                  {allDisplayRefs[0].toLowerCase().endsWith('.csv') ? (
                    <FileSpreadsheet className="size-3 shrink-0" />
                  ) : (
                    <FileText className="size-3 shrink-0" />
                  )}
                  <span className="max-w-[160px] truncate">
                    {allDisplayRefs[0].split('/').pop()}
                  </span>
                  {allDisplayRefs.length > 1 && <span>+{allDisplayRefs.length - 1}</span>}
                </>
              ) : (
                <>
                  <Plus className="size-3 shrink-0" />
                  <span>{t('editor.ctxRefsButton')}</span>
                </>
              )}
            </button>
          }
        >
          <div className="space-y-3">
            {refOptions.length > 0 && (
              <AppMultiSelect
                options={refOptions}
                value={directRefs}
                onChange={onUpdateKnowledgeRefs}
                placeholder={t('editor.ctxRefsSelectPh')}
                clearLabel={t('threads.filterClear')}
              />
            )}
            {canonSourceRefs.length > 0 && (
              <div className="space-y-1 border-t pt-2">
                <p className="text-muted-foreground text-[11px] font-medium">
                  {t('editor.ctxRefsFromCanon')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {canonSourceRefs.map((ref) => (
                    <Badge key={ref} variant="secondary" className="text-[11px] font-normal">
                      {ref}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </AppPopover>
      )}

      {/* Canon / Principles linked to this chapter */}
      {chapterCanon.length > 0 && (
        <AppPopover
          title={t('editor.ctxCanonPopoverTitle')}
          className="w-80 sm:w-96"
          trigger={
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-indigo-500/35 bg-indigo-500/12 px-2.5 py-0.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-500/20 dark:text-indigo-300"
            >
              <BookMarked className="size-3 shrink-0" />
              <span>
                {kindLabels.canonTitle} ({chapterCanon.length})
              </span>
            </button>
          }
        >
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {chapterCanon.map((fact) => (
              <li
                key={fact.id}
                className="bg-surface/65 space-y-1 rounded-lg border px-2.5 py-2 text-xs"
              >
                <p className="text-foreground leading-relaxed font-medium">{fact.statement}</p>
                {fact.notes && (
                  <p className="text-muted-foreground text-[11px] leading-relaxed">{fact.notes}</p>
                )}
                {fact.sourceRef && (
                  <p className="text-teal-600 dark:text-teal-400 text-[11px]">{fact.sourceRef}</p>
                )}
              </li>
            ))}
          </ul>
        </AppPopover>
      )}

      {/* Threads / Pillars active in this chapter */}
      {chapterThreads.length > 0 && (
        <AppPopover
          title={t('editor.ctxThreadsPopoverTitle')}
          className="w-80 sm:w-96"
          trigger={
            <button
              type="button"
              className="border-primary/35 bg-primary/10 text-primary hover:bg-primary/18 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
            >
              <GitBranch className="size-3 shrink-0" />
              <span>
                {kindLabels.threadsTab} ({chapterThreads.length})
              </span>
            </button>
          }
        >
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {chapterThreads.map((tr) => {
              const beats = tr.beats.filter((b) => b.chapterId === chapter.id)
              return (
                <li
                  key={tr.id}
                  className="bg-surface/65 space-y-1 rounded-lg border px-2.5 py-2 text-xs"
                >
                  <p className="text-foreground font-semibold">{tr.title}</p>
                  {beats.map((beat) => (
                    <p
                      key={beat.id}
                      className="text-muted-foreground text-[11px] leading-relaxed"
                    >
                      • {beat.summary}
                    </p>
                  ))}
                </li>
              )
            })}
          </ul>
        </AppPopover>
      )}

      {/* Open Coherence Alerts in this chapter */}
      {chapterOpenIssues.length > 0 && (
        <AppPopover
          title={t('editor.ctxIssuesPopoverTitle')}
          className="w-80 sm:w-96"
          trigger={
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-500/25 dark:text-amber-300"
            >
              <ShieldAlert className="size-3 shrink-0" />
              <span>{t('editor.ctxIssuesBadge', { count: chapterOpenIssues.length })}</span>
            </button>
          }
        >
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {chapterOpenIssues.map((issue) => (
              <li
                key={issue.id}
                className="bg-surface/65 space-y-1 rounded-lg border border-l-2 border-l-amber-500 px-2.5 py-2 text-xs"
              >
                <p className="text-foreground font-semibold">{issue.title}</p>
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  {issue.description}
                </p>
              </li>
            ))}
          </ul>
        </AppPopover>
      )}
    </div>
  )
}
