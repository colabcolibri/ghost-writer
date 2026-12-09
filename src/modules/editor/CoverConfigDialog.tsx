import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Loader2, Palette, Sparkles, Type, Upload, X } from 'lucide-react'
import {
  AppDialog,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { bookRepository } from '@/lib/book-repository'
import {
  COVER_FRAME_OPTIONS,
  COVER_LAYOUT_OPTIONS,
  COVER_OVERLAY_OPTIONS,
  COVER_PALETTE_PRESETS,
} from '@/lib/editorial-cover'
import { resolveBookAssetUrl } from '@/lib/markdown-utils'
import type {
  BookAsset,
  BookCoverConfig,
  BookMeta,
  CoverFrameStyle,
  CoverLayoutId,
  CoverLogoSize,
  CoverOverlayStrength,
} from '@/types/book'

interface CoverConfigDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookMeta: BookMeta
  onSave: (coverConfig: BookCoverConfig) => void
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('Falha ao ler arquivo'))
    reader.readAsDataURL(file)
  })
}

interface AssetUploadFieldProps {
  bookId: string
  label: string
  emptyOptionLabel: string
  value: string
  assets: BookAsset[]
  uploading: boolean
  invertPreview?: boolean
  onChange: (fileName: string) => void
  onPickStart?: () => void
  onUploadFile: (file: File) => void
}

function AssetUploadField({
  bookId,
  label,
  emptyOptionLabel,
  value,
  assets,
  uploading,
  invertPreview = false,
  onChange,
  onPickStart,
  onUploadFile,
}: AssetUploadFieldProps) {
  return (
    <div className="space-y-2">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Select
            value={value || '__none__'}
            onValueChange={(v) => onChange(v === '__none__' ? '' : v)}
          >
            <SelectTrigger className="w-full [&>span]:truncate">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{emptyOptionLabel}</SelectItem>
              {assets.map((a) => (
                <SelectItem key={a.name} value={a.name}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label
          onPointerDown={() => onPickStart?.()}
          className={`border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium shadow-2xs transition-colors ${
            uploading ? 'pointer-events-none opacity-50' : 'cursor-pointer'
          }`}
        >
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onUploadFile(file)
              e.target.value = ''
            }}
          />
          {uploading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Upload className="size-3.5" />
          )}
          <span>Subir</span>
        </label>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            title="Remover"
            onClick={() => onChange('')}
          >
            <X className="size-3.5" />
          </Button>
        )}
      </div>

      {value && (
        <div
          className={`flex items-center gap-3 rounded-lg border p-2 ${
            invertPreview ? 'bg-stone-900' : 'bg-card'
          }`}
        >
          <img
            src={resolveBookAssetUrl(bookId, value)}
            alt={value}
            className={`h-10 w-16 rounded object-contain ${
              invertPreview ? 'brightness-0 invert' : ''
            }`}
          />
          <span
            className={`min-w-0 flex-1 truncate text-xs ${
              invertPreview ? 'text-stone-200' : 'text-muted-foreground'
            }`}
          >
            {value}
          </span>
        </div>
      )}
    </div>
  )
}

export function CoverConfigDialog({
  open,
  onOpenChange,
  bookMeta,
  onSave,
}: CoverConfigDialogProps) {
  const existing = bookMeta.coverConfig
  const wasOpenRef = useRef(false)
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [uploadingTarget, setUploadingTarget] = useState<'image' | 'logo' | null>(null)
  const [pickingFile, setPickingFile] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'visual' | 'text'>('visual')

  const [layout, setLayout] = useState<CoverLayoutId>(existing?.layout || 'imagem-central')
  const [title, setTitle] = useState(existing?.title || bookMeta.title)
  const [subtitle, setSubtitle] = useState(existing?.subtitle || bookMeta.subtitle)
  const [author, setAuthor] = useState(existing?.author || bookMeta.author)
  const [eyebrow, setEyebrow] = useState(existing?.eyebrow || '')
  const [publisher, setPublisher] = useState(existing?.publisher || '')
  const [tagline, setTagline] = useState(existing?.tagline || '')
  const [imageName, setImageName] = useState(existing?.imageName || '')
  const [logoName, setLogoName] = useState(existing?.logoName || '')
  const [logoSize, setLogoSize] = useState<CoverLogoSize>(existing?.logoSize || 'md')
  const [logoInvert, setLogoInvert] = useState(Boolean(existing?.logoInvert))
  const [backgroundColor, setBackgroundColor] = useState(existing?.backgroundColor || '')
  const [textColor, setTextColor] = useState(existing?.textColor || '')
  const [frameStyle, setFrameStyle] = useState<CoverFrameStyle>(existing?.frameStyle || 'none')
  const [overlayStrength, setOverlayStrength] = useState<CoverOverlayStrength>(
    existing?.overlayStrength || 'medium',
  )
  const [textTone, setTextTone] = useState<'light' | 'dark'>(existing?.textTone || 'light')

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false
      setPickingFile(false)
      return
    }
    if (wasOpenRef.current) return
    wasOpenRef.current = true
    setUploadError(null)
    setLayout(existing?.layout || 'imagem-central')
    setTitle(existing?.title || bookMeta.title)
    setSubtitle(existing?.subtitle || bookMeta.subtitle)
    setAuthor(existing?.author || bookMeta.author)
    setEyebrow(existing?.eyebrow || '')
    setPublisher(existing?.publisher || '')
    setTagline(existing?.tagline || '')
    setImageName(existing?.imageName || '')
    setLogoName(existing?.logoName || '')
    setLogoSize(existing?.logoSize || 'md')
    setLogoInvert(Boolean(existing?.logoInvert))
    setBackgroundColor(existing?.backgroundColor || '')
    setTextColor(existing?.textColor || '')
    setFrameStyle(existing?.frameStyle || 'none')
    setOverlayStrength(existing?.overlayStrength || 'medium')
    setTextTone(existing?.textTone || 'light')
    void bookRepository.listAssets(bookMeta.id).then(setAssets)
  }, [open, bookMeta, existing])

  useEffect(() => {
    if (!pickingFile) return
    const release = () => {
      window.setTimeout(() => setPickingFile(false), 350)
    }
    window.addEventListener('focus', release, { once: true })
    return () => window.removeEventListener('focus', release)
  }, [pickingFile])

  async function handleUploadAsset(file: File, target: 'image' | 'logo') {
    setUploadError(null)
    setUploadingTarget(target)
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const uploaded = await bookRepository.uploadAsset(bookMeta.id, file.name, dataUrl)
      const refreshed = await bookRepository.listAssets(bookMeta.id)
      setAssets(refreshed)
      if (target === 'image') setImageName(uploaded.name)
      else setLogoName(uploaded.name)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao enviar imagem.')
    } finally {
      setUploadingTarget(null)
      setPickingFile(false)
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onSave({
      layout,
      title: title.trim(),
      subtitle: subtitle.trim(),
      author: author.trim(),
      eyebrow: eyebrow.trim(),
      publisher: publisher.trim(),
      tagline: tagline.trim(),
      imageName: imageName === '__none__' ? '' : imageName,
      logoName: logoName === '__none__' ? '' : logoName,
      logoSize,
      logoInvert,
      backgroundColor: backgroundColor.trim(),
      textColor: textColor.trim(),
      frameStyle,
      overlayStrength,
      textTone,
    })
    onOpenChange(false)
  }

  const isReadyArt = layout === 'arte-pronta'
  const supportsCustomPalette =
    layout === 'tipografico' || layout === 'imagem-topo' || layout === 'imagem-central'
  const selectedLayoutMeta = COVER_LAYOUT_OPTIONS.find((opt) => opt.id === layout)

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && (uploadingTarget !== null || pickingFile)) return
        onOpenChange(next)
      }}
      preventOutsideDismiss={uploadingTarget !== null || pickingFile}
      title="Configurar Capa do Livro"
      description="Defina o layout, a arte, o logo inferior da editora, a paleta e os textos de apresentação."
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="cover-config-form">
            Aplicar na Capa
          </Button>
        </>
      }
    >
      <form id="cover-config-form" onSubmit={handleSubmit} className="space-y-4">
        {uploadError && (
          <p className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
            {uploadError}
          </p>
        )}

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'visual' | 'text')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="visual" className="gap-1.5 text-xs">
              <ImageIcon className="size-3.5" />
              Visual, Arte & Logo
            </TabsTrigger>
            <TabsTrigger value="text" className="gap-1.5 text-xs" disabled={isReadyArt}>
              <Type className="size-3.5" />
              Textos & Selo
            </TabsTrigger>
          </TabsList>

          <TabsContent value="visual" className="mt-4 space-y-4">
            {/* Layout picker */}
            <div className="bg-surface/40 space-y-2.5 rounded-xl border p-4">
              <Label className="text-xs font-semibold tracking-wide uppercase opacity-75">
                Formato da Capa
              </Label>
              <Select value={layout} onValueChange={(v) => setLayout(v as CoverLayoutId)}>
                <SelectTrigger className="w-full [&>span]:truncate">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COVER_LAYOUT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedLayoutMeta && (
                <p className="text-muted-foreground text-[11px] leading-snug">
                  {selectedLayoutMeta.hint}
                </p>
              )}
            </div>

            {/* Cover main image */}
            {layout !== 'tipografico' && (
              <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
                <AssetUploadField
                  bookId={bookMeta.id}
                  label={isReadyArt ? 'Arte final da capa (A5)' : 'Imagem principal da capa'}
                  emptyOptionLabel="Usar imagem do arquivo .md"
                  value={imageName}
                  assets={assets}
                  uploading={uploadingTarget === 'image'}
                  onChange={setImageName}
                  onPickStart={() => setPickingFile(true)}
                  onUploadFile={(file) => void handleUploadAsset(file, 'image')}
                />

                {layout === 'imagem-cheia' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Cor do texto sobre a imagem</Label>
                      <Select
                        value={textTone}
                        onValueChange={(v) => setTextTone(v as 'light' | 'dark')}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="light">Claro (branco)</SelectItem>
                          <SelectItem value="dark">Escuro (preto)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Intensidade do véu de contraste</Label>
                      <Select
                        value={overlayStrength}
                        onValueChange={(v) => setOverlayStrength(v as CoverOverlayStrength)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COVER_OVERLAY_OPTIONS.map((opt) => (
                            <SelectItem key={opt.id} value={opt.id}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bottom publisher/imprint logo */}
            {!isReadyArt && (
              <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  <Sparkles className="size-3.5" />
                  Logo inferior (Editora / Selo)
                </p>
                <AssetUploadField
                  bookId={bookMeta.id}
                  label="Arquivo do logo (PNG com fundo transparente recomendado)"
                  emptyOptionLabel="Sem logo na capa"
                  value={logoName}
                  assets={assets}
                  uploading={uploadingTarget === 'logo'}
                  invertPreview={logoInvert}
                  onChange={setLogoName}
                  onPickStart={() => setPickingFile(true)}
                  onUploadFile={(file) => void handleUploadAsset(file, 'logo')}
                />

                {logoName && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground mr-1 text-xs">Tamanho:</span>
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setLogoSize(sz)}
                          className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                            logoSize === sz
                              ? 'border-primary bg-primary/10 text-foreground'
                              : 'bg-card text-muted-foreground hover:bg-accent/50'
                          }`}
                        >
                          {sz === 'sm' ? 'P' : sz === 'md' ? 'M' : 'G'}
                        </button>
                      ))}
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={logoInvert}
                        onChange={(e) => setLogoInvert(e.target.checked)}
                        className="accent-primary size-3.5 rounded"
                      />
                      <span>Inverter logo para branco (capas escuras)</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Palette & Editorial Frame */}
            {!isReadyArt && (
              <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  <Palette className="size-3.5" />
                  Acabamento & Paleta da Capa
                </p>

                {supportsCustomPalette && (
                  <div className="space-y-2">
                    <Label className="text-xs">Cor de fundo da capa</Label>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {COVER_PALETTE_PRESETS.map((preset) => {
                        const active =
                          backgroundColor.toLowerCase() === preset.backgroundColor.toLowerCase()
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setBackgroundColor(preset.backgroundColor)
                              setTextColor(preset.textColor)
                            }}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                              active
                                ? 'border-primary bg-primary/10 font-medium text-foreground'
                                : 'bg-card text-muted-foreground hover:bg-accent/50'
                            }`}
                          >
                            <span
                              className="size-3.5 shrink-0 rounded-full border border-black/20"
                              style={{
                                backgroundColor: preset.backgroundColor || '#faf7f0',
                              }}
                            />
                            <span className="truncate">{preset.label}</span>
                          </button>
                        )
                      })}

                      <label className="bg-card hover:bg-accent/50 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors">
                        <input
                          type="color"
                          value={backgroundColor || '#faf7f0'}
                          onChange={(e) => {
                            setBackgroundColor(e.target.value)
                            setTextColor('')
                          }}
                          className="size-3.5 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="truncate">Outra cor</span>
                      </label>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Moldura editorial</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {COVER_FRAME_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFrameStyle(opt.id)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          frameStyle === opt.id
                            ? 'border-primary bg-primary/10 text-foreground'
                            : 'bg-card text-muted-foreground hover:bg-accent/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="text" className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cover-eyebrow" className="text-xs">
                  Selo superior (Coleção / Edição)
                </Label>
                <Input
                  id="cover-eyebrow"
                  value={eyebrow}
                  onChange={(e) => setEyebrow(e.target.value)}
                  placeholder="Ex.: Coleção Escuta Viva · 1ª Edição"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cover-publisher" className="text-xs">
                  Editora / Selo (rodapé)
                </Label>
                <Input
                  id="cover-publisher"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  placeholder="Ex.: Colibri Editorial"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cover-title" className="text-xs">
                  Título
                </Label>
                <Input
                  id="cover-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cover-author" className="text-xs">
                  Autor
                </Label>
                <Input
                  id="cover-author"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cover-subtitle" className="text-xs">
                Subtítulo
              </Label>
              <Input
                id="cover-subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cover-tagline" className="text-xs">
                Texto extra / Frase de capa
              </Label>
              <Textarea
                id="cover-tagline"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Deixe vazio para puxar o texto do arquivo da capa"
              />
            </div>
          </TabsContent>
        </Tabs>
      </form>
    </AppDialog>
  )
}
