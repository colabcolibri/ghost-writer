import { useEffect, useRef, useState } from 'react'
import { ScanSearch } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import { requestJson } from '@/lib/book-repository'
import { buildFocusedReview, getAuditPassLabel } from '@/lib/audit-prompts'
import type { ReviewPlan, ReviewReport } from '@/types/review'
import type { BookKind } from '@/types/book'

interface Props {
  focusId?: string
  report: ReviewReport
  bookId: string
  kind: BookKind
  offset: number
  ask: (prompt: string) => void
  flush: () => Promise<boolean>
}
export function ReviewTriage({ focusId, report, bookId, offset, kind, ask, flush }: Props) {
  const { t, locale } = useI18n()
  const [plan, setPlan] = useState<ReviewPlan>()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const rows = report.selection ?? report.rows.filter((row) => !focusId || row.id === focusId)
  const titles = plan?.targets.map((id) => rows.find((r) => r.id === id)?.title).join(' → ')
  async function run() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setFailed(false)
    setPlan(undefined)
    try {
      if (!(await flush())) throw Error()
      const result = await requestJson<ReviewPlan>(
        '/api/books/' + encodeURIComponent(bookId) + '/review/plan',
        {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            focusId,
            snapshot: report.snapshot,
            scope: report.scope,
            offset,
            compare: report.selection?.map((r) => r.id),
          }),
        },
      )
      if (!controller.signal.aborted) setPlan(result)
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      active.current = null
      setBusy(false)
    }
  }
  return (
    <section className="space-y-3 rounded-2xl border bg-muted/25 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="font-semibold">
            {t('desk.triage')}
            {focusId && rows[0] ? ' · ' + rows[0].title : ''}
          </h3>
          <p className="mt-1 text-muted-foreground">
            {t(report.selection ? 'desk.triagePair' : focusId ? 'desk.triageOne' : 'desk.triageHint')}
          </p>
        </div>
        {busy ? (
          <Button variant="outline" size="sm" onClick={() => active.current?.abort()}>
            {t('common.cancel')}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={run}
            disabled={
              !report.snapshot || !rows.some((r) => r.words) || report.selection?.some((r) => !r.text)
            }
          >
            <ScanSearch />
            {t('desk.prioritize')}
          </Button>
        )}
      </div>
      <div role="status" className="empty:hidden">
        {busy && t('common.loading')}
        {failed && t('desk.unavailable')}
        {plan && (
          <div className="space-y-2 border-t pt-3">
            {plan.reason && <p>{t(`desk.reason_${plan.reason}`)}</p>}
            {plan.lens ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words">
                  <strong>{getAuditPassLabel(plan.lens, locale, kind)}</strong> · {titles}
                </p>
                <Button
                  size="sm"
                  onClick={() => ask(buildFocusedReview(bookId, report, plan, locale, kind))}
                >
                  {t('desk.prepareFocus')}
                </Button>
              </div>
            ) : (
              !plan.reason && <p>{t('desk.noSignal')}</p>
            )}
            <p className="text-muted-foreground text-xs">
              {[
                t(
                  plan.source === 'local'
                    ? 'desk.localPlan'
                    : plan.source === 'decisions-api'
                      ? 'desk.nativePlan'
                      : 'desk.generatedPlan',
                ),
                plan.model,
                plan.inputChars ? t('desk.evidenceSize', { count: plan.inputChars }) : null,
                plan.inputTokens != null ? t('desk.usageIn', { count: plan.inputTokens }) : null,
                plan.outputTokens != null ? t('desk.usageOut', { count: plan.outputTokens }) : null,
                plan.durationMs != null ? plan.durationMs + ' ms' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
