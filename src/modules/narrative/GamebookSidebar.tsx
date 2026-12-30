import { BookOpen, Feather, GitBranch, Image, NotebookPen, Users, ChevronDown } from 'lucide-react'
import { Button, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { useState } from 'react'
import { SceneSlot } from './SceneDock'
type Props = {
  title: string
  adaptedFrom?: string
  artwork: string
  cast: string
  threads: string
  active: string
  studio: () => void
  characters: () => void
  coherence: () => void
  illustrations: () => void
  knowledge: () => void
  agents: () => void
}
export function GamebookSidebar(props: Props) {
  const { t, locale } = useI18n()
  const en = locale === 'en'
  const [expanded, toggle] = useState(false)
  const resources = en ? 'Book resources' : 'Recursos da obra'
  const writing = props.active === 'narrative'
  const links = [
    ['characters', props.cast, Users, props.characters],
    ['threads', props.threads, GitBranch, props.coherence],
    ['illustrations', props.artwork, Image, props.illustrations],
    ['knowledge', t('knowledge.tabLabel'), BookOpen, props.knowledge],
    ['agents', t('overview.agentsTitle'), NotebookPen, props.agents],
  ] as const
  return (
    <div className="desk-library game-library flex h-full flex-col p-3">
      <button className="library-heading shrink-0" onClick={props.studio}>
        <span className="book-spine">
          <GitBranch className="size-5" />
        </span>
        <span className="min-w-0">
          <strong className="line-clamp-2 font-serif leading-tight">{props.title}</strong>
          <span className="text-xs text-muted-foreground">{en ? 'Gamebook' : 'Livro-jogo'}</span>
        </span>
      </button>
      <Button
        className="studio-home mb-2 shrink-0 justify-start"
        variant={writing ? 'secondary' : 'ghost'}
        onClick={props.studio}
      >
        <Feather />
        {en ? 'Writing studio' : 'Estúdio de escrita'}
      </Button>
      {writing && <SceneSlot />}
      <div className="game-resources min-h-0 flex flex-col border-t" data-expanded={expanded}>
        <button
          type="button"
          className="resources-toggle flex items-center justify-between cursor-pointer px-2 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          {resources}
          <ChevronDown className="size-4" />
        </button>
        <p className="resources-title px-2 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {resources}
        </p>
        <ScrollArea className="resource-links min-h-0">
          {links.map(([key, label, Icon, action]) => (
            <Button
              key={key}
              className="w-full justify-start"
              variant={key === props.active ? 'secondary' : 'ghost'}
              onClick={action}
            >
              <Icon />
              <span className="truncate">{label}</span>
            </Button>
          ))}
          {props.adaptedFrom && (
            <p className="break-all px-3 text-xs text-muted-foreground">
              {en ? 'Adapted from · ' : 'Adaptado de · '}
              {props.adaptedFrom}
            </p>
          )}
        </ScrollArea>
      </div>
    </div>
  )
}
