import { Clock, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { Badge } from '@/components'
import { useI18n } from '@/i18n'
import type { ThreadWorkStatusSummary } from './agent-work-status'
export function WorkStatusBadge({ status, runningSubtasks }: ThreadWorkStatusSummary) {
  const { t } = useI18n()
  if (status === 'idle') return null
  if (status === 'running') {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-sky-500/35 bg-sky-500/10 px-1.5 py-0 text-xs font-medium text-sky-600 dark:text-sky-400"
      >
        <Loader2 className="size-2.5 animate-spin" />
        {runningSubtasks > 0
          ? t('agent.workStatusRunningWithSubtasks', { count: runningSubtasks })
          : t('agent.workStatusRunning')}
      </Badge>
    )
  }
  if (status === 'pending') {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-amber-500/35 bg-amber-500/10 px-1.5 py-0 text-xs font-medium text-amber-600 dark:text-amber-400"
      >
        <Clock className="size-2.5" />
        {t('agent.workStatusPending')}
      </Badge>
    )
  }
  if (status === 'error') {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-rose-500/35 bg-rose-500/10 px-1.5 py-0 text-xs font-medium text-rose-600 dark:text-rose-400"
      >
        <AlertCircle className="size-2.5" />
        {t('agent.workStatusError')}
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="gap-1 border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0 text-xs font-medium text-emerald-600 dark:text-emerald-400"
    >
      <CheckCircle2 className="size-2.5" />
      {t('agent.workStatusDone')}
    </Badge>
  )
}
