import { useI18n } from '@/i18n'
import { engineVersion, getAuditPassLabel } from '@/lib/evaluation'
import type { AuditRunRecord, BookKind } from '@/types/book'

export function AuditHistory({ runs, kind }: { runs?: AuditRunRecord[]; kind: BookKind }) {
  const { locale } = useI18n()
  if (!runs?.length) return null
  const en = locale === 'en'
  return (
    <details className="rounded-xl border p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        {en ? 'Audit history' : 'Histórico de auditorias'} · {runs.length}
      </summary>
      {[...runs]
        .sort((a, b) => b.ranAt.localeCompare(a.ranAt))
        .map((run) => (
          <details key={run.scope + '-' + run.id} className="mt-3 border-t pt-3">
            <summary className="cursor-pointer">
              {getAuditPassLabel(run.passId, locale, kind)} ·{' '}
              {new Date(run.ranAt).toLocaleString(locale)}{' '}
              {run.engineVersion !== engineVersion &&
                (en ? ' · Previous version' : ' · Versão anterior')}
            </summary>
            <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
              {run.summary}
            </p>
          </details>
        ))}
    </details>
  )
}
