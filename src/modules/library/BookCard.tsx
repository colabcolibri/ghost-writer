import { ArrowRight, ChevronLeft, ChevronRight, Ellipsis, FolderMinus, Layers, Trash2 } from 'lucide-react'
import { CommandMenu } from '@ghost/ui/base'
import { Button, Progress } from '@/components'
import { useI18n } from '@/i18n'
import { formatNumber, formatRelativeDate, pluralize } from '@/lib/text-metrics'
import type { BookSummary } from '@/types/book'

interface Props {
  book: BookSummary
  label?: string
  onOpen: () => void
  onDelete: () => void
  onGroup: () => void
  onMoveEarlier?: () => void
  onMoveLater?: () => void
}

export function BookCard({ book, label, onOpen, onDelete, onGroup, onMoveEarlier, onMoveLater }: Props) {
  const { t, locale } = useI18n()
  const progress = book.targetWords > 0 ? Math.min(100, Math.round(100 * book.totalWords / book.targetWords)) : null
  const total = formatNumber(book.totalWords, locale)
  const tone = Array.from(book.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4
  const nonfiction = book.bookKind === 'nonfiction'
  return (
    <article className="volume group">
      <div className="flex items-start gap-4">
        <div className="volume-spine" data-tone={tone} aria-hidden="true">
          <span>{book.title.slice(0, 1)}</span>
          <svg viewBox="0 0 80 50" fill="none" stroke="currentColor">
            {Array.from({ length: 10 }, (_, n) =>
              <path key={n} d={`M-12 ${10+n*4} Q20 ${42+n*3} 46 ${18+n*4} T96 ${9+n*3}`} />)}
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-muted-foreground flex items-center justify-between gap-1 text-xs">
            <span className="truncate">{book.format==='interactive' ? (locale==='en'?'Gamebook':'Livro-jogo') + (label?' · '+label:'') : label || t(nonfiction ? 'library.nonfiction' : 'library.fiction')}</span>
            <CommandMenu title={book.title} trigger={
              <Button size="icon" variant="ghost" className="relative z-10 size-8" aria-label={t('library.actions', { title: book.title })}>
                <Ellipsis />
              </Button>
            } sections={[{ items: [
              onMoveEarlier && { label: t('collections.moveEarlier'), icon: <ChevronLeft />, run: onMoveEarlier },
              onMoveLater && { label: t('collections.moveLater'), icon: <ChevronRight />, run: onMoveLater },
              { label: t(label ? 'collections.detachBook' : 'collections.groupIntoCollection'),
                icon: label ? <FolderMinus /> : <Layers />, run: onGroup },
            ] }, { items: [{ label: t('common.delete'), icon: <Trash2 />, run: onDelete }] }]} />
          </div>
          <h3 className="font-serif text-2xl leading-tight font-medium">
            <button type="button" className="volume-link text-left" onClick={onOpen} title={book.title}>
              <span className="line-clamp-2">{book.title}</span>
            </button>
          </h3>
          <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">{book.author || book.subtitle}</p>
        </div>
      </div>
      {(book.subtitle && book.author || book.description) &&
        <p className="text-muted-foreground line-clamp-2 text-sm">{book.subtitle && book.author ? book.subtitle : book.description}</p>}
      <div className="mt-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs tabular-nums">
          <span>{progress === null ? t('library.wordsOnly', { total }) :
            t('library.wordsOfTarget', { total, target: formatNumber(book.targetWords, locale) })}</span>
          {progress !== null && <span>{progress}%</span>}
        </div>
        {progress !== null && <Progress value={progress} aria-label={t('library.fieldTargetWords')} className="h-1" />}
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span>{book.format==='interactive'?pluralize(book.passageCount??0,locale==='en'?'passage':'passagem',locale==='en'?'passages':'passagens',locale):pluralize(book.chapterCount, t('library.chapterSingular'), t('library.chaptersCount'), locale)}</span>
        </div>
        <div className="text-muted-foreground flex items-center gap-2 border-t pt-3 text-xs">
          {t('library.updatedAt', { date: formatRelativeDate(book.updatedAt, locale) })}
          <ArrowRight className="ml-auto size-4 shrink-0" />
        </div>
      </div>
    </article>
  )
}
