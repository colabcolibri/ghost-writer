import { MessagesSquare, ListChecks, Activity, History } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { ReactNode } from 'react'

export type AgentView = 'chat' | 'tasks' | 'activity' | 'history'
interface Props {
  view: AgentView
  select: (id: AgentView) => void
  count: number
  children: ReactNode
}

export function CoauthorNavigation({ view, select, count, children }: Props) {
  const { t } = useI18n()
  const links = [
    ['chat', MessagesSquare, t('workshop.conversation')],
    ['tasks', ListChecks, t('workshop.jobs') + (count ? ' · ' + count : '')],
    ['activity', Activity, t('workshop.activity')],
    ['history', History, t('agent.savedThreads')],
  ] as const
  const action = ([id, Icon, label]: (typeof links)[number]) => {
    const compact = id === 'activity' || id === 'history'
    return (
      <Button
        key={id}
        size={compact ? 'icon' : 'sm'}
        title={label}
        aria-label={label}
        variant={view === id ? 'secondary' : 'ghost'}
        className={compact ? 'size-8' : 'h-8 flex-1 px-2 text-xs'}
        aria-pressed={view === id}
        onClick={() => select(id)}
      >
        <Icon aria-hidden />
        {!compact && label}
      </Button>
    )
  }
  return (
    <nav className="desk-tabs coauthor-tabs flex shrink-0 flex-wrap" aria-label={t('agent.drawerTitle')}>
      {links.slice(0, 2).map(action)}
      {children}
      {links.slice(2).map(action)}
    </nav>
  )
}
