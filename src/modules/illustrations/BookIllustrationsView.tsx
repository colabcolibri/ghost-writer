import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Expand,
  Image as ImageIcon,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppImageLightbox,
  AppSectionHeader,
  Button,
  Card,
  CardContent,
  Input,
  Progress,
  ScrollArea,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components'
import { useLiveSync } from '@/hooks/use-live-sync'
import { useI18n } from '@/i18n'
import { bookRepository } from '@/lib/book-repository'
import { cn, createId } from '@/lib/utils'
import { type AssetSection, BookAssetsTab } from '@/modules/inspector/BookAssetsTab'
import type {
  BookAsset,
  BookBundle,
  BookIllustration,
  CharacterProfile,
  IllustrationAspect,
  IllustrationStatus,
} from '@/types/book'
import { buildIllustrationBriefing } from './illustration-meta'
import { IllustrationCard } from './IllustrationCard'
import { IllustrationEditorDialog } from './IllustrationEditorDialog'

interface BookIllustrationsViewProps {
  bundle: BookBundle
  assetsSection: AssetSection
  onAssetsSectionChange: (section: AssetSection) => void
  onUpdateIllustrations: (illustrations: BookIllustration[]) => Promise<void>
  onOpenChapter: (chapterId: string) => void
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

export function BookIllustrationsView({
  bundle,
  assetsSection,
  onAssetsSectionChange,
  onUpdateIllustrations,
  onOpenChapter,
  onJumpToLocation,
}: BookIllustrationsViewProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [hubTab, setHubTab] = useState<'plan' | 'gallery'>('plan')
  const { meta, characters, illustrations } = bundle
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [references, setReferences] = useState<BookAsset[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | IllustrationStatus>('all')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; title: string } | null>(null)
  const [refsDialogItem, setRefsDialogItem] = useState<BookIllustration | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BookIllustration | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<BookIllustration | null>(null)

  const refreshMedia = useCallback(async () => {
    const [assetList, refList] = await Promise.all([
      bookRepository.listAssets(meta.id),
      bookRepository.listReferences(meta.id),
    ])
    setAssets(assetList)
    setReferences(refList)
  }, [meta.id])

  useEffect(() => {
    void refreshMedia()
  }, [refreshMedia])

  useLiveSync(['assets'], () => {
    void refreshMedia()
  })

  const assetByName = useMemo(() => new Map(assets.map((a) => [a.name, a])), [assets])
  const refByName = useMemo(() => new Map(references.map((r) => [r.name, r])), [references])
  const chapterById = useMemo(
    () => new Map(meta.chapters.map((c) => [c.id, c])),
    [meta.chapters],
  )
  const charById = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters])

  const counts = useMemo(() => {
    let planejada = 0
    let emRevisao = 0
    let gerada = 0
    let aprovada = 0
    for (const item of illustrations) {
      if (item.status === 'planejada') planejada += 1
      else if (item.status === 'em_revisao') emRevisao += 1
      else if (item.status === 'gerada') gerada += 1
      else if (item.status === 'aprovada') aprovada += 1
    }
    const completionPct =
      illustrations.length > 0 ? Math.round((aprovada / illustrations.length) * 100) : 0
    return {
      total: illustrations.length,
      planejada,
      emRevisao,
      gerada,
      aprovada,
      completionPct,
    }
  }, [illustrations])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return illustrations.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (!q) return true
      const chTitle = item.chapterId ? chapterById.get(item.chapterId)?.title || '' : ''
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        chTitle.toLowerCase().includes(q)
      )
    })
  }, [illustrations, statusFilter, search, chapterById])

  function openNewDialog() {
    setEditingItem(null)
    setDialogOpen(true)
  }

  function openEditDialog(item: BookIllustration) {
    setEditingItem(item)
    setDialogOpen(true)
  }

  async function handleSaveIllustration(values: {
    title: string
    chapterId?: string
    placement?: string
    status: IllustrationStatus
    aspectRatio: IllustrationAspect
    description: string
    characterIds: string[]
    referenceFiles: string[]
    assetName?: string
    promptNotes?: string
  }) {
    const nextItem: BookIllustration = {
      id: editingItem?.id || createId('ilu'),
      ...values,
      updatedAt: new Date().toISOString(),
    }

    const nextList = editingItem
      ? illustrations.map((item) => (item.id === editingItem.id ? nextItem : item))
      : [...illustrations, nextItem]

    await onUpdateIllustrations(nextList)
  }

  async function handleQuickStatus(item: BookIllustration, nextStatus: IllustrationStatus) {
    const nextList = illustrations.map((x) =>
      x.id === item.id ? { ...x, status: nextStatus, updatedAt: new Date().toISOString() } : x,
    )
    await onUpdateIllustrations(nextList)
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget) return
    const nextList = illustrations.filter((x) => x.id !== deleteTarget.id)
    await onUpdateIllustrations(nextList)
    setDeleteTarget(null)
  }

  async function handleCopyBrief(item: BookIllustration) {
    const brief = buildIllustrationBriefing(item, bundle)
    await navigator.clipboard.writeText(brief)
    setCopiedId(item.id)
    window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800)
  }

  const orderedChapters = [...meta.chapters].sort((a, b) => a.order - b.order)

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
        <AppSectionHeader
          title={t('illustrations.title')}
          subtitle={t('illustrations.subtitle')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={hubTab} onValueChange={(v) => setHubTab(v as 'plan' | 'gallery')}>
                <TabsList className="h-9 p-0.5">
                  <TabsTrigger value="plan" className="h-8 gap-1.5 px-3 text-xs">
                    <Sparkles className="size-3.5" />
                    {isEn ? 'Scene Plan' : 'Plano de Cenas'}
                  </TabsTrigger>
                  <TabsTrigger value="gallery" className="h-8 gap-1.5 px-3 text-xs">
                    <ImageIcon className="size-3.5" />
                    {isEn ? 'Image Gallery' : 'Galeria de Imagens'}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {hubTab === 'plan' && (
                <Button size="sm" onClick={openNewDialog}>
                  <Plus className="size-4" />
                  {t('illustrations.newIllustration')}
                </Button>
              )}
            </div>
          }
        />

        {hubTab === 'gallery' ? (
          <div className="bg-card overflow-hidden rounded-xl border">
            <BookAssetsTab
              bookId={meta.id}
              chapters={meta.chapters}
              chaptersContent={bundle.chaptersContent}
              hasActiveChapter={false}
              section={assetsSection}
              layout="grid"
              onSectionChange={onAssetsSectionChange}
              onInsertMarkdown={() => undefined}
              onJumpToLocation={onJumpToLocation}
            />
          </div>
        ) : (
          <>

        {/* PRODUCTION PROGRESS BAR + STATUS SUMMARY */}
        <Card className="editorial-sheet">
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="font-serif text-lg font-semibold">
                  {counts.aprovada} / {counts.total}
                </span>
                <span className="text-muted-foreground text-xs">
                  {t('illustrations.statApproved').toLowerCase()} ({counts.completionPct}%)
                </span>
              </div>
              <div className="text-muted-foreground flex flex-wrap items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="bg-muted-foreground/50 size-2 rounded-full" />
                  {counts.planejada} {t('illustrations.filterPlanned').toLowerCase()}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500" />
                  {counts.emRevisao} {t('illustrations.filterReview').toLowerCase()}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-sky-500" />
                  {counts.gerada} {t('illustrations.filterGenerated').toLowerCase()}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  {counts.aprovada} {t('illustrations.filterApproved').toLowerCase()}
                </span>
              </div>
            </div>
            <Progress value={counts.completionPct} className="h-2" />
          </CardContent>
        </Card>

        {/* FILTER BAR */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="bg-muted/40 inline-flex flex-wrap items-center gap-1 rounded-lg border p-1">
            {(
              [
                ['all', t('illustrations.filterAll'), counts.total],
                ['planejada', t('illustrations.filterPlanned'), counts.planejada],
                ['em_revisao', t('illustrations.filterReview'), counts.emRevisao],
                ['gerada', t('illustrations.filterGenerated'), counts.gerada],
                ['aprovada', t('illustrations.filterApproved'), counts.aprovada],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  statusFilter === key
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{label}</span>
                <span className="opacity-60 tabular-nums">{count}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('illustrations.searchPlaceholder')}
              className="pl-8"
            />
          </div>
        </div>

        {/* STUDIO LIST (NO OVERFLOW, CLEAN HIERARCHY) */}
        {filtered.length === 0 ? (
          <Card className="editorial-sheet">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <Sparkles className="text-muted-foreground size-7" />
              <p className="text-muted-foreground text-sm">{t('illustrations.emptyFiltered')}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
            {filtered.map((item, idx) => {
              const chapter = item.chapterId ? chapterById.get(item.chapterId) : undefined
              const asset = item.assetName ? assetByName.get(item.assetName) : undefined
              const linkedChars = (item.characterIds ?? [])
                .map((id) => charById.get(id))
                .filter((c): c is CharacterProfile => Boolean(c))

              return (
                <IllustrationCard
                  key={item.id}
                  item={item}
                  index={idx}
                  chapter={chapter}
                  asset={asset}
                  linkedChars={linkedChars}
                  copied={copiedId === item.id}
                  onOpenChapter={onOpenChapter}
                  onOpenLightbox={(url, title) => setLightboxUrl({ url, title })}
                  onOpenRefs={setRefsDialogItem}
                  onChangeStatus={(target, nextStatus) => void handleQuickStatus(target, nextStatus)}
                  onCopyBriefing={(target) => void handleCopyBrief(target)}
                  onEdit={openEditDialog}
                  onDelete={setDeleteTarget}
                />
              )
            })}
          </div>
        )}
          </>
        )}
      </div>

      <IllustrationEditorDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialItem={editingItem}
        orderedChapters={orderedChapters}
        characters={characters}
        assets={assets}
        references={references}
        onSubmit={handleSaveIllustration}
      />

      <AppDialog
        open={Boolean(refsDialogItem)}
        onOpenChange={(open) => !open && setRefsDialogItem(null)}
        title={
          refsDialogItem
            ? t('illustrations.referencesDialogTitle', { title: refsDialogItem.title })
            : ''
        }
        description={t('illustrations.referencesDialogDesc')}
        maxWidthClass="max-w-2xl"
        footer={
          <Button variant="outline" onClick={() => setRefsDialogItem(null)}>
            {t('common.close')}
          </Button>
        }
      >
        {refsDialogItem && (
          <div className="space-y-5">
            {(refsDialogItem.referenceFiles ?? []).length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold tracking-wider uppercase opacity-75">
                  {t('illustrations.sceneReferencesGroup')}
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(refsDialogItem.referenceFiles ?? []).map((refName) => {
                    const refAsset = refByName.get(refName)
                    return (
                      <div
                        key={refName}
                        className="bg-muted/20 flex flex-col overflow-hidden rounded-lg border"
                      >
                        {refAsset ? (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl({ url: refAsset.url, title: refName })}
                            className="group/ref relative aspect-square w-full overflow-hidden cursor-pointer"
                          >
                            <img
                              src={refAsset.url}
                              alt={refName}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform group-hover/ref:scale-[1.03]"
                            />
                            <span className="bg-background/85 text-foreground absolute right-1.5 bottom-1.5 rounded p-1 opacity-0 shadow-xs transition-opacity group-hover/ref:opacity-100">
                              <Expand className="size-3" />
                            </span>
                          </button>
                        ) : (
                          <div className="text-muted-foreground flex aspect-square items-center justify-center">
                            <ImageIcon className="size-5" />
                          </div>
                        )}
                        <span className="truncate px-2 py-1.5 text-[11px] font-medium">
                          {refName}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {(refsDialogItem.characterIds ?? []).map((charId) => {
              const ch = charById.get(charId)
              if (!ch?.referenceImages?.length) return null
              return (
                <div key={charId} className="space-y-2.5 border-t pt-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: ch.color }}
                    />
                    <p className="text-xs font-semibold tracking-wider uppercase opacity-75">
                      {t('illustrations.characterReferencesGroup', { name: ch.name })}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {ch.referenceImages.map((imgName) => {
                      const refAsset = refByName.get(imgName)
                      return (
                        <div
                          key={imgName}
                          className="bg-muted/20 flex flex-col overflow-hidden rounded-lg border"
                        >
                          {refAsset ? (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl({ url: refAsset.url, title: imgName })}
                              className="group/ref relative aspect-square w-full overflow-hidden cursor-pointer"
                            >
                              <img
                                src={refAsset.url}
                                alt={imgName}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform group-hover/ref:scale-[1.03]"
                              />
                            </button>
                          ) : (
                            <div className="text-muted-foreground flex aspect-square items-center justify-center">
                              <ImageIcon className="size-5" />
                            </div>
                          )}
                          <span className="truncate px-2 py-1.5 text-[11px] font-medium">
                            {imgName}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </AppDialog>

      <AppImageLightbox
        open={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        title={lightboxUrl?.title || 'Imagem'}
        imageUrl={lightboxUrl?.url}
        alt={lightboxUrl?.title}
        closeLabel={t('common.close')}
      />

      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('illustrations.deleteConfirmTitle')}
        description={
          deleteTarget
            ? t('illustrations.deleteConfirmDesc', { title: deleteTarget.title })
            : ''
        }
        confirmLabel={t('common.delete')}
        onConfirm={() => void handleDeleteConfirmed()}
      />
    </ScrollArea>
  )
}
