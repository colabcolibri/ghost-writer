import {locationLabel,otherVolume,visitLocation} from '@/lib/chapter-location'
import {
  BookOpen,
  Check,
  CheckCircle2,
  Layers,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type { BookChapter, CoherenceIssue, CoherenceIssueStatus } from '@/types/book'
import { AuditSourceBadge } from './AuditSourceBadge'
import { ISSUE_SEVERITY_VISUALS, ISSUE_STATUS_VISUALS } from './thread-visuals'

interface CoherenceIssueInspectorProps {
  bookId:string
  issue: CoherenceIssue
  chapterById: Map<string, BookChapter>
  copied?: boolean
  onOpenChapter: (chapterId: string) => void
  onWorkWithAi: (issue: CoherenceIssue) => void
  onChangeStatus: (issue: CoherenceIssue, status: CoherenceIssueStatus) => void
}

export function CoherenceIssueInspector({
  bookId,
  issue,
  chapterById,
  copied = false,
  onOpenChapter,
  onWorkWithAi,
  onChangeStatus,
}: CoherenceIssueInspectorProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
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

  return (
    <Card className={`editorial-sheet overflow-hidden border-l-4 ${severityVisual.accentBorderClass}`}>
      <CardContent className="space-y-4 p-5">
        {/* Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className={`text-xs font-medium ${severityVisual.badgeClass}`}>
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

        {/* Title & Full Description */}
        <div className="space-y-2">
          <h3 className="font-serif text-xl leading-snug font-semibold tracking-tight">
            {issue.title}
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
            {issue.description}
          </p>
        </div>

        {/* AI Suggestion */}
        {issue.suggestion && (
          <div className="border-primary/25 bg-primary/5 space-y-1.5 rounded-lg border p-3.5">
            <p className="text-primary flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
              <Lightbulb className="size-3.5 shrink-0" />
              {isEn ? 'AI Suggestion' : 'O que a IA sugeriu fazer'}
            </p>
            <p className="text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
              {issue.suggestion}
            </p>
          </div>
        )}

        {/* Evidence Passages */}
        {(issue.locations ?? []).length > 0 && (
          <div className="space-y-2">
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              {isEn ? 'Cited passages' : 'Trechos citados'}
            </p>
            <div className="space-y-2">
              {(issue.locations ?? []).map((loc, idx) => {
                const ch = otherVolume(bookId,loc)?undefined:chapterById.get(loc.chapterId)
                return (
                  <button
                    key={`${loc.chapterId}-${idx}`}
                    type="button"
                    onClick={() => visitLocation(bookId,loc,onOpenChapter)}
                    className="bg-surface/60 hover:bg-accent/50 flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors"
                  >
                    <span className="text-primary inline-flex items-center gap-1.5 text-xs font-medium">
                      <BookOpen className="size-3.5 shrink-0" />
                      {ch ? ch.title : locationLabel(bookId,loc)}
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
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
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
                  variant="outline"
                  className="h-8 gap-1.5 px-3 text-xs"
                  onClick={() => onChangeStatus(issue, 'resolved')}
                >
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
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
          )}
        </div>
      </CardContent>
    </Card>
  )
}
