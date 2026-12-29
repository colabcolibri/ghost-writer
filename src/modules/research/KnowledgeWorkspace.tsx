import type { ComponentProps } from 'react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { LibraryTarget } from '@/lib/library-target'
import { BookKnowledgeSection } from '../overview/BookKnowledgeSection'
import { ResearchPanel } from './ResearchPanel'

type ResearchProps = ComponentProps<typeof ResearchPanel>
type Props = Omit<ResearchProps, 'bookId' | 'sources' | 'chapters'> & {
  target: LibraryTarget
  chapters?: ResearchProps['chapters']
  view: string
  change: (view: string) => void
}

export function KnowledgeWorkspace({ target, view, change, chapters = [], ...research }: Props) {
  const en = useI18n().locale === 'en'
  const id = typeof target === 'string' ? target : target.collectionId
  const views = {
    materials: en ? 'Materials' : 'Materiais',
    research: en ? 'Research' : 'Pesquisas',
    sources: en ? 'Sources' : 'Fontes',
  }
  return (
    <>
      <div className="flex flex-wrap gap-1">
        {Object.entries(views).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={view === key ? 'secondary' : 'ghost'}
            aria-pressed={view === key}
            onClick={() => change(key)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div hidden={view !== 'materials'}>
        <BookKnowledgeSection key={id} bookId={target} />
      </div>
      {view !== 'materials' && (
        <ResearchPanel
          key={id + view}
          bookId={target}
          chapters={chapters}
          {...research}
          sources={view === 'sources'}
        />
      )}
    </>
  )
}
