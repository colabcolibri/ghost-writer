import { BookOpen, Check, CheckCircle2, Layers, Sparkles } from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type {
  BookChapter,
  CoherenceIssue,
  CoherenceIssueStatus,
} from '@/types/book'
import { ISSUE_SEVERITY_VISUALS, ISSUE_STATUS_VISUALS } from './thread-visuals'

interface CoherenceIssueCardProps {
  issue: CoherenceIssue
  chapterById: Map<string, BookChapter>
  copied?: boolean
  onOpenChapter: (chapterId: string) => void
  onWorkWithAi: (issue: CoherenceIssue) => void
  onChangeStatus: (issue: CoherenceIssue, status: CoherenceIssueStatus) => void
}

export function CoherenceIssueCard({
  issue,
  chapterById,
  copied = false,
  onOpenChapter,
  onWorkWithAi,
  onChangeStatus,
}: CoherenceIssueCardProps) {
  const { t } = useI18n()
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
    <Card
      className={`editorial-sheet overflow-hidden border-l-4 ${severityVisual.accentBorderClass} ${
        issue.status !== 'open' ? 'opacity-70' : ''
      }`}
    >
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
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

            <h4 className="text-base leading-snug font-semibold">{issue.title}</h4>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            {issue.status === 'open' ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={copied ? 'default' : 'outline'}
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => onWorkWithAi(issue)}
                >
                  {copied ? <Check className="size-3.5" /> : <Sparkles className="size-3.5" />}
                  {copied ? t('threads.copiedWorkPrompt') : t('threads.workWithAi')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => onChangeStatus(issue, 'resolved')}
                >
                  <CheckCircle2 className="size-3.5" />
                  {t('threads.markResolved')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => onChangeStatus(issue, 'intentional')}
                >
                  {t('threads.markIntentional')}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => onChangeStatus(issue, 'open')}
              >
                {t('threads.reopenIssue')}
              </Button>
            )}
          </div>
        </div>

        <p className="text-muted-foreground text-sm leading-relaxed">
          {issue.description}
        </p>

        {issue.locations.length > 0 && (
          <div className="space-y-2 border-t pt-2.5">
            {issue.locations.map((loc, idx) => {
              const ch = chapterById.get(loc.chapterId)
              return (
                <button
                  key={`${loc.chapterId}-${idx}`}
                  type="button"
                  onClick={() => ch && onOpenChapter(ch.id)}
                  className="bg-surface/60 hover:bg-accent/50 flex w-full flex-col gap-1 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer"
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
      </CardContent>
    </Card>
  )
}
