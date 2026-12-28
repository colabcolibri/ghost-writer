import { CommandMenu } from '@ghost/ui/base'
import { ArrowLeft, ChevronDown, ListChecks, Activity, History } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'

export type AgentView = 'chat' | 'tasks' | 'activity' | 'history'
interface Props {
  view: AgentView
  select: (id: AgentView) => void
  count: number
}

export function CoauthorNavigation({ view, select, count }: Props) {
  const { t, locale } = useI18n()
  const en = locale === 'en'
  if (view !== 'chat') {
    return (
      <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => select('chat')}>
        <ArrowLeft />
        {en ? 'Back' : 'Voltar'}
      </Button>
    )
  }
  return (
    <CommandMenu
      align="start"
      trigger={
        <Button size="sm" variant="ghost" className="h-8 gap-1 px-1.5 text-xs">
          {en ? 'Conversations' : 'Conversas'}
          {count > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-primary-foreground">{count}</span>
          )}
          <ChevronDown />
        </Button>
      }
      sections={[
        { items: [{ label: t('agent.savedThreads'), icon: <History />, run: () => select('history') }] },
        {
          title: en ? 'Current conversation' : 'Nesta conversa',
          items: [
            {
              label: en ? 'Background tasks' : 'Tarefas em segundo plano',
              icon: <ListChecks />,
              hint: en ? 'Check progress and results' : 'Ver andamento e resultados',
              trailing: count || undefined,
              run: () => select('tasks'),
            },
            {
              label: en ? 'Tools used' : 'Ferramentas usadas',
              icon: <Activity />,
              hint: en ? 'See what the Coauthor did' : 'Conferir as ações do Coautor',
              run: () => select('activity'),
            },
          ],
        },
      ]}
    />
  )
}
