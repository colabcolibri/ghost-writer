import {
  BookOpen,
  Check,
  Copy,
  Expand,
  Image as ImageIcon,
  Layers,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  Button,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useI18n } from '@/i18n'
import type {
  BookAsset,
  BookChapter,
  BookIllustration,
  CharacterProfile,
  IllustrationStatus,
} from '@/types/book'
import {
  formatPlacementLabel,
  ILLUSTRATION_STATUS_META,
} from './illustration-meta'

interface IllustrationCardProps {
  item: BookIllustration
  index: number
  chapter?: BookChapter
  asset?: BookAsset
  linkedChars: CharacterProfile[]
  copied: boolean
  onOpenChapter?: (chapterId: string) => void
  onOpenLightbox: (url: string, title: string) => void
  onOpenRefs: (item: BookIllustration) => void
  onChangeStatus: (item: BookIllustration, status: IllustrationStatus) => void
  onCopyBriefing: (item: BookIllustration) => void
  onEdit: (item: BookIllustration) => void
  onDelete: (item: BookIllustration) => void
}

export function IllustrationCard({
  item,
  index,
  chapter,
  asset,
  linkedChars,
  copied,
  onOpenChapter,
  onOpenLightbox,
  onOpenRefs,
  onChangeStatus,
  onCopyBriefing,
  onEdit,
  onDelete,
}: IllustrationCardProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'

  const statusMeta =
    ILLUSTRATION_STATUS_META[item.status] ?? ILLUSTRATION_STATUS_META.planejada
  const itemRefs = item.referenceFiles ?? []
  const sceneNumber = String(index + 1).padStart(2, '0')
  const placementLabel = formatPlacementLabel(item.placement, isEn)
  const displayTitle =
    item.title?.trim() ||
    (isEn ? `Untitled illustration #${sceneNumber}` : `Ilustração #${sceneNumber}`)

  return (
    <Card className="editorial-sheet group flex flex-col justify-between overflow-hidden transition-all hover:border-primary/40">
      {/* Main Content */}
      <div className="flex items-start gap-4 p-4">
        {/* Compact Thumbnail */}
        <div className="w-[84px] shrink-0">
          {asset ? (
            <button
              type="button"
              onClick={() => onOpenLightbox(asset.url, displayTitle)}
              className="group/img bg-muted/20 relative block aspect-[3/4] w-full overflow-hidden rounded-lg border cursor-pointer"
              title={t('illustrations.expand')}
            >
              <img
                src={asset.url}
                alt={displayTitle}
                className="h-full w-full object-cover transition-transform duration-300 group-hover/img:scale-[1.04]"
              />
              <span className="bg-background/85 text-foreground absolute top-1.5 left-1.5 rounded px-1 py-0.5 font-mono text-[10px] font-semibold shadow-xs">
                #{sceneNumber}
              </span>
              <span className="bg-background/85 text-foreground absolute right-1.5 bottom-1.5 rounded p-1 opacity-0 shadow-xs transition-opacity group-hover/img:opacity-100">
                <Expand className="size-3" />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="bg-muted/25 hover:bg-muted/45 hover:border-primary/40 flex aspect-[3/4] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed p-2 text-center transition-colors cursor-pointer"
              title={t('common.edit')}
            >
              <span className="text-muted-foreground font-mono text-[11px] font-semibold">
                #{sceneNumber}
              </span>
              <ImageIcon className="text-muted-foreground/60 size-4" />
              <span className="text-muted-foreground/80 font-mono text-[10px]">
                {item.aspectRatio || '3:4'}
              </span>
            </button>
          )}
        </div>

        {/* Details Column */}
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Meta row: Chapter + Placement + Aspect */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
            {chapter && (
              <button
                type="button"
                onClick={() => onOpenChapter?.(chapter.id)}
                className="text-primary inline-flex max-w-full min-w-0 items-center gap-1 font-medium hover:underline cursor-pointer"
                title={chapter.title}
              >
                <BookOpen className="size-3 shrink-0" />
                <span className="truncate">{chapter.title}</span>
              </button>
            )}
            {placementLabel && (
              <span className="bg-muted/60 text-muted-foreground rounded px-1.5 py-0.5 text-[10px] font-medium">
                {placementLabel}
              </span>
            )}
            {asset && (
              <span className="text-muted-foreground/75 font-mono text-[10px]">
                {item.aspectRatio || '3:4'}
              </span>
            )}
          </div>

          {/* Title */}
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="hover:text-primary block w-full text-left transition-colors cursor-pointer"
          >
            <h3 className="font-serif text-[15px] leading-snug font-semibold line-clamp-2">
              {displayTitle}
            </h3>
          </button>

          {/* Description */}
          {item.description?.trim() ? (
            <p className="text-muted-foreground text-xs leading-relaxed line-clamp-2">
              {item.description}
            </p>
          ) : (
            <p className="text-muted-foreground/60 text-xs italic">
              {isEn
                ? 'No scene description yet — click to add details.'
                : 'Sem descrição da cena — clique para detalhar.'}
            </p>
          )}

          {/* Characters, Refs & Prompt badges */}
          {(linkedChars.length > 0 || itemRefs.length > 0 || item.promptNotes?.trim()) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {linkedChars.map((ch) => (
                <span
                  key={ch.id}
                  className="bg-muted/45 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px]"
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ch.color || '#8c6b4f' }}
                  />
                  {ch.name}
                </span>
              ))}
              {itemRefs.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenRefs(item)}
                  title={t('illustrations.viewReferencesTitle')}
                  className="bg-background hover:bg-accent text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors cursor-pointer"
                >
                  <Layers className="size-3" />
                  {itemRefs.length} refs
                </button>
              )}
              {item.promptNotes?.trim() && (
                <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium">
                  <Sparkles className="size-2.5" />
                  Prompt
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Clean Footer Toolbar — single status control + crisp actions */}
      <div className="bg-muted/20 flex items-center justify-between gap-2 border-t px-3.5 py-2">
        <Select
          value={item.status || 'planejada'}
          onValueChange={(v) => onChangeStatus(item, v as IllustrationStatus)}
        >
          <SelectTrigger className="bg-background h-7 w-auto min-w-[124px] gap-1.5 rounded-lg px-2.5 text-xs">
            <span className={`size-1.5 shrink-0 rounded-full ${statusMeta.dotClass}`} />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(ILLUSTRATION_STATUS_META).map(([key, metaItem]) => (
              <SelectItem key={key} value={key}>
                <span className="inline-flex items-center gap-1.5">
                  <span className={`size-1.5 rounded-full ${metaItem.dotClass}`} />
                  {t(metaItem.labelKey)}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground h-7 gap-1.5 px-2 text-xs"
            onClick={() => onCopyBriefing(item)}
            title={t('illustrations.copyBriefTitle')}
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Copy className="size-3.5" />
            )}
            <span>{copied ? t('illustrations.copiedBrief') : t('illustrations.copyBrief')}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground size-7"
            onClick={() => onEdit(item)}
            title={t('illustrations.editTitle')}
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive size-7"
            onClick={() => onDelete(item)}
            title={t('illustrations.deleteTitle')}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    </Card>
  )
}
