import { CommandMenu } from '@ghost/ui/base'
import { Ellipsis, MessagesSquare, ListChecks, Activity, History } from 'lucide-react'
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
  const { t, locale } = useI18n()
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
      {action(links[0])}
      {(count > 0 || view === 'tasks') && action(links[1])}
      {children}
      {action(links[3])}
      <CommandMenu
        title={t('agent.drawerTitle')}
        trigger={
          <Button
            size="icon"
            className="size-8"
            variant={view === 'activity' ? 'secondary' : 'ghost'}
            aria-label={locale === 'en' ? 'More options' : 'Mais opções'}
          >
            <Ellipsis />
          </Button>
        }
        sections={[
          {
            items: links
              .slice(1, 3)
              .filter(([id]) => id !== 'tasks' || (!count && view !== 'tasks'))
              .map(([id, Icon, label]) => ({ label, icon: <Icon />, run: () => select(id) })),
          },
        ]}
      />
    </nav>
  )
}
