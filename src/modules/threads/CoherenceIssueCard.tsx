import { useState } from 'react'
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type {
  BookChapter,
  CoherenceIssue,
  CoherenceIssueStatus,
} from '@/types/book'
import { AuditSourceBadge } from './AuditSourceBadge'
import { ISSUE_SEVERITY_VISUALS, ISSUE_STATUS_VISUALS } from './thread-visuals'

interface CoherenceIssueCardProps {
  issue: CoherenceIssue
  chapterById: Map<string, BookChapter>
  chapterOrderById?: Map<string, number>
  copied?: boolean
  onOpenChapter: (chapterId: string) => void
  onWorkWithAi: (issue: CoherenceIssue) => void
  onChangeStatus: (issue: CoherenceIssue, status: CoherenceIssueStatus) => void
}

export function CoherenceIssueCard({
  issue,
  chapterById,
  chapterOrderById,
  copied = false,
  onOpenChapter,
  onWorkWithAi,
  onChangeStatus,
}: CoherenceIssueCardProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [expanded, setExpanded] = useState(false)
  const severityVisual = ISSUE_SEVERITY_VISUALS[issue.severity]

  const categoryLabel = (cat: CoherenceIssue['category']) => {
    const map: Record<CoherenceIssue['category'], string> = {
      continuity: t('threads.catContinuity'),
      character: t('threads.catCharacter'),
      timeline: t('threads.catTimeline'),
      loose_thread: t('threads.catLooseThread'),
      voice: t('threads.catVoice'),
      world_rule: t('threads.catWorldRule'),
    }
    return map[cat]
  }

  const severityLabel = (sev: CoherenceIssue['severity']) => {
    if (sev === 'inconsistency') return t('threads.severityInconsistency')
    if (sev === 'warning') return t('threads.severityWarning')
    return t('threads.severitySuggestion')
  }

  const locationsCount = (issue.locations ?? []).length

  return (
    <Card
      className={`editorial-sheet flex flex-col overflow-hidden border-l-4 ${severityVisual.accentBorderClass} ${
        issue.status !== 'open' ? 'opacity-70' : ''
      }`}
    >
      <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
        {/* Header (clickable toggle, starts collapsed by default) */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex w-full cursor-pointer items-start justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1 space-y-2">
            {/* Band 1: Semantic badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={`text-xs font-medium ${severityVisual.badgeClass}`}
              >
                {severityLabel(issue.severity)}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {categoryLabel(issue.category)}
              </Badge>
              {issue.scope === 'collection' && (
                <Badge variant="outline" className="gap-1 text-xs">
                  <Layers className="size-3" />
                  {t('inspector.collectionBadge')}
                </Badge>
              )}
              <AuditSourceBadge
                auditRefs={issue.auditRefs}
                auditPassId={issue.auditPassId}
                auditRunAt={issue.auditRunAt}
              />
              {issue.status !== 'open' && (
                <Badge
                  variant="outline"
                  className={`text-xs font-medium ${ISSUE_STATUS_VISUALS[issue.status]}`}
                >
                  {issue.status === 'resolved'
                    ? t('threads.issueResolved')
                    : t('threads.issueIntentional')}
                </Badge>
              )}
            </div>

            {/* Band 2: Title + compact actionable preview when collapsed */}
            <h4 className="font-serif text-base leading-snug font-semibold tracking-tight sm:text-lg">
              {issue.title}
            </h4>
            {!expanded && (
              <div className="space-y-1.5">
                {issue.suggestion && (
                  <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                    <span className="text-primary font-medium">
                      {isEn ? 'Suggestion: ' : 'Sugestão: '}
                    </span>
                    {issue.suggestion}
                  </p>
                )}
                {locationsCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(issue.locations ?? []).slice(0, 4).map((loc, idx) => {
                      const ch = chapterById.get(loc.chapterId)
                      const chNum = chapterOrderById?.get(loc.chapterId)
                      return (
                        <span
                          key={`${loc.chapterId}-chip-${idx}`}
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (ch) onOpenChapter(ch.id)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation()
                              if (ch) onOpenChapter(ch.id)
                            }
                          }}
                          title={ch ? ch.title : loc.chapterId}
                          className="bg-muted/60 hover:bg-primary/15 hover:text-primary inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium transition-colors"
                        >
                          <BookOpen className="size-2.5" />
                          {chNum ? `C${chNum}` : ch?.title.slice(0, 12) || loc.chapterId}
                        </span>
                      )
                    })}
                    {locationsCount > 4 && (
                      <span className="text-muted-foreground text-[10px]">
                        +{locationsCount - 4}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {issue.status === 'open' && (
              <span
                role="button"
                tabIndex={0}
                title={t('threads.markResolved')}
                onClick={(e) => {
                  e.stopPropagation()
                  onChangeStatus(issue, 'resolved')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation()
                    onChangeStatus(issue, 'resolved')
                  }
                }}
                className="text-muted-foreground hover:bg-emerald-500/15 hover:text-emerald-600 inline-flex size-7 items-center justify-center rounded-md border transition-colors"
              >
                <CheckCircle2 className="size-3.5" />
              </span>
            )}
            <span className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium">
              {expanded ? (
                <>
                  <ChevronUp className="size-3.5" />
                  {isEn ? 'Hide' : 'Fechar'}
                </>
              ) : (
                <>
                  <ChevronDown className="size-3.5" />
                  {isEn ? 'Read' : 'Ler'}
                </>
              )}
            </span>
          </div>
        </button>

        {expanded && (
          <div className="space-y-3.5 border-t pt-3">
            {/* Full description */}
            <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
              {issue.description}
            </p>

            {/* AI Suggestion block */}
            {issue.suggestion && (
              <div className="border-primary/25 bg-primary/5 space-y-1 rounded-lg border px-3.5 py-2.5">
                <p className="text-primary flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
                  <Lightbulb className="size-3.5 shrink-0" />
                  {isEn ? 'AI Suggestion' : 'O que a IA sugeriu fazer'}
                </p>
                <p className="text-foreground/90 text-xs leading-relaxed whitespace-pre-wrap sm:text-sm">
                  {issue.suggestion}
                </p>
              </div>
            )}

            {/* Evidence locations with clickable chapter + quote */}
            {locationsCount > 0 && (
              <div className="space-y-2">
                {(issue.locations ?? []).map((loc, idx) => {
                  const ch = chapterById.get(loc.chapterId)
                  return (
                    <button
                      key={`${loc.chapterId}-${idx}`}
                      type="button"
                      onClick={() => ch && onOpenChapter(ch.id)}
                      className="bg-surface/60 hover:bg-accent/50 flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors"
                    >
                      <span className="text-primary inline-flex items-center gap-1.5 text-xs font-medium">
                        <BookOpen className="size-3.5 shrink-0" />
                        {ch ? ch.title : loc.chapterId}
                      </span>
                      {loc.quote && (
                        <span className="text-muted-foreground border-l-2 border-border pl-2.5 text-xs italic leading-relaxed">
                          “{loc.quote.replace(/^[“"]|[”"]$/g, '')}”
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Action footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              {issue.status === 'open' ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant={copied ? 'default' : 'outline'}
                    className="h-8 gap-1.5 px-3 text-xs"
                    onClick={() => onWorkWithAi(issue)}
                  >
                    {copied ? <Check className="size-3.5" /> : <Sparkles className="size-3.5" />}
                    {copied ? t('threads.copiedWorkPrompt') : t('threads.workWithAi')}
                  </Button>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 gap-1.5 px-2.5 text-xs"
                      onClick={() => onChangeStatus(issue, 'resolved')}
                    >
                      <CheckCircle2 className="size-3.5" />
                      {t('threads.markResolved')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground h-8 px-2.5 text-xs"
                      onClick={() => onChangeStatus(issue, 'intentional')}
                    >
                      {t('threads.markIntentional')}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex w-full items-center justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1.5 px-3 text-xs"
                    onClick={() => onChangeStatus(issue, 'open')}
                  >
                    <RotateCcw className="size-3.5" />
                    {t('threads.reopenIssue')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
