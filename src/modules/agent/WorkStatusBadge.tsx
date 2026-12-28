import { Clock, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { Badge } from '@/components'
import { useI18n } from '@/i18n'
import type { ThreadWorkStatusSummary } from './agent-work-status'

const indicators = {
  running: {
    icon: Loader2,
    key: 'agent.workStatusRunning',
    dot: 'bg-sky-600',
    badge: 'border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-400',
  },
  pending: {
    icon: Clock,
    key: 'agent.workStatusPending',
    dot: 'bg-amber-600',
    badge: 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  },
  error: {
    icon: AlertCircle,
    key: 'agent.workStatusError',
    dot: 'bg-rose-600',
    badge: 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400',
  },
  done: {
    icon: CheckCircle2,
    key: 'agent.workStatusDone',
    dot: '',
    badge: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  },
} as const

export function WorkStatusBadge({
  status,
  runningSubtasks,
  compact,
}: ThreadWorkStatusSummary & { compact?: boolean }) {
  const { t } = useI18n()
  if (status === 'idle' || (compact && status === 'done')) return null
  const { icon: Icon, key, dot, badge } = indicators[status]
  const label =
    status === 'running' && runningSubtasks > 0
      ? t('agent.workStatusRunningWithSubtasks', { count: runningSubtasks })
      : t(key)
  const icon = <Icon className={status === 'running' ? 'size-3 motion-safe:animate-spin' : 'size-3'} />

  if (compact)
    return (
      <span
        role="status"
        title={label}
        className={`absolute -bottom-0.5 -right-0.5 rounded-full p-0.5 text-white ring-1 ring-background ${dot}`}
      >
        {icon}
        <span className="sr-only">{label}</span>
      </span>
    )
  return (
    <Badge variant="outline" className={`gap-1 px-1.5 py-0 text-xs font-medium ${badge}`}>
      {icon}
      {label}
    </Badge>
  )
}
