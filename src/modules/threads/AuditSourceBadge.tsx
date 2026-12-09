import { Clock } from 'lucide-react'
import { Badge } from '@/components'
import { useI18n } from '@/i18n'
import { getAuditPassLabel } from '@/lib/audit-prompts'

interface AuditSourceBadgeProps {
  auditPassId?: string
  auditRunAt?: string
}

export function AuditSourceBadge({ auditPassId, auditRunAt }: AuditSourceBadgeProps) {
  const { t, locale } = useI18n()
  if (!auditPassId) return null

  const formattedDate = (() => {
    if (!auditRunAt) return ''
    const d = new Date(auditRunAt)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString(locale === 'en' ? 'en-US' : 'pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  })()

  return (
    <Badge variant="outline" className="text-muted-foreground gap-1 text-xs font-normal">
      <Clock className="size-3 shrink-0" />
      {t('threads.issueAuditSource', {
        pass: getAuditPassLabel(auditPassId, locale),
      })}
      {formattedDate ? ` · ${formattedDate}` : ''}
    </Badge>
  )
}
