import { CommandMenu } from '@ghost/ui/base'
import {
  BookOpen,
  BookImage,
  Check,
  ChevronDown,
  ExternalLink,
  FolderOpen,
  History,
  Layers,
  Settings2,
} from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { OverviewTarget } from '@/modules/overview/BookOverviewView'
import type { BookSummary } from '@/types/book'

interface Props {
  books: BookSummary[]
  bookId: string
  title: string
  onSwitch: (id: string) => void
  onOverview: (target: OverviewTarget) => void
  onHistory: () => void
  onReader: () => void
}

export function BookMenu({ books, bookId, title, onSwitch, onOverview, onHistory, onReader }: Props) {
  const { t,locale } = useI18n()
  const current = books.find((book) => book.id === bookId)
  const game=current?.format==='interactive'
  const volumes = current?.collectionId
    ? books
        .filter((book) => book.collectionId === current.collectionId)
        .sort((a, b) => (a.tomeNumber ?? 0) - (b.tomeNumber ?? 0))
    : []
  const Icon = volumes.length ? Layers : BookOpen
  return (
    <CommandMenu
      align="start"
      title={title}
      description={current?.collectionTitle}
      trigger={
        <Button
          variant="ghost"
          size="sm"
          title={title}
          aria-label={t('app.bookMenu') + ' · ' + title}
          className="h-8 min-w-0 shrink gap-1.5 px-1 sm:px-2"
        >
          <Icon className="text-primary shrink-0" />
          <span className="hidden truncate font-serif text-base font-semibold sm:block">{title}</span>
          <ChevronDown className="size-3 shrink-0" />
        </Button>
      }
      sections={[
        {
          items: [
            ...(game?[{label:locale==='en'?'Gamebook':'Livro-jogo',icon:<BookOpen/>,run:()=>onOverview('narrative')}]:[
            { label: t('desk.organize'), icon: <Layers />, run: () => onOverview('story-map') },
            { label: t('desk.title'), icon: <BookOpen />, run: () => onOverview('review') }]),
            { label: t('knowledge.tabLabel'), icon: <FolderOpen />, run: () => onOverview('knowledge') },
            {
              label: t('overview.configureBook'),
              icon: <Settings2 />,
              run: () => onOverview('general'),
            },
            { label: game ? (locale==='en'?'Project history':'Histórico do projeto') : t('history.title'), icon: <History />, run: onHistory },
          ],
        },
        {
          title: t('app.readExport'),
          items: game?[]:[
            { label: t('desk.publish'), icon: <BookImage />, run: () => onOverview('publish') },
            { label: t('app.openReader'), icon: <ExternalLink />, run: onReader },
          ],
        },
        {
          title: t('app.collectionBooks'),
          items: volumes.map((book, index) => ({
            label:
              t('collections.tomeBadge', { order: book.tomeNumber ?? index + 1 }) + ' · ' + book.title,
            trailing: book.id === bookId ? <Check className="size-4 text-primary" /> : undefined,
            run: () => {
              if (book.id !== bookId) onSwitch(book.id)
            },
          })),
        },
      ]}
    />
  )
}
