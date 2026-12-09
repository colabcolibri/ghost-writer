import { BookOpen, Layers, Pencil, StickyNote, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type { BookChapter, CanonFact } from '@/types/book'
import { AuditSourceBadge } from './AuditSourceBadge'
import { getCanonCategoryVisual } from './thread-visuals'

interface CanonFactCardProps {
  fact: CanonFact
  categoryLabel: string | null
  sourceChapter?: BookChapter
  onOpenChapter: (chapterId: string) => void
  onEdit: (fact: CanonFact) => void
  onDelete: (factId: string) => void
}

export function CanonFactCard({
  fact,
  categoryLabel,
  sourceChapter,
  onOpenChapter,
  onEdit,
  onDelete,
}: CanonFactCardProps) {
  const { t } = useI18n()
  const visual = getCanonCategoryVisual(fact.category)

  return (
    <Card
      className={`editorial-sheet flex h-full flex-col overflow-hidden border-l-4 ${visual.accentBorderClass}`}
    >
      <CardContent className="flex flex-1 flex-col gap-3.5 p-5">
        {/* Top bar: semantic badges + actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryLabel && (
              <Badge
                variant="outline"
                className={`text-xs font-medium capitalize ${visual.badgeClass}`}
              >
                {categoryLabel}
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

        {/* Footer: clickable source chapter */}
        {sourceChapter && (
          <div className="mt-auto border-t pt-2.5">
            <button
              type="button"
              onClick={() => onOpenChapter(sourceChapter.id)}
              className="text-primary hover:bg-accent/50 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer"
            >
              <BookOpen className="size-3.5 shrink-0" />
              <span>{t('threads.canonSourcePrefix')}</span>
              <span className="truncate">{sourceChapter.title}</span>
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
