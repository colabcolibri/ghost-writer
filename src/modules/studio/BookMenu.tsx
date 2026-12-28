import { CommandMenu } from '@ghost/ui/base'
import {
  BookOpen,
  BookImage,
  Check,
  ChevronDown,
  ExternalLink,
  FileDown,
  Globe,
  History,
  Layers,
  PanelsTopLeft,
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
  onPdf: () => void
}

export function BookMenu({
  books,
  bookId,
  title,
  onSwitch,
  onOverview,
  onHistory,
  onReader,
  onPdf,
}: Props) {
  const { t } = useI18n()
  const current = books.find((book) => book.id === bookId)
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
            { label: t('desk.title'), icon: <BookOpen />, run: () => onOverview('review') },
            {
              label: t('overview.configureBook'),
              icon: <Settings2 />,
              run: () => onOverview('general'),
            },
            { label: t('editor.configureCover'), icon: <BookImage />, run: () => onOverview('cover') },
            {
              label: t('overview.settingsTabLayout'),
              icon: <PanelsTopLeft />,
              run: () => onOverview('layout'),
            },
            { label: t('history.title'), icon: <History />, run: onHistory },
          ],
        },
        {
          title: t('app.readExport'),
          items: [
            { label: t('app.openReader'), icon: <ExternalLink />, run: onReader },
            { label: t('overview.exportPdf'), icon: <FileDown />, run: onPdf },
            { label: t('overview.exportWebReader'), icon: <Globe />, run: () => onOverview('reader') },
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
