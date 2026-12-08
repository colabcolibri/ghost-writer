import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Expand,
  Image as ImageIcon,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  AppSectionHeader,
  AppStatCard,
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components'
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
  { label: string; badgeVariant: 'outline' | 'secondary' | 'default' }
> = {
  planejada: { label: 'Planejada', badgeVariant: 'outline' },
  em_revisao: { label: 'Em revisão', badgeVariant: 'secondary' },
  gerada: { label: 'Gerada', badgeVariant: 'secondary' },
  aprovada: { label: 'Aprovada', badgeVariant: 'default' },
}

const ASPECT_OPTIONS: Array<{ value: IllustrationAspect; label: string }> = [
  { value: '3:4', label: '3:4 (Retrato / Página A5)' },
  { value: '1:1', label: '1:1 (Quadrada / Vinheta)' },
  { value: '4:3', label: '4:3 (Paisagem média)' },
  { value: '16:9', label: '16:9 (Panorâmica / Página dupla)' },
]

function buildAgentBriefing(
  item: BookIllustration,
  bundle: BookBundle,
): string {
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
    `- Status atual: ${STATUS_META[item.status].label}`,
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
  const { meta, characters, illustrations } = bundle
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [references, setReferences] = useState<BookAsset[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | IllustrationStatus>('all')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; title: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BookIllustration | null>(null)

  // Modal state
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

  const assetByName = useMemo(
    () => new Map(assets.map((a) => [a.name, a])),
    [assets],
  )
  const refByName = useMemo(
    () => new Map(references.map((r) => [r.name, r])),
    [references],
  )
  const chapterById = useMemo(
    () => new Map(meta.chapters.map((c) => [c.id, c])),
    [meta.chapters],
  )
  const charById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  )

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
    return {
      total: illustrations.length,
      planejada,
      emAndamento: emRevisao + gerada,
      aprovada,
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
      <div className="mx-auto max-w-5xl space-y-6 p-6 md:p-8">
        <AppSectionHeader
          title="Plano de Ilustrações"
          subtitle="Lista estruturada das cenas a ilustrar, status de produção, referências completas de personagens e cenários."
          action={
            <Button size="sm" onClick={openNewDialog}>
              <Plus className="size-4" />
              Nova ilustração
            </Button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AppStatCard label="Total planejado" value={counts.total} />
          <AppStatCard label="Pendentes" value={counts.planejada} />
          <AppStatCard label="Geradas / Em revisão" value={counts.emAndamento} />
          <AppStatCard label="Aprovadas" value={counts.aprovada} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'Todas'],
                ['planejada', 'Planejadas'],
                ['em_revisao', 'Em revisão'],
                ['gerada', 'Geradas'],
                ['aprovada', 'Aprovadas'],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                size="sm"
                variant={statusFilter === key ? 'default' : 'outline'}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por título, cena ou capítulo..."
            className="w-full sm:w-64"
          />
        </div>

        {filtered.length === 0 ? (
          <Card className="editorial-sheet">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Sparkles className="text-muted-foreground size-7" />
              <p className="text-muted-foreground text-sm">
                Nenhuma ilustração encontrada para este filtro.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const chapter = item.chapterId ? chapterById.get(item.chapterId) : undefined
              const asset = item.assetName ? assetByName.get(item.assetName) : undefined
              const statusMeta = STATUS_META[item.status]
              const linkedChars = item.characterIds
                .map((id) => charById.get(id))
                .filter((c): c is CharacterProfile => Boolean(c))

              return (
                <Card key={item.id} className="editorial-sheet">
                  <CardContent className="p-5">
                    <div className="flex flex-col gap-5 md:flex-row">
                      <div className="w-full shrink-0 md:w-44">
                        {asset ? (
                          <button
                            type="button"
                            onClick={() => setLightboxUrl({ url: asset.url, title: item.title })}
                            className="group relative block aspect-[3/4] w-full overflow-hidden rounded-lg border bg-muted/30 cursor-pointer"
                          >
                            <img
                              src={asset.url}
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
                            />
                            <span className="bg-background/85 text-foreground absolute right-2 bottom-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs opacity-0 shadow transition-opacity group-hover:opacity-100">
                              <Expand className="size-3" />
                              Ampliar
                            </span>
                          </button>
                        ) : (
                          <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/20 p-3 text-center">
                            <ImageIcon className="text-muted-foreground size-6" />
                            <span className="text-muted-foreground text-xs">
                              Ainda não gerada
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {item.aspectRatio}
                            </Badge>
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-serif text-lg font-semibold">{item.title}</h3>
                              <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {chapter && (
                                <button
                                  type="button"
                                  onClick={() => onOpenChapter(chapter.id)}
                                  className="text-primary hover:underline cursor-pointer"
                                >
                                  {chapter.title}
                                </button>
                              )}
                              {item.placement && (
                                <span className="text-muted-foreground">
                                  · {item.placement}
                                </span>
                              )}
                              <span className="text-muted-foreground">
                                · Proporção {item.aspectRatio}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Select
                              value={item.status}
                              onValueChange={(v) =>
                                void handleQuickStatus(item, v as IllustrationStatus)
                              }
                            >
                              <SelectTrigger className="h-8 w-32 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(STATUS_META).map(([key, metaItem]) => (
                                  <SelectItem key={key} value={key}>
                                    {metaItem.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void handleCopyBrief(item)}
                              title="Copiar briefing completo para agente"
                            >
                              {copiedId === item.id ? (
                                <Check className="size-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                              {copiedId === item.id ? 'Copiado' : 'Briefing'}
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="size-8"
                              title="Editar ilustração"
                              onClick={() => openEditDialog(item)}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive size-8"
                              title="Excluir ilustração"
                              onClick={() => setDeleteTarget(item)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>

                        <p className="text-foreground/90 text-sm leading-relaxed whitespace-pre-line">
                          {item.description}
                        </p>

                        {(linkedChars.length > 0 || item.referenceFiles.length > 0) && (
                          <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                            {linkedChars.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-muted-foreground mr-1 text-xs font-medium">
                                  Personagens:
                                </span>
                                {linkedChars.map((ch) => (
                                  <Badge key={ch.id} variant="outline" className="gap-1.5 text-xs">
                                    <span
                                      className="size-2 rounded-full"
                                      style={{ backgroundColor: ch.color }}
                                    />
                                    {ch.name}
                                  </Badge>
                                ))}
                              </div>
                            )}

                            {item.referenceFiles.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-muted-foreground mr-1 text-xs font-medium">
                                  Referências:
                                </span>
                                {item.referenceFiles.map((refName) => {
                                  const refAsset = refByName.get(refName)
                                  return refAsset ? (
                                    <button
                                      key={refName}
                                      type="button"
                                      onClick={() =>
                                        setLightboxUrl({ url: refAsset.url, title: refName })
                                      }
                                      className="bg-background hover:bg-accent inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs cursor-pointer"
                                    >
                                      <img
                                        src={refAsset.url}
                                        alt={refName}
                                        className="size-4 rounded-sm object-cover"
                                      />
                                      {refName}
                                    </button>
                                  ) : (
                                    <Badge key={refName} variant="outline" className="text-xs">
                                      {refName}
                                    </Badge>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {item.promptNotes && (
                          <p className="text-muted-foreground text-xs">
                            <span className="font-medium">Notas de direção:</span>{' '}
                            {item.promptNotes}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      <AppDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editingId ? 'Editar Ilustração' : 'Nova Ilustração'}
        description="Defina a cena, capítulo, status e todas as referências que o agente ou ilustrador deve seguir."
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="illustration-form" disabled={!title.trim()}>
              Salvar ilustração
            </Button>
          </>
        }
      >
        <form
          id="illustration-form"
          onSubmit={handleSave}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="ilu-title">Título da ilustração</Label>
            <Input
              id="ilu-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Nilo diante dos portões da Guilda"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Capítulo / Seção</Label>
              <Select value={chapterId} onValueChange={setChapterId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Geral / Sem capítulo</SelectItem>
                  {orderedChapters.map((ch) => (
                    <SelectItem key={ch.id} value={ch.id}>
                      {ch.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ilu-placement">Posicionamento</Label>
              <Input
                id="ilu-placement"
                value={placement}
                onChange={(e) => setPlacement(e.target.value)}
                placeholder="Ex.: Abertura do capítulo"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as IllustrationStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_META).map(([key, metaItem]) => (
                    <SelectItem key={key} value={key}>
                      {metaItem.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Proporção</Label>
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
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ilu-desc">Explicação da cena (o que será a imagem)</Label>
            <Textarea
              id="ilu-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva a cena, personagens, ação, iluminação, enquadramento e emoção..."
            />
          </div>

          {characters.length > 0 && (
            <div className="space-y-1.5">
              <Label>Personagens presentes</Label>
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
              <Label>Imagens de referência (referencias/imagens/)</Label>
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
            <Label>Arquivo final gerado (assets/)</Label>
            <Select
              value={assetName || 'none'}
              onValueChange={(v) => setAssetName(v === 'none' ? '' : v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhum arquivo vinculado ainda</SelectItem>
                {assets.map((a) => (
                  <SelectItem key={a.name} value={a.name}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ilu-notes">Notas de prompt / direção visual</Label>
            <Textarea
              id="ilu-notes"
              rows={2}
              value={promptNotes}
              onChange={(e) => setPromptNotes(e.target.value)}
              placeholder="Detalhes extras de câmera, paleta, o que evitar..."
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
            Fechar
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
        title="Excluir ilustração do plano?"
        description={
          deleteTarget
            ? `Tem certeza que deseja remover "${deleteTarget.title}" do plano de ilustrações?`
            : ''
        }
        confirmLabel="Excluir"
        onConfirm={() => void handleDeleteConfirmed()}
      />
    </ScrollArea>
  )
}
