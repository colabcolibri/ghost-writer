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
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { bookRepository } from '@/lib/book-repository'
import { cn, createId } from '@/lib/utils'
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
  onUpdateIllustrations: (illustrations: BookIllustration[]) => Promise<void>
  onOpenChapter: (chapterId: string) => void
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
  const chars = item.characterIds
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

  if (item.referenceFiles.length > 0) {
    lines.push('', '## Imagens de Referência (referencias/imagens/)')
    for (const ref of item.referenceFiles) {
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
  onUpdateIllustrations,
  onOpenChapter,
}: BookIllustrationsViewProps) {
  const { t } = useI18n()
  const { meta, characters, illustrations } = bundle
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [references, setReferences] = useState<BookAsset[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | IllustrationStatus>('all')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; title: string } | null>(null)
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
    setStatus(item.status)
    setAspectRatio(item.aspectRatio)
    setDescription(item.description)
    setCharacterIds(item.characterIds)
    setReferenceFiles(item.referenceFiles)
    setAssetName(item.assetName || '')
    setPromptNotes(item.promptNotes || '')
    setDialogOpen(true)
  }

  function toggleChar(id: string) {
    setCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function toggleRef(name: string) {
    setReferenceFiles((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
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
            <Button size="sm" onClick={openNewDialog}>
              <Plus className="size-4" />
              {t('illustrations.newIllustration')}
            </Button>
          }
        />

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

        {/* STUDIO GALLERY GRID */}
        {filtered.length === 0 ? (
          <Card className="editorial-sheet">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <Sparkles className="text-muted-foreground size-7" />
              <p className="text-muted-foreground text-sm">{t('illustrations.emptyFiltered')}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, idx) => {
              const chapter = item.chapterId ? chapterById.get(item.chapterId) : undefined
              const asset = item.assetName ? assetByName.get(item.assetName) : undefined
              const statusMeta = STATUS_META[item.status]
              const linkedChars = item.characterIds
                .map((id) => charById.get(id))
                .filter((c): c is CharacterProfile => Boolean(c))
              const sceneNumber = String(idx + 1).padStart(2, '0')

              return (
                <Card
                  key={item.id}
                  className="editorial-sheet group flex flex-col overflow-hidden transition-all hover:border-primary/40"
                >
                  {/* VISUAL HEADER */}
                  <div className="bg-muted/25 relative aspect-[16/10] w-full overflow-hidden border-b">
                    {asset ? (
                      <>
                        <img
                          src={asset.url}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <button
                          type="button"
                          onClick={() => setLightboxUrl({ url: asset.url, title: item.title })}
                          className="bg-background/85 text-foreground absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs opacity-0 shadow-sm backdrop-blur-xs transition-opacity group-hover:opacity-100 cursor-pointer"
                        >
                          <Expand className="size-3" />
                          {t('illustrations.expand')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEditDialog(item)}
                        className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:bg-muted/40 cursor-pointer"
                      >
                        <div className="bg-background/80 text-muted-foreground flex size-10 items-center justify-center rounded-full border shadow-xs">
                          <ImageIcon className="size-4" />
                        </div>
                        <span className="text-muted-foreground text-xs">
                          {t('illustrations.notGeneratedYet')}
                        </span>
                      </button>
                    )}

                    <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span className="bg-background/90 text-foreground rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold shadow-xs backdrop-blur-xs">
                        #{sceneNumber}
                      </span>
                      <Badge
                        variant={statusMeta.badgeVariant}
                        className="bg-background/90 text-foreground gap-1.5 shadow-xs backdrop-blur-xs"
                      >
                        <span className={cn('size-1.5 rounded-full', statusMeta.dotClass)} />
                        {t(statusMeta.labelKey)}
                      </Badge>
                    </div>

                    <span className="bg-background/90 text-muted-foreground pointer-events-none absolute top-2.5 right-2.5 rounded-md border px-1.5 py-0.5 font-mono text-[11px] shadow-xs backdrop-blur-xs">
                      {item.aspectRatio}
                    </span>
                  </div>

                  {/* CARD BODY */}
                  <CardContent className="flex flex-1 flex-col justify-between gap-4 p-4">
                    <div className="space-y-2.5">
                      <div className="space-y-1">
                        {chapter && (
                          <button
                            type="button"
                            onClick={() => onOpenChapter(chapter.id)}
                            className="text-primary block truncate text-left text-xs font-medium hover:underline cursor-pointer"
                          >
                            {chapter.title}
                          </button>
                        )}
                        <h3 className="line-clamp-2 font-serif text-lg leading-snug font-semibold">
                          {item.title}
                        </h3>
                        {item.placement && (
                          <p className="text-muted-foreground text-xs">{item.placement}</p>
                        )}
                      </div>

                      <p className="text-foreground/85 line-clamp-3 text-xs leading-relaxed">
                        {item.description}
                      </p>

                      {(linkedChars.length > 0 || item.referenceFiles.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {linkedChars.slice(0, 3).map((ch) => (
                            <span
                              key={ch.id}
                              className="bg-muted/50 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px]"
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: ch.color }}
                              />
                              {ch.name}
                            </span>
                          ))}
                          {linkedChars.length > 3 && (
                            <span className="text-muted-foreground text-[11px]">
                              +{linkedChars.length - 3}
                            </span>
                          )}
                          {item.referenceFiles.length > 0 && (
                            <span className="text-muted-foreground ml-auto inline-flex items-center gap-1 text-[11px]">
                              <Layers className="size-3" />
                              {item.referenceFiles.length} refs
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* FOOTER ACTIONS */}
                    <div className="flex items-center justify-between gap-2 border-t pt-3">
                      <Select
                        value={item.status}
                        onValueChange={(v) =>
                          void handleQuickStatus(item, v as IllustrationStatus)
                        }
                      >
                        <SelectTrigger className="h-7 w-28 text-xs">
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
                          className="h-7 px-2.5 text-xs"
                          onClick={() => void handleCopyBrief(item)}
                          title={t('illustrations.copyBriefTitle')}
                        >
                          {copiedId === item.id ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                          {copiedId === item.id
                            ? t('illustrations.copiedBrief')
                            : t('illustrations.copyBrief')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          title={t('illustrations.editTitle')}
                          onClick={() => openEditDialog(item)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive size-7"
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
              <div className="flex flex-wrap gap-1.5">
                {references.map((ref) => {
                  const selected = referenceFiles.includes(ref.name)
                  return (
                    <button
                      key={ref.name}
                      type="button"
                      onClick={() => toggleRef(ref.name)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors cursor-pointer',
                        selected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background hover:bg-accent',
                      )}
                    >
                      <img
                        src={ref.url}
                        alt={ref.name}
                        className="size-4 rounded-sm object-cover"
                      />
                      {ref.name}
                    </button>
                  )
                })}
              </div>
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
        open={Boolean(lightboxUrl)}
        onOpenChange={(open) => !open && setLightboxUrl(null)}
        title={lightboxUrl?.title || 'Imagem'}
        footer={
          <Button variant="outline" onClick={() => setLightboxUrl(null)}>
            {t('common.close')}
          </Button>
        }
      >
        {lightboxUrl && (
          <img
            src={lightboxUrl.url}
            alt={lightboxUrl.title}
            className="max-h-[70vh] w-full rounded-lg object-contain"
          />
        )}
      </AppDialog>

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
