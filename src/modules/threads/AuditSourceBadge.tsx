import {useAuditLabels} from './useAuditLabels'
import { ChevronDown, Clock, History } from 'lucide-react'
import { AppPopover } from '@/components'
import { useI18n } from '@/i18n'
import { getAuditPassLabel } from '@/lib/audit-prompts'
import type { AuditRef } from '@/types/book'

interface AuditSourceBadgeProps {
  auditRefs?: AuditRef[]
  auditPassId?: string
  auditRunAt?: string
}

export function AuditSourceBadge({ auditRefs, auditPassId, auditRunAt }: AuditSourceBadgeProps) {
  const {kind}=useAuditLabels()
  const { t, locale } = useI18n()

  const refs: AuditRef[] =
    auditRefs && auditRefs.length > 0
      ? auditRefs
      : auditPassId
        ? [{ passId: auditPassId, ranAt: auditRunAt || '' }]
        : []

  if (refs.length === 0) return null

  const formatDate = (iso?: string) => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString(locale === 'en' ? 'en-US' : 'pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const label =
    refs.length === 1
      ? t('threads.auditBadgeSingle')
      : t('threads.auditBadgeMultiple', { count: refs.length })

  return (
    <AppPopover
      title={t('threads.auditPopoverTitle')}
      description={t('threads.auditPopoverDesc')}
      className="w-80 sm:w-96"
      trigger={
        <button
          type="button"
          className="border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-normal transition-colors cursor-pointer"
        >
          <History className="size-3 shrink-0" />
          <span>{label}</span>
          <ChevronDown className="size-3 shrink-0 opacity-70" />
        </button>
      }
    >
      <ul className="space-y-1.5">
        {refs.map((ref, idx) => {
          const dateText = formatDate(ref.ranAt)
          return (
            <li
              key={`${ref.passId}-${idx}`}
              className="bg-surface/60 flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs"
            >
              <span className="text-foreground font-medium">
                {getAuditPassLabel(ref.passId, locale,kind)}
              </span>
              {dateText && (
                <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-xs">
                  <Clock className="size-3 shrink-0" />
                  {dateText}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </AppPopover>
  )
}
