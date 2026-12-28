import { ArrowUpRight } from 'lucide-react'
import { Button, Progress } from '@/components'
import { useI18n } from '@/i18n'
import { getAuditPassLabel } from '@/lib/audit-prompts'
import type { ReviewReport } from '@/types/review'
import type { BookKind } from '@/types/book'

export function ReviewSummary({
  report: r,
  kind,
  onIssues,
}: {
  report: ReviewReport
  kind: BookKind
  onIssues: () => void
}) {
  const { t, locale } = useI18n()
  const collection = r.scope === 'collection'
  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold">{r.title}</h2>
        <span className="text-muted-foreground">
          {t('desk.body')} · {r.words.toLocaleString(locale)} {t('desk.words')}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          [t('desk.ready'), r.ready + ' / ' + r.total],
          [t('desk.empty'), r.empty],
          [t('desk.missing'), r.missing],
          [t(collection ? 'desk.sharedAlerts' : 'desk.alerts'), r.alerts],
        ].map(([label, value]) => (
          <div key={label} className="border-l-2 border-primary/30 pl-3">
            <p className="text-muted-foreground">{label}</p>
            <p className="font-serif text-2xl tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <Progress
        value={r.total ? (100 * r.ready) / r.total : 0}
        className="h-1.5"
        aria-label={t('desk.ready')}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          {t(collection ? 'desk.shared' : 'desk.book')} ·{' '}
          {t(kind === 'fiction' ? 'desk.threads' : 'desk.arguments')} {r.openThreads} · {t('desk.facts')}{' '}
          {r.canon}
        </span>
        <Button size="sm" variant="outline" onClick={onIssues}>
          {t('desk.issues')}
          <ArrowUpRight />
        </Button>
      </div>
      <div className="border-t pt-3">
        {r.latest ? (
          <>
            <p className="font-medium">
              {t('desk.latest')} · {getAuditPassLabel(r.latest.passId, locale, kind)} ·{' '}
              {new Date(r.latest.ranAt).toLocaleDateString(locale)}
            </p>
            <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">
              {r.latest.summary}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">{t('desk.never')}</p>
        )}
      </div>
    </div>
  )
}
