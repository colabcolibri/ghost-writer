import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Expand, ImagePlus, Plus, Trash2, Upload } from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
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
import { bookRepository } from '@/lib/book-repository'
import { buildImageUsageMap, getIllustrationModeLabel } from '@/lib/image-usage'
import { formatImageMarkdown, type IllustrationMode, type IllustrationSize } from '@/lib/markdown-utils'
import { cn } from '@/lib/utils'
import type { BookAsset, BookChapter } from '@/types/book'

export type AssetSection = 'assets' | 'references'

interface BookAssetsTabProps {
  bookId: string
  chapters: BookChapter[]
  chaptersContent: Record<string, string>
  hasActiveChapter: boolean
  section: AssetSection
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
  onSectionChange,
  onInsertMarkdown,
  onJumpToLocation,
}: BookAssetsTabProps) {
  const [usageFilter, setUsageFilter] = useState<UsageFilter>('all')
  const [refSearch, setRefSearch] = useState('')
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [references, setReferences] = useState<BookAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  const [insertTarget, setInsertTarget] = useState<BookAsset | null>(null)
  const [caption, setCaption] = useState('')
  const [mode, setMode] = useState<IllustrationMode>('inline')
  const [size, setSize] = useState<IllustrationSize>('md')
  const [lightboxAsset, setLightboxAsset] = useState<BookAsset | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BookAsset | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const refreshAll = useCallback(async () => {
    setLoading(true)
    try {
      const [assetList, refList] = await Promise.all([
        bookRepository.listAssets(bookId),
        bookRepository.listReferences(bookId),
      ])
      setAssets(assetList)
      setReferences(refList)
    } finally {
      setLoading(false)
    }
  }, [bookId])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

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
      await refreshAll()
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
    await refreshAll()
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
    const markdown = formatImageMarkdown(insertTarget.name, caption, mode, size)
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
            Do Livro ({assets.length})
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
            Referências ({references.length})
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          {section === 'assets' ? (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: `Todas (${assets.length})` },
                  { id: 'used', label: `Em uso (${usedCount})` },
                  { id: 'unused', label: `Livres (${unusedCount})` },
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
            <span className="text-muted-foreground text-xs">Não entram no PDF</span>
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
            {uploading ? 'Enviando...' : 'Enviar'}
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 p-3">
        {loading ? (
          <p className="text-muted-foreground py-8 text-center text-xs">Carregando imagens...</p>
        ) : section === 'assets' ? (
          filteredAssets.length === 0 ? (
            <div className="space-y-3 py-8 text-center">
              <ImagePlus className="text-muted-foreground mx-auto size-8 opacity-60" />
              <p className="text-muted-foreground text-xs">
                Nenhuma ilustração encontrada neste filtro.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAssets.map(({ asset, usages }) => {
                const isUsed = usages.length > 0
                return (
                  <div key={asset.name} className="bg-card space-y-2.5 rounded-lg border p-2.5">
                    <button
                      type="button"
                      onClick={() => setLightboxAsset(asset)}
                      className="bg-muted/40 group relative block w-full overflow-hidden rounded-md border cursor-pointer"
                      title="Ampliar imagem"
                    >
                      <img src={asset.url} alt={asset.name} className="h-32 w-full object-contain" />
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
                            Inserir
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
                        <p className="text-muted-foreground text-xs">Onde aparece:</p>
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
              Nenhuma referência visual cadastrada ainda.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <Input
              value={refSearch}
              onChange={(e) => setRefSearch(e.target.value)}
              placeholder="Filtrar referências..."
              className="h-8 text-xs"
            />
            {filteredReferences.map((refItem) => (
              <div key={refItem.name} className="bg-card space-y-2 rounded-lg border p-2.5">
                <button
                  type="button"
                  onClick={() => setLightboxAsset(refItem)}
                  className="bg-muted/40 group relative block w-full overflow-hidden rounded-md border cursor-pointer"
                  title="Ampliar referência"
                >
                  <img
                    src={refItem.url}
                    alt={refItem.name}
                    loading="lazy"
                    decoding="async"
                    className="h-32 w-full object-contain"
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
                      <span className="text-muted-foreground text-[10px] capitalize">
                        {refItem.category}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(refItem)}
                    className="text-muted-foreground hover:text-destructive p-1 cursor-pointer"
                    title="Excluir referência"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Insert Image Dialog */}
      <AppDialog
        open={Boolean(insertTarget)}
        onOpenChange={(open) => !open && setInsertTarget(null)}
        title="Inserir Ilustração no Capítulo"
        description="Escolha como esta imagem aparecerá na Prévia e no PDF."
        footer={
          <>
            <Button variant="outline" onClick={() => setInsertTarget(null)}>
              Cancelar
            </Button>
            <Button type="submit" form="insert-image-form">
              Inserir no texto
            </Button>
          </>
        }
      >
        <form id="insert-image-form" onSubmit={handleConfirmInsert} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Posição na página</Label>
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
                <SelectItem value="inline">Centralizada no texto</SelectItem>
                <SelectItem value="left">À esquerda do texto</SelectItem>
                <SelectItem value="right">À direita do texto</SelectItem>
                <SelectItem value="opening">Abertura / Destaque</SelectItem>
                <SelectItem value="full-page">Página inteira dedicada</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {mode !== 'full-page' && (
            <div className="space-y-1.5">
              <Label>Tamanho</Label>
              <Select value={size} onValueChange={(v) => setSize(v as IllustrationSize)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">Pequena</SelectItem>
                  <SelectItem value="md">Média (padrão)</SelectItem>
                  <SelectItem value="lg">Grande</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="img-caption">Legenda (opcional)</Label>
            <Input
              id="img-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ex: Os Artistas da Escuta reunidos em Nexália"
            />
          </div>
        </form>
      </AppDialog>

      {/* Lightbox Modal (Header + Body + Footer) */}
      <AppDialog
        open={Boolean(lightboxAsset)}
        onOpenChange={(open) => !open && setLightboxAsset(null)}
        title={lightboxAsset?.name || 'Imagem'}
        description={
          section === 'assets'
            ? 'Ilustração do livro (pasta assets/)'
            : 'Referência visual para direção de arte (não entra no PDF)'
        }
        maxWidthClass="max-w-3xl"
        footer={
          <div className="flex w-full items-center justify-between">
            <span className="text-muted-foreground text-xs">{lightboxAsset?.name}</span>
            <div className="flex gap-2">
              {section === 'assets' && hasActiveChapter && lightboxAsset && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const target = lightboxAsset
                    setLightboxAsset(null)
                    openInsertDialog(target)
                  }}
                >
                  <Plus className="size-4" />
                  Inserir no capítulo
                </Button>
              )}
              <Button onClick={() => setLightboxAsset(null)}>Fechar</Button>
            </div>
          </div>
        }
      >
        {lightboxAsset && (
          <div className="bg-muted/30 flex justify-center rounded-lg border p-3">
            <img
              src={lightboxAsset.url}
              alt={lightboxAsset.name}
              className="max-h-[65vh] rounded object-contain"
            />
          </div>
        )}
      </AppDialog>

      {/* Confirm Delete Modal */}
      <AppConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir imagem?"
        description={`O arquivo "${deleteTarget?.name || ''}" será removido permanentemente da pasta do livro.`}
        confirmLabel="Excluir imagem"
        onConfirm={async () => {
          if (deleteTarget) {
            await handleDelete(deleteTarget)
          }
        }}
      />
    </div>
  )
}
