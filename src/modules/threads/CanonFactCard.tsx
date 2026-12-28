import {locationLabel,otherVolume,visitLocation} from '@/lib/chapter-location'
import {
  BookOpen,
  FileText,
  GitBranch,
  Layers,
  Pencil,
  StickyNote,
  Tag,
  Trash2,
  Users,
} from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type { BookChapter, CanonFact, CharacterProfile, NarrativeThread } from '@/types/book'
import { AuditSourceBadge } from './AuditSourceBadge'
import { getCanonCategoryVisual } from './thread-visuals'

interface CanonFactCardProps {
  bookId:string
  fact: CanonFact
  categoryLabel: string | null
  sourceChapter?: BookChapter
  characterById?: Map<string, CharacterProfile>
  threadById?: Map<string, NarrativeThread>
  onOpenChapter: (chapterId: string) => void
  onEdit: (fact: CanonFact) => void
  onDelete: (factId: string) => void
}

export function CanonFactCard({
  bookId,
  fact,
  categoryLabel,
  sourceChapter,
  characterById,
  threadById,
  onOpenChapter,
  onEdit,
  onDelete,
}: CanonFactCardProps) {
  const { t } = useI18n()
  const visual = getCanonCategoryVisual(fact.category)

  const linkedCharacters = (fact.relatedCharacterIds || []).map((id) => ({
    id,
    name: characterById?.get(id)?.name || id,
  }))
  const linkedThreads = (fact.relatedThreadIds || []).map((id) => ({
    id,
    title: threadById?.get(id)?.title || id,
  }))
  const source={bookId:fact.sourceBookId,chapterId:fact.sourceChapterId||''}
  const hasSource=sourceChapter|| (source.chapterId && otherVolume(bookId,source))
  const hasFooter = Boolean(hasSource || fact.sourceRef)

  return (
    <Card
      className={`editorial-sheet flex h-full flex-col overflow-hidden border-l-4 ${visual.accentBorderClass} ${
        fact.status === 'superseded' ? 'opacity-70' : ''
      }`}
    >
      <CardContent className="flex flex-1 flex-col gap-3.5 p-5">
        {/* Top bar: semantic badges + actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryLabel && (
              <Badge variant="outline" className={`text-xs font-medium ${visual.badgeClass}`}>
                {categoryLabel}
              </Badge>
            )}
            {fact.status && fact.status !== 'established' && (
              <Badge
                variant="outline"
                className={
                  fact.status === 'draft'
                    ? 'border-amber-500/40 bg-amber-500/12 text-amber-800 text-xs dark:text-amber-300'
                    : 'border-muted-foreground/30 bg-muted text-muted-foreground text-xs line-through'
                }
              >
                {fact.status === 'draft'
                  ? t('threads.canonStatusDraft')
                  : t('threads.canonStatusSuperseded')}
              </Badge>
            )}
            {fact.scope === 'collection' && (
              <Badge variant="outline" className="gap-1 text-xs">
                <Layers className="size-3" />
                {t('inspector.collectionBadge')}
              </Badge>
            )}
            <AuditSourceBadge
              auditRefs={fact.auditRefs}
              auditPassId={fact.auditPassId}
              auditRunAt={fact.auditRunAt}
            />
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              title={t('common.edit')}
              onClick={() => onEdit(fact)}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive size-7"
              title={t('common.delete')}
              onClick={() => onDelete(fact.id)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Statement */}
        <p className="text-foreground font-serif text-[15px] leading-relaxed font-medium">
          {fact.statement}
        </p>

        {/* Optional continuity note / exception */}
        {fact.notes && (
          <div className="bg-surface/65 text-muted-foreground flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed">
            <StickyNote className="mt-0.5 size-3.5 shrink-0 opacity-75" />
            <span>{fact.notes}</span>
          </div>
        )}

        {/* Relations & Tags */}
        {(linkedCharacters.length > 0 || linkedThreads.length > 0 || (fact.tags && fact.tags.length > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {linkedCharacters.map((ch) => (
              <Badge
                key={`ch-${ch.id}`}
                variant="secondary"
                className="gap-1 text-xs font-normal"
              >
                <Users className="size-3 shrink-0 opacity-70" />
                {ch.name}
              </Badge>
            ))}
            {linkedThreads.map((tr) => (
              <Badge
                key={`tr-${tr.id}`}
                variant="secondary"
                className="max-w-[220px] gap-1 truncate text-xs font-normal"
                title={tr.title}
              >
                <GitBranch className="size-3 shrink-0 opacity-70" />
                <span className="truncate">{tr.title}</span>
              </Badge>
            ))}
            {(fact.tags || []).map((tag) => (
              <Badge
                key={`tag-${tag}`}
                variant="outline"
                className="text-muted-foreground gap-1 text-xs font-normal"
              >
                <Tag className="size-2.5 shrink-0 opacity-70" />
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Footer: clickable source chapter & external reference */}
        {hasFooter && (
          <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-2.5">
            {hasSource && (
              <button
                type="button"
                onClick={() => visitLocation(bookId,source,onOpenChapter)}
                className="text-primary hover:bg-accent/50 inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer"
              >
                <BookOpen className="size-3.5 shrink-0" />
                <span>{t('threads.canonSourcePrefix')}</span>
                <span className="truncate">{sourceChapter?.title || locationLabel(bookId,source)}</span>
              </button>
            )}
            {fact.sourceRef && (
              <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
                <FileText className="size-3 shrink-0 opacity-75" />
                <span>{fact.sourceRef}</span>
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
