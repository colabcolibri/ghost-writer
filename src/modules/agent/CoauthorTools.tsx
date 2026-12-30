import {ConnectionsDialog} from '@/modules/mcp/Connections'
import { lazy, Suspense, useState } from 'react'
import { CommandMenu } from '@ghost/ui/base'
import { BookOpen, ChevronDown, Eye, EyeOff, NotebookPen, Plug } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
const Workshop = lazy(() => import('./CoauthorWorkshop'))
export type SkillChoice = { slug: string; name: string }
export type WorkshopProps = {
  bookId: string
  draftNote?: string
  chapterId?: string
  onChoose?: (skill: SkillChoice) => void
}
type ContextMenu = {
  book: string
  section?: string
  enabled: boolean
  toggle: () => void
}

function ContextPicker({ context, customize, connections }: {connections:()=>void} & { context: ContextMenu; customize: () => void }) {
  const { t, locale } = useI18n()
  const en = locale === 'en'
  const { book, section, enabled, toggle } = context
  const label = enabled ? section || book : en ? 'Paused' : 'Pausado'
  const title = enabled ? [book, section].filter(Boolean).join(' · ') : t('agent.contextPaused')
  return (
    <CommandMenu
      align="start"
      title={book}
      description={enabled ? section : t('agent.contextPaused')}
      trigger={
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className={`h-7 max-w-[min(44cqw,14rem)] gap-1 rounded-full px-2 text-xs ${enabled ? 'bg-muted/70 text-muted-foreground' : 'bg-amber-500/10 text-amber-800 dark:text-amber-300'}`}
          title={title}
          aria-label={(en ? 'Context' : 'Contexto') + ' · ' + title}
        >
          {enabled ? <BookOpen className="size-3.5" /> : <EyeOff className="size-3.5" />}
          <span className="truncate">{label}</span>
          <ChevronDown className="size-3" />
        </Button>
      }
      sections={[
        {
          items: [
            {
              label: t('workshop.tools'),
              hint: t('workshop.title'),
              icon: <NotebookPen />,
              run: customize,
            },
            {
              label: en ? 'MCP connections' : 'Conexões MCP',
              icon: <Plug />,
              run: connections,
            },
            {
              label: enabled
                ? en
                  ? 'Pause book context'
                  : 'Pausar contexto do livro'
                : en
                  ? 'Resume book context'
                  : 'Retomar contexto do livro',
              icon: enabled ? <EyeOff /> : <Eye />,
              run: toggle,
            },
          ],
        },
      ]}
    />
  )
}

export function CoauthorTools({ contextMenu, ...props }: WorkshopProps & { contextMenu?: ContextMenu }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [mcp, setMcp] = useState(false)
  return (
    <>
      {contextMenu ? (
        <ContextPicker connections={()=>setMcp(true)} context={contextMenu} customize={() => setOpen(true)} />
      ) : (
        <Button
          size="sm"
          variant="ghost"
          title={t('workshop.title')}
          aria-label={t('workshop.title')}
          onClick={() => setOpen(true)}
        >
          <NotebookPen />
          {t('workshop.tools')}
        </Button>
      )}
      {mcp && <ConnectionsDialog bookId={props.bookId} close={()=>setMcp(false)}/>}
      {open && (
        <Suspense fallback={<span role="status">{t('common.loading')}</span>}>
          <Workshop
            {...props}
            key={JSON.stringify([props.bookId, props.chapterId])}
            close={() => setOpen(false)}
          />
        </Suspense>
      )}
    </>
  )
}
