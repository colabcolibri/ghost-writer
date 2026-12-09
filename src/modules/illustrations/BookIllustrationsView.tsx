import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Expand,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppImageLightbox,
  AppReferencePicker,
  AppSectionHeader,
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Progress,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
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

interface BookIllustrationsViewProps {
  bundle: BookBundle
  assetsSection: AssetSection
  onAssetsSectionChange: (section: AssetSection) => void
  onUpdateIllustrations: (illustrations: BookIllustration[]) => Promise<void>
  onOpenChapter: (chapterId: string) => void
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

const STATUS_META: Record<
  IllustrationStatus,
  {
    labelKey:
      | 'illustrations.statusPlanned'
      | 'illustrations.statusReview'
      | 'illustrations.statusGenerated'
      | 'illustrations.statusApproved'
    badgeVariant: 'outline' | 'secondary' | 'default'
    dotClass: string
  }
> = {
  planejada: {
    labelKey: 'illustrations.statusPlanned',
    badgeVariant: 'outline',
    dotClass: 'bg-muted-foreground/50',
  },
  em_revisao: {
    labelKey: 'illustrations.statusReview',
    badgeVariant: 'secondary',
    dotClass: 'bg-amber-500',
  },
  gerada: {
    labelKey: 'illustrations.statusGenerated',
    badgeVariant: 'secondary',
    dotClass: 'bg-sky-500',
  },
  aprovada: {
    labelKey: 'illustrations.statusApproved',
    badgeVariant: 'default',
    dotClass: 'bg-emerald-500',
  },
}

const ASPECT_OPTIONS: Array<{
  value: IllustrationAspect
  labelKey:
    | 'illustrations.aspect34'
    | 'illustrations.aspect11'
    | 'illustrations.aspect43'
    | 'illustrations.aspect169'
}> = [
  { value: '3:4', labelKey: 'illustrations.aspect34' },
  { value: '1:1', labelKey: 'illustrations.aspect11' },
  { value: '4:3', labelKey: 'illustrations.aspect43' },
  { value: '16:9', labelKey: 'illustrations.aspect169' },
]

function buildAgentBriefing(item: BookIllustration, bundle: BookBundle): string {
  const chapter = bundle.meta.chapters.find((c) => c.id === item.chapterId)
  const chars = (item.characterIds ?? [])
    .map((id) => bundle.characters.find((c) => c.id === id))
    .filter((c): c is CharacterProfile => Boolean(c))

  const lines: string[] = [
    `# Briefing de Ilustração — ${item.title}`,
    `- Livro: ${bundle.meta.title}`,
    `- Capítulo: ${chapter ? chapter.title : 'Geral / Sem capítulo'}`,
    `- Posicionamento: ${item.placement || 'Não especificado'}`,
    `- Formato / Proporção: ${item.aspectRatio}`,
    `- Status atual: ${item.status}`,
  ]

  if (bundle.meta.agentContext?.imageStyleGuide) {
    lines.push('', '## Estilo Visual do Livro', bundle.meta.agentContext.imageStyleGuide)
  }
  if (bundle.meta.agentContext?.worldRules) {
    lines.push('', '## Regras do Mundo', bundle.meta.agentContext.worldRules)
  }

  lines.push('', '## Descrição da Cena', item.description || '(Sem descrição)')

  if (chars.length > 0) {
    lines.push('', '## Personagens na Cena')
    for (const ch of chars) {
      const refs = ch.referenceImages?.length
        ? ` | Referências: ${ch.referenceImages.join(', ')}`
        : ''
      lines.push(
        `- **${ch.name}** (${ch.role}): ${ch.visualStyle || ch.traits || ch.summary}${refs}`,
      )
    }
  }

  const refFiles = item.referenceFiles ?? []
  if (refFiles.length > 0) {
    lines.push('', '## Imagens de Referência (referencias/imagens/)')
    for (const ref of refFiles) {
      lines.push(`- ${ref}`)
    }
  }

  if (item.promptNotes?.trim()) {
    lines.push('', '## Notas de Prompt / Direção', item.promptNotes.trim())
  }

  if (item.assetName) {
    lines.push('', `## Arquivo Final`, `assets/${item.assetName}`)
  }

  return lines.join('\n')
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
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [chapterId, setChapterId] = useState<string>('none')
  const [placement, setPlacement] = useState('Abertura do capítulo')
  const [status, setStatus] = useState<IllustrationStatus>('planejada')
  const [aspectRatio, setAspectRatio] = useState<IllustrationAspect>('3:4')
  const [description, setDescription] = useState('')
  const [characterIds, setCharacterIds] = useState<string[]>([])
  const [referenceFiles, setReferenceFiles] = useState<string[]>([])
  const [assetName, setAssetName] = useState('')
  const [promptNotes, setPromptNotes] = useState('')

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
    setEditingId(null)
    setTitle('')
    setChapterId('none')
    setPlacement('Abertura do capítulo')
    setStatus('planejada')
    setAspectRatio('3:4')
    setDescription('')
    setCharacterIds([])
    setReferenceFiles([])
    setAssetName('')
    setPromptNotes('')
    setDialogOpen(true)
  }

  function openEditDialog(item: BookIllustration) {
    setEditingId(item.id)
    setTitle(item.title)
    setChapterId(item.chapterId || 'none')
    setPlacement(item.placement || '')
    setStatus(item.status || 'planejada')
    setAspectRatio(item.aspectRatio || '3:4')
    setDescription(item.description || '')
    setCharacterIds(item.characterIds ?? [])
    setReferenceFiles(item.referenceFiles ?? [])
    setAssetName(item.assetName || '')
    setPromptNotes(item.promptNotes || '')
    setDialogOpen(true)
  }

  function toggleChar(id: string) {
    setCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return

    const nextItem: BookIllustration = {
      id: editingId || createId('ilu'),
      title: title.trim(),
      chapterId: chapterId === 'none' ? undefined : chapterId,
      placement: placement.trim() || undefined,
      status,
      aspectRatio,
      description: description.trim(),
      characterIds,
      referenceFiles,
      assetName: assetName.trim() || undefined,
      promptNotes: promptNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    }

    const nextList = editingId
      ? illustrations.map((item) => (item.id === editingId ? nextItem : item))
      : [...illustrations, nextItem]

    await onUpdateIllustrations(nextList)
    setDialogOpen(false)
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
    const brief = buildAgentBriefing(item, bundle)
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
          <div className="space-y-3">
            {filtered.map((item, idx) => {
              const chapter = item.chapterId ? chapterById.get(item.chapterId) : undefined
              const asset = item.assetName ? assetByName.get(item.assetName) : undefined
              const statusMeta = STATUS_META[item.status] ?? STATUS_META.planejada
              const linkedChars = (item.characterIds ?? [])
                .map((id) => charById.get(id))
                .filter((c): c is CharacterProfile => Boolean(c))
              const itemRefs = item.referenceFiles ?? []
              const sceneNumber = String(idx + 1).padStart(2, '0')

              return (
                <Card
                  key={item.id}
                  className="editorial-sheet group overflow-hidden transition-colors hover:border-primary/40"
                >
                  <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
                    {/* COMPACT THUMBNAIL */}
                    <div className="w-24 shrink-0">
                      {asset ? (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl({ url: asset.url, title: item.title })}
                          className="group/img relative block aspect-[3/4] w-full overflow-hidden rounded-lg border bg-muted/20 cursor-pointer"
                          title={t('illustrations.expand')}
                        >
                          <img
                            src={asset.url}
                            alt={item.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover/img:scale-[1.03]"
                          />
                          <span className="bg-background/85 text-foreground absolute right-1.5 bottom-1.5 rounded p-1 opacity-0 shadow-xs transition-opacity group-hover/img:opacity-100">
                            <Expand className="size-3" />
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditDialog(item)}
                          className="bg-muted/20 hover:bg-muted/40 flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-2 text-center transition-colors cursor-pointer"
                        >
                          <span className="text-muted-foreground font-mono text-xs font-semibold">
                            #{sceneNumber}
                          </span>
                          <ImageIcon className="text-muted-foreground/70 size-4" />
                          <span className="text-muted-foreground font-mono text-[10px]">
                            {item.aspectRatio}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* CENTER CONTENT */}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusMeta.badgeVariant} className="gap-1.5">
                          <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
                          {t(statusMeta.labelKey)}
                        </Badge>
                        {chapter && (
                          <button
                            type="button"
                            onClick={() => onOpenChapter(chapter.id)}
                            className="text-primary truncate text-xs font-medium hover:underline cursor-pointer"
                          >
                            {chapter.title}
                          </button>
                        )}
                        {item.placement && (
                          <span className="text-muted-foreground text-xs">· {item.placement}</span>
                        )}
                      </div>

                      <h3 className="font-serif text-lg leading-snug font-semibold">
                        {item.title}
                      </h3>

                      <p className="text-muted-foreground text-xs leading-relaxed">
                        {item.description}
                      </p>

                      {(linkedChars.length > 0 || itemRefs.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {linkedChars.map((ch) => (
                            <span
                              key={ch.id}
                              className="bg-muted/40 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px]"
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: ch.color }}
                              />
                              {ch.name}
                            </span>
                          ))}
                          {itemRefs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setRefsDialogItem(item)}
                              title={t('illustrations.viewReferencesTitle')}
                              className="bg-background hover:bg-accent text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors cursor-pointer"
                            >
                              <Layers className="size-3" />
                              {itemRefs.length} refs
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* RIGHT ACTIONS */}
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-3 sm:w-40 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <Select
                        value={item.status}
                        onValueChange={(v) =>
                          void handleQuickStatus(item, v as IllustrationStatus)
                        }
                      >
                        <SelectTrigger className="h-8 w-36 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(STATUS_META).map(([key, metaItem]) => (
                            <SelectItem key={key} value={key}>
                              {t(metaItem.labelKey)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs"
                          onClick={() => void handleCopyBrief(item)}
                          title={t('illustrations.copyBriefTitle')}
                        >
                          {copiedId === item.id ? (
                            <Check className="size-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          {copiedId === item.id
                            ? t('illustrations.copiedBrief')
                            : t('illustrations.copyBrief')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          title={t('illustrations.editTitle')}
                          onClick={() => openEditDialog(item)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-8"
                          title={t('illustrations.deleteTitle')}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
          </>
        )}
      </div>

      {/* EDIT / CREATE DIALOG */}
      <AppDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editingId ? t('illustrations.dialogEditTitle') : t('illustrations.dialogNewTitle')}
        description={t('illustrations.dialogDesc')}
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="illustration-form" disabled={!title.trim()}>
              {t('illustrations.saveButton')}
            </Button>
          </>
        }
      >
        <form id="illustration-form" onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ilu-title">{t('illustrations.fieldTitle')}</Label>
            <Input
              id="ilu-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('illustrations.fieldTitlePh')}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('illustrations.fieldChapter')}</Label>
              <Select value={chapterId} onValueChange={setChapterId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('illustrations.noChapter')}</SelectItem>
                  {orderedChapters.map((ch) => (
                    <SelectItem key={ch.id} value={ch.id}>
                      {ch.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ilu-placement">{t('illustrations.fieldPlacement')}</Label>
              <Input
                id="ilu-placement"
                value={placement}
                onChange={(e) => setPlacement(e.target.value)}
                placeholder={t('illustrations.fieldPlacementPh')}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('illustrations.fieldStatus')}</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as IllustrationStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_META).map(([key, metaItem]) => (
                    <SelectItem key={key} value={key}>
                      {t(metaItem.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('illustrations.fieldAspect')}</Label>
              <Select
                value={aspectRatio}
                onValueChange={(v) => setAspectRatio(v as IllustrationAspect)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASPECT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {t(opt.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ilu-desc">{t('illustrations.fieldDescription')}</Label>
            <Textarea
              id="ilu-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('illustrations.fieldDescriptionPh')}
            />
          </div>

          {characters.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t('illustrations.fieldCharacters')}</Label>
              <div className="flex flex-wrap gap-1.5">
                {characters.map((ch) => {
                  const selected = characterIds.includes(ch.id)
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChar(ch.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer',
                        selected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background hover:bg-accent',
                      )}
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: ch.color }}
                      />
                      {ch.name}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {references.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t('illustrations.fieldReferences')}</Label>
              <AppReferencePicker
                references={references}
                selectedNames={referenceFiles}
                onChange={setReferenceFiles}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>{t('illustrations.fieldAsset')}</Label>
            <Select
              value={assetName || 'none'}
              onValueChange={(v) => setAssetName(v === 'none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t('illustrations.noAsset')}</SelectItem>
                {assets.map((a) => (
                  <SelectItem key={a.name} value={a.name}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ilu-notes">{t('illustrations.fieldNotes')}</Label>
            <Textarea
              id="ilu-notes"
              rows={2}
              value={promptNotes}
              onChange={(e) => setPromptNotes(e.target.value)}
              placeholder={t('illustrations.fieldNotesPh')}
            />
          </div>
        </form>
      </AppDialog>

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
