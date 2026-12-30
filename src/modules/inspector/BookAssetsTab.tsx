import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Expand, ImagePlus, Plus, Trash2, Upload } from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppImageLightbox,
  Badge,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useI18n } from '@/i18n'
import { useLiveSync } from '@/hooks/use-live-sync'
import { bookRepository } from '@/lib/book-repository'
import { buildImageUsageMap, getIllustrationModeLabel } from '@/lib/image-usage'
import { formatImageMarkdown, type IllustrationMode, type IllustrationSize } from '@/lib/markdown-utils'
import { cn } from '@ghost/ui/base'
import type { BookAsset, BookChapter } from '@/types/book'

export type AssetSection = 'assets' | 'references'

interface BookAssetsTabProps {
  bookId: string
  chapters: BookChapter[]
  chaptersContent: Record<string, string>
  hasActiveChapter: boolean
  section: AssetSection
  layout?: 'compact' | 'grid'
  onSectionChange: (section: AssetSection) => void
  onInsertMarkdown: (snippet: string) => void
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

type UsageFilter = 'all' | 'used' | 'unused'

export function BookAssetsTab({
  bookId,
  chapters,
  chaptersContent,
  hasActiveChapter,
  section,
  layout = 'compact',
  onSectionChange,
  onInsertMarkdown,
  onJumpToLocation,
}: BookAssetsTabProps) {
  const { t: labelText } = useI18n()
  const isGrid = layout === 'grid'
  const { t } = useI18n()
  const [usageFilter, setUsageFilter] = useState<UsageFilter>('all')
  const [refSearch, setRefSearch] = useState('')
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [references, setReferences] = useState<BookAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  const [insertTarget, setInsertTarget] = useState<BookAsset | null>(null)
  const [caption, setCaption] = useState('')
  const [mode, setMode] = useState<IllustrationMode>('inline')
  const [size, setSize] = useState<IllustrationSize | 'custom'>('md')
  const [customSizeInput, setCustomSizeInput] = useState('45%')
  const [lightboxAsset, setLightboxAsset] = useState<BookAsset | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BookAsset | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const refreshAll = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const [assetList, refList] = await Promise.all([
          bookRepository.listAssets(bookId),
          bookRepository.listReferences(bookId),
        ])
        setAssets(assetList)
        setReferences(refList)
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [bookId],
  )

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  useLiveSync(['assets'], () => {
    void refreshAll(true)
  })

  const assetsWithUsage = useMemo(
    () => buildImageUsageMap(assets, chapters, chaptersContent),
    [assets, chapters, chaptersContent],
  )

  const usedCount = useMemo(
    () => assetsWithUsage.filter((a) => a.usages.length > 0).length,
    [assetsWithUsage],
  )
  const unusedCount = assetsWithUsage.length - usedCount

  const filteredAssets = useMemo(() => {
    if (usageFilter === 'used') return assetsWithUsage.filter((a) => a.usages.length > 0)
    if (usageFilter === 'unused') return assetsWithUsage.filter((a) => a.usages.length === 0)
    return assetsWithUsage
  }, [assetsWithUsage, usageFilter])

  const filteredReferences = useMemo(() => {
    const q = refSearch.trim().toLowerCase()
    if (!q) return references
    return references.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.category && r.category.toLowerCase().includes(q)),
    )
  }, [references, refSearch])

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploading(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Falha ao ler arquivo'))
        reader.readAsDataURL(file)
      })
      if (section === 'assets') {
        await bookRepository.uploadAsset(bookId, file.name, dataUrl)
      } else {
        await bookRepository.uploadReference(bookId, file.name, dataUrl)
      }
      await refreshAll(true)
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(item: BookAsset) {
    if (section === 'assets') {
      await bookRepository.deleteAsset(bookId, item.name)
    } else {
      await bookRepository.deleteReference(bookId, item.name)
    }
    await refreshAll(true)
  }

  function openInsertDialog(asset: BookAsset) {
    setInsertTarget(asset)
    setCaption('')
    setMode('inline')
    setSize('md')
  }

  function handleConfirmInsert(event: React.FormEvent) {
    event.preventDefault()
    if (!insertTarget) return
    const chosenSize = size === 'custom' ? customSizeInput : size
    const markdown = formatImageMarkdown(insertTarget.name, caption, mode, chosenSize)
    onInsertMarkdown(markdown)
    setInsertTarget(null)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-border/50 space-y-2 border-b px-3 py-2.5">
        <div className="bg-muted flex h-8 items-center rounded-md p-0.5">
          <button
            type="button"
            onClick={() => onSectionChange('assets')}
            className={cn(
              'h-7 flex-1 rounded-sm text-xs font-medium transition-colors cursor-pointer',
              section === 'assets'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t('assets.tabBook')} ({assets.length})
          </button>
          <button
            type="button"
            onClick={() => onSectionChange('references')}
            className={cn(
              'h-7 flex-1 rounded-sm text-xs font-medium transition-colors cursor-pointer',
              section === 'references'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t('assets.tabReferences')} ({references.length})
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          {section === 'assets' ? (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: `${t('assets.filterAll')} (${assets.length})` },
                  { id: 'used', label: `${t('assets.filterUsed')} (${usedCount})` },
                  { id: 'unused', label: `${t('assets.filterUnused')} (${unusedCount})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setUsageFilter(pill.id)}
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs transition-colors cursor-pointer',
                    usageFilter === pill.id
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-muted-foreground text-xs">{t('assets.referencesNote')}</span>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
            className="hidden"
            onChange={(e) => void handleFileSelect(e)}
          />
          <Button
            variant="ghost"
            size="sm"
            className="h-7 shrink-0 px-2 text-xs"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-3.5" />
            {uploading ? t('assets.uploading') : t('assets.upload')}
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 p-3">
        {loading ? (
          <p className="text-muted-foreground py-8 text-center text-xs">{t('assets.loading')}</p>
        ) : section === 'assets' ? (
          filteredAssets.length === 0 ? (
            <div className="space-y-3 py-8 text-center">
              <ImagePlus className="text-muted-foreground mx-auto size-8 opacity-60" />
              <p className="text-muted-foreground text-xs">
                {t('assets.emptyFiltered')}
              </p>
            </div>
          ) : (
            <div
              className={
                isGrid
                  ? 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3'
                  : 'space-y-3'
              }
            >
              {filteredAssets.map(({ asset, usages }) => {
                const isUsed = usages.length > 0
                return (
                  <div key={asset.name} className="bg-card flex flex-col justify-between space-y-2.5 rounded-xl border p-3">
                    <button
                      type="button"
                      onClick={() => setLightboxAsset(asset)}
                      className="bg-muted/40 group relative block w-full overflow-hidden rounded-lg border cursor-pointer"
                      title={labelText('labels.enlargeImage')}
                    >
                      <img
                        src={asset.url}
                        alt={asset.name}
                        className={cn(
                          'w-full object-contain',
                          isGrid ? 'h-52' : 'h-32',
                        )}
                      />
                      <span className="bg-background/85 text-foreground absolute right-1.5 bottom-1.5 rounded p-1 opacity-0 shadow-xs transition-opacity group-hover:opacity-100">
                        <Expand className="size-3.5" />
                      </span>
                    </button>

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium" title={asset.name}>
                          {asset.name}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <Badge variant={isUsed ? 'default' : 'outline'}>
                            {isUsed ? `Em uso (${usages.length})` : 'Não usada no livro'}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {hasActiveChapter && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => openInsertDialog(asset)}
                          >
                            <Plus className="size-3" />
                            {labelText('labels.insert')}
                          </Button>
                        )}
                        <button
                          type="button"
                          disabled={isUsed}
                          onClick={() => setDeleteTarget(asset)}
                          className="text-muted-foreground hover:text-destructive p-1 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
                          title={
                            isUsed
                              ? 'Remova a imagem do texto antes de excluir o arquivo'
                              : 'Excluir imagem'
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    {isUsed && (
                      <div className="border-border/50 space-y-1 border-t pt-2">
                        <p className="text-muted-foreground text-xs">{labelText('labels.usedIn')}</p>
                        <div className="flex flex-wrap gap-1">
                          {usages.map((u, idx) => (
                            <button
                              key={`${u.chapterId}-${u.paragraphIndex}-${idx}`}
                              type="button"
                              onClick={() => onJumpToLocation(u.chapterId, u.paragraphIndex)}
                              className="bg-secondary hover:bg-accent rounded px-2 py-0.5 text-left text-xs transition-colors cursor-pointer"
                            >
                              {u.chapterTitle.split('—')[0].trim()} · {getIllustrationModeLabel(u.mode)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        ) : references.length === 0 ? (
          <div className="space-y-3 py-8 text-center">
            <ImagePlus className="text-muted-foreground mx-auto size-8 opacity-60" />
            <p className="text-muted-foreground text-xs">
              {labelText('labels.noVisualReferencesYet')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <Input
              value={refSearch}
              onChange={(e) => setRefSearch(e.target.value)}
              placeholder={labelText('labels.filterReferences')}
              className="h-8 text-xs"
            />
            <div
              className={
                isGrid
                  ? 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3'
                  : 'space-y-3'
              }
            >
              {filteredReferences.map((refItem) => (
                <div key={refItem.name} className="bg-card flex flex-col justify-between space-y-2 rounded-xl border p-3">
                  <button
                    type="button"
                    onClick={() => setLightboxAsset(refItem)}
                    className="bg-muted/40 group relative block w-full overflow-hidden rounded-lg border cursor-pointer"
                    title={labelText('labels.enlargeReference')}
                  >
                    <img
                      src={refItem.url}
                      alt={refItem.name}
                      loading="lazy"
                      decoding="async"
                      className={cn('w-full object-contain', isGrid ? 'h-52' : 'h-32')}
                    />
                    <span className="bg-background/85 text-foreground absolute right-1.5 bottom-1.5 rounded p-1 opacity-0 shadow-xs transition-opacity group-hover:opacity-100">
                      <Expand className="size-3.5" />
                    </span>
                  </button>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium" title={refItem.name}>
                        {refItem.name}
                      </span>
                      {refItem.category && (
                        <span className="text-muted-foreground text-xs capitalize">
                          {refItem.category}
                        </span>
                      )}
                    </div>
                    {refItem.scope === 'collection' ? (
                      <span className="text-muted-foreground text-xs">{t('inspector.collectionBadge')}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(refItem)}
                        className="text-muted-foreground hover:text-destructive p-1 cursor-pointer"
                        title={labelText('labels.deleteReference')}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </ScrollArea>

      {/* Insert Image Dialog */}
      <AppDialog
        open={Boolean(insertTarget)}
        onOpenChange={(open) => !open && setInsertTarget(null)}
        title={t('assets.insertTitle')}
        description={t('assets.insertDesc')}
        footer={
          <>
            <Button variant="outline" onClick={() => setInsertTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="insert-image-form">
              {t('assets.insertButton')}
            </Button>
          </>
        }
      >
        <form id="insert-image-form" onSubmit={handleConfirmInsert} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t('assets.positionLabel')}</Label>
            <Select
              value={mode}
              onValueChange={(v) => {
                const next = v as IllustrationMode
                setMode(next)
                if (next === 'opening') setSize('lg')
                else if (size === 'lg' && next !== 'inline') setSize('md')
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inline">{t('assets.posInline')}</SelectItem>
                <SelectItem value="left">{t('assets.posLeft')}</SelectItem>
                <SelectItem value="right">{t('assets.posRight')}</SelectItem>
                <SelectItem value="opening">{t('assets.posOpening')}</SelectItem>
                <SelectItem value="full-page">{t('assets.posFullPage')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {mode !== 'full-page' && (
            <div className="space-y-2">
              <Label>{t('assets.sizeLabel')}</Label>
              <Select
                value={size}
                onValueChange={(v) => setSize(v as IllustrationSize | 'custom')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">{t('assets.sizeSm')}</SelectItem>
                  <SelectItem value="md">{t('assets.sizeMd')}</SelectItem>
                  <SelectItem value="lg">{t('assets.sizeLg')}</SelectItem>
                  <SelectItem value="custom">{labelText('labels.customEG454')}</SelectItem>
                </SelectContent>
              </Select>
              {size === 'custom' && (
                <Input
                  value={customSizeInput}
                  onChange={(e) => setCustomSizeInput(e.target.value)}
                  placeholder={labelText('labels.eG4542cm')}
                  className="text-xs"
                />
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="img-caption">{t('assets.captionLabel')}</Label>
            <Input
              id="img-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t('assets.captionPh')}
            />
          </div>
        </form>
      </AppDialog>

      {/* Lightbox Modal (Shared AppImageLightbox) */}
      <AppImageLightbox
        open={Boolean(lightboxAsset)}
        onClose={() => setLightboxAsset(null)}
        title={lightboxAsset?.name || 'Image'}
        description={
          section === 'assets' ? t('assets.lightboxBookDesc') : t('assets.lightboxRefDesc')
        }
        imageUrl={lightboxAsset?.url}
        alt={lightboxAsset?.name}
        extraFooter={
          section === 'assets' && hasActiveChapter && lightboxAsset ? (
            <Button
              variant="outline"
              onClick={() => {
                const target = lightboxAsset
                setLightboxAsset(null)
                openInsertDialog(target)
              }}
            >
              <Plus className="size-4" />
              {t('assets.insertInChapter')}
            </Button>
          ) : undefined
        }
      />

      {/* Confirm Delete Modal */}
      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('assets.deleteTitle')}
        description={t('assets.deleteDesc', { name: deleteTarget?.name || '' })}
        confirmLabel={t('assets.deleteConfirm')}
        onConfirm={async () => {
          if (deleteTarget) {
            await handleDelete(deleteTarget)
          }
        }}
      />
    </div>
  )
}
