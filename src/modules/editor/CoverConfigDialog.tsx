import { useI18n } from '@/i18n'
import { useEffect, useRef, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Image as ImageIcon,
  Loader2,
  MoveVertical,
  Palette,
  RotateCcw,
  Sparkles,
  Type,
  Upload,
  X,
} from 'lucide-react'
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
  getDefaultCoverSlots,
  resolveCoverSlots,
  type CoverSlotKey,
} from '@/lib/editorial-cover'
import { resolveBookPaperColor } from '@/lib/book-layout'
import { resolveBookImageStyle } from '@/lib/image-filter-engine'
import { resolveBookAssetUrl } from '@/lib/markdown-utils'
import { CoverPageRenderer } from '@/modules/editorial/CoverPageRenderer'
import type {
  BookAsset,
  BookCoverConfig,
  BookCoverSlots,
  BookMeta,
  CoverFrameStyle,
  CoverLayoutId,
  CoverLogoSize,
  CoverOverlayStrength,
  CoverSlotAlign,
  CoverSlotPlacement,
  CoverSlotZone,
} from '@/types/book'

interface CoverConfigDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookMeta: BookMeta
  onSave: (coverConfig: BookCoverConfig) => void
}

export interface CoverConfigEditorProps {
  bookMeta: BookMeta
  onChange?: (coverConfig: BookCoverConfig) => void
  formId?: string
  onSubmit?: (coverConfig: BookCoverConfig) => void
  onBusyChange?: (busy: boolean) => void
  resetKey?: boolean | number
  className?: string
}

const SLOT_EDITOR_ITEMS: Array<{ key: CoverSlotKey; label: string; hint: string }> = [
  { key: 'titleBlock', label: 'Título, Subtítulo & Selo', hint: 'Bloco principal do título' },
  { key: 'author', label: 'Autor (quem escreveu)', hint: 'Nome do autor ou autores' },
  { key: 'tagline', label: 'Frase / Texto extra', hint: 'Subchamada ou frase de apoio' },
  { key: 'footer', label: 'Logo & Editora (rodapé)', hint: 'Marca da editora ou selo' },
]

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
  const { t: labelText } = useI18n()
  return (
    <div className="space-y-2">
      <Label className="text-xs">{label}</Label>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Select
            value={value || '__none__'}
            onValueChange={(v) => onChange(!v || v === '__none__' ? '' : v)}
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
          <span>{labelText('labels.upload')}</span>
        </label>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            title={labelText('labels.remove')}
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

export function CoverConfigEditor({
  bookMeta,
  onChange,
  formId = 'cover-config-form',
  onSubmit,
  onBusyChange,
  resetKey = true,
  className,
}: CoverConfigEditorProps) {
  const { t: labelText } = useI18n()
  const existing = bookMeta.coverConfig
  const wasActiveRef = useRef(false)
  const lastBookIdRef = useRef(bookMeta.id)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [uploadingTarget, setUploadingTarget] = useState<'image' | 'logo' | null>(null)
  const [pickingFile, setPickingFile] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'visual' | 'text' | 'position'>('visual')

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
  const [slots, setSlots] = useState<BookCoverSlots>(existing?.slots || {})
  const lastEmittedRef = useRef<string>('')

  useEffect(() => {
    onBusyChange?.(uploadingTarget !== null || pickingFile)
  }, [uploadingTarget, pickingFile, onBusyChange])

  useEffect(() => {
    if (!resetKey) {
      wasActiveRef.current = false
      setPickingFile(false)
      return
    }
    const bookChanged = lastBookIdRef.current !== bookMeta.id
    if (wasActiveRef.current && !bookChanged) return
    wasActiveRef.current = true
    lastBookIdRef.current = bookMeta.id
    setUploadError(null)
    const nextLayout = existing?.layout || 'imagem-central'
    const nextTitle = existing?.title || bookMeta.title
    const nextSubtitle = existing?.subtitle || bookMeta.subtitle
    const nextAuthor = existing?.author || bookMeta.author
    const nextEyebrow = existing?.eyebrow || ''
    const nextPublisher = existing?.publisher || ''
    const nextTagline = existing?.tagline || ''
    const nextImageName = existing?.imageName || ''
    const nextLogoName = existing?.logoName || ''
    const nextLogoSize = existing?.logoSize || 'md'
    const nextLogoInvert = Boolean(existing?.logoInvert)
    const nextBg = existing?.backgroundColor || ''
    const nextTextColor = existing?.textColor || ''
    const nextFrame = existing?.frameStyle || 'none'
    const nextOverlay = existing?.overlayStrength || 'medium'
    const nextTone = existing?.textTone || 'light'
    const nextSlots = existing?.slots || {}
    lastEmittedRef.current = JSON.stringify({
      layout: nextLayout,
      title: nextTitle.trim(),
      subtitle: nextSubtitle.trim(),
      author: nextAuthor.trim(),
      eyebrow: nextEyebrow.trim(),
      publisher: nextPublisher.trim(),
      tagline: nextTagline.trim(),
      imageName: nextImageName === '__none__' ? '' : nextImageName,
      logoName: nextLogoName === '__none__' ? '' : nextLogoName,
      logoSize: nextLogoSize,
      logoInvert: nextLogoInvert,
      backgroundColor: nextBg.trim(),
      textColor: nextTextColor.trim(),
      frameStyle: nextFrame,
      overlayStrength: nextOverlay,
      textTone: nextTone,
      slots: nextSlots,
    })
    setLayout(nextLayout)
    setTitle(nextTitle)
    setSubtitle(nextSubtitle)
    setAuthor(nextAuthor)
    setEyebrow(nextEyebrow)
    setPublisher(nextPublisher)
    setTagline(nextTagline)
    setImageName(nextImageName)
    setLogoName(nextLogoName)
    setLogoSize(nextLogoSize)
    setLogoInvert(nextLogoInvert)
    setBackgroundColor(nextBg)
    setTextColor(nextTextColor)
    setFrameStyle(nextFrame)
    setOverlayStrength(nextOverlay)
    setTextTone(nextTone)
    setSlots(nextSlots)
    void bookRepository.listAssets(bookMeta.id).then(setAssets)
  }, [resetKey, bookMeta, existing])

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

  function buildCoverConfig(): BookCoverConfig {
    return {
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
      slots,
    }
  }

  function patchSlot(key: CoverSlotKey, patch: Partial<CoverSlotPlacement>) {
    setSlots((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        ...patch,
      },
    }))
  }

  const draftCover = buildCoverConfig()

  useEffect(() => {
    if (!onChangeRef.current) return
    const serialized = JSON.stringify(draftCover)
    if (!lastEmittedRef.current) {
      lastEmittedRef.current = serialized
      return
    }
    if (serialized === lastEmittedRef.current) return
    lastEmittedRef.current = serialized
    onChangeRef.current(draftCover)
  })

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onSubmit?.(draftCover)
  }

  const resolvedSlots = resolveCoverSlots(draftCover)
  const isFullBleed = layout === 'imagem-cheia' || layout === 'arte-pronta'
  const supportsCustomPalette =
    layout === 'tipografico' || layout === 'imagem-topo' || layout === 'imagem-central'
  const selectedLayoutMeta = COVER_LAYOUT_OPTIONS.find((opt) => opt.id === layout)

  return (
    <form id={formId} onSubmit={handleSubmit} className={className ? `space-y-4 ${className}` : 'space-y-4'}>
        {uploadError && (
          <p className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-xs">
            {uploadError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-[270px_minmax(0,1fr)] md:items-start">
          {/* Live miniature A5 cover preview */}
          <div className="cover-proof flex flex-col items-center gap-2 rounded-xl border p-3 md:sticky md:top-0">
            <span className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
              {labelText('labels.liveA5Preview')}
            </span>
            <div className="relative h-[341px] w-[240px] overflow-hidden rounded-sm shadow-md">
              <div
                className="pointer-events-none origin-top-left"
                style={{ width: '14.8cm', height: '21cm', transform: 'scale(0.429)' }}
              >
                <CoverPageRenderer
                  bookId={bookMeta.id}
                  bookTitle={bookMeta.title}
                  bookSubtitle={bookMeta.subtitle}
                  bookAuthor={bookMeta.author}
                  paragraphs={[]}
                  coverConfig={draftCover}
                  imageStyle={resolveBookImageStyle(bookMeta.layoutConfig)}
                  paperColor={resolveBookPaperColor(bookMeta.layoutConfig)}
                />
              </div>
            </div>
          </div>

          {/* Right column: tabbed controls */}
          <Tabs className="min-w-0" value={activeTab} onValueChange={(v) => setActiveTab(v as 'visual' | 'text' | 'position')}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="visual" className="gap-1.5 text-xs">
                <ImageIcon className="size-3.5" />
                {labelText('labels.designLogo')}
              </TabsTrigger>
              <TabsTrigger value="text" className="gap-1.5 text-xs">
                <Type className="size-3.5" />
                {labelText('labels.textImprint')}
              </TabsTrigger>
              <TabsTrigger value="position" className="gap-1.5 text-xs">
                <MoveVertical className="size-3.5" />
                {labelText('labels.position')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="visual" className="mt-4 space-y-4">
              {/* Layout picker */}
              <div className="bg-surface/40 space-y-2.5 rounded-xl border p-4">
                <Label className="text-xs font-semibold tracking-wide uppercase opacity-75">
                  {labelText('labels.coverFormat')}
                </Label>
                <Select
                  value={layout}
                  onValueChange={(v) => {
                    const nextLayout = v as CoverLayoutId
                    setLayout(nextLayout)
                    if (nextLayout === 'arte-pronta') {
                      setSlots(getDefaultCoverSlots('arte-pronta'))
                    }
                  }}
                >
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
                  <p className="text-muted-foreground text-xs leading-snug">
                    {selectedLayoutMeta.hint}
                  </p>
                )}
              </div>

              {/* Cover main image */}
              {layout !== 'tipografico' && (
                <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
                  <AssetUploadField
                    bookId={bookMeta.id}
                    label={
                      layout === 'arte-pronta'
                        ? 'Arte final da capa (A5)'
                        : 'Imagem principal da capa'
                    }
                    emptyOptionLabel="Usar imagem do arquivo .md"
                    value={imageName}
                    assets={assets}
                    uploading={uploadingTarget === 'image'}
                    onChange={setImageName}
                    onPickStart={() => setPickingFile(true)}
                    onUploadFile={(file) => void handleUploadAsset(file, 'image')}
                  />

                  {isFullBleed && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1.5">
                        <Label className="text-xs">{labelText('labels.textColorOverImage')}</Label>
                        <Select
                          value={textTone}
                          onValueChange={(v) => setTextTone(v as 'light' | 'dark')}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="light">{labelText('labels.lightWhite')}</SelectItem>
                            <SelectItem value="dark">{labelText('labels.darkBlack')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">{labelText('labels.contrastOverlay')}</Label>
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
              <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  <Sparkles className="size-3.5" />
                  {labelText('labels.bottomLogoPublisherImprint')}
                </p>
                <AssetUploadField
                  bookId={bookMeta.id}
                  label={labelText('labels.logoFileTransparentPngRecommended')}
                  emptyOptionLabel="Sem logo na capa"
                  value={logoName}
                  assets={assets}
                  uploading={uploadingTarget === 'logo'}
                  invertPreview={logoInvert}
                  onChange={(nextLogo) => {
                    setLogoName(nextLogo)
                    if (nextLogo && !resolvedSlots.footer.visible) {
                      patchSlot('footer', { visible: true })
                    }
                  }}
                  onPickStart={() => setPickingFile(true)}
                  onUploadFile={(file) => void handleUploadAsset(file, 'logo')}
                />

                {logoName && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground mr-1 text-xs">{labelText('labels.size')}</span>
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
                      <span>{labelText('labels.invertLogoToWhiteFor')}</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Palette & Editorial Frame */}
              <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                  <Palette className="size-3.5" />
                  {labelText('labels.finishColorPalette')}
                </p>

                {supportsCustomPalette && (
                  <div className="space-y-2">
                    <Label className="text-xs">{labelText('labels.coverBackground')}</Label>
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
                        <span className="truncate">{labelText('labels.customColor')}</span>
                      </label>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">{labelText('labels.editorialFrame')}</Label>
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
            </TabsContent>

            <TabsContent value="text" className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cover-eyebrow" className="text-xs">
                    {labelText('labels.topBadgeSeriesEdition')}
                  </Label>
                  <Input
                    id="cover-eyebrow"
                    value={eyebrow}
                    onChange={(e) => setEyebrow(e.target.value)}
                    placeholder={labelText('labels.eGLivingListeningFirst')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cover-publisher" className="text-xs">
                    {labelText('labels.publisherImprintFooter')}
                  </Label>
                  <Input
                    id="cover-publisher"
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    placeholder={labelText('labels.eGColibriPress')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cover-title" className="text-xs">
                    {labelText('labels.title')}
                  </Label>
                  <Input
                    id="cover-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cover-author" className="text-xs">
                    {labelText('labels.author')}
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
                  {labelText('labels.subtitle')}
                </Label>
                <Input
                  id="cover-subtitle"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cover-tagline" className="text-xs">
                  {labelText('labels.additionalTextTagline')}
                </Label>
                <Textarea
                  id="cover-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder={labelText('labels.leaveBlankToUseText')}
                />
              </div>
            </TabsContent>

            <TabsContent value="position" className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-muted-foreground text-xs">
                  {labelText('labels.chooseWhichElementsToShow')}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 shrink-0 gap-1 text-xs"
                  onClick={() => setSlots({})}
                >
                  <RotateCcw className="size-3" />
                  {labelText('labels.restoreDefaults')}
                </Button>
              </div>

              <div className="space-y-2.5">
                {SLOT_EDITOR_ITEMS.map(({ key, label, hint }) => {
                  const slot = resolvedSlots[key]
                  return (
                    <div key={key} className="bg-surface/40 space-y-2.5 rounded-xl border p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">{label}</p>
                          <p className="text-muted-foreground text-xs">{hint}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={slot.visible}
                          onClick={() => patchSlot(key, { visible: !slot.visible })}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                            slot.visible ? 'bg-primary' : 'bg-muted-foreground/30'
                          }`}
                        >
                          <span
                            className={`bg-background inline-block size-3.5 transform rounded-full shadow-xs transition-transform ${
                              slot.visible ? 'translate-x-[18px]' : 'translate-x-[3px]'
                            }`}
                          />
                        </button>
                      </div>

                      {slot.visible && (
                        <div className="grid grid-cols-1 gap-2.5 border-t pt-2.5 sm:grid-cols-3">
                          <div className="space-y-1">
                            <span className="text-muted-foreground block text-xs font-medium uppercase">
                              {labelText('labels.zone')}
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              {(['top', 'middle', 'bottom'] as CoverSlotZone[]).map((z) => (
                                <button
                                  key={z}
                                  type="button"
                                  onClick={() => patchSlot(key, { zone: z })}
                                  className={`cursor-pointer rounded border px-1.5 py-1 text-xs font-medium transition-colors ${
                                    slot.zone === z
                                      ? 'border-primary bg-primary/10 text-foreground'
                                      : 'bg-card text-muted-foreground hover:bg-accent/50'
                                  }`}
                                >
                                  {z === 'top' ? 'Topo' : z === 'middle' ? 'Centro' : 'Rodapé'}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="text-muted-foreground block text-xs font-medium uppercase">
                              {labelText('labels.alignment')}
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              {(
                                [
                                  { id: 'left', Icon: AlignLeft },
                                  { id: 'center', Icon: AlignCenter },
                                  { id: 'right', Icon: AlignRight },
                                ] as Array<{ id: CoverSlotAlign; Icon: typeof AlignLeft }>
                              ).map(({ id, Icon }) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => patchSlot(key, { align: id })}
                                  className={`flex cursor-pointer items-center justify-center rounded border py-1 transition-colors ${
                                    slot.align === id
                                      ? 'border-primary bg-primary/10 text-foreground'
                                      : 'bg-card text-muted-foreground hover:bg-accent/50'
                                  }`}
                                >
                                  <Icon className="size-3.5" />
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-medium uppercase">
                              <span className="text-muted-foreground">{labelText('labels.verticalOffset')}</span>
                              <span className="font-mono">{slot.offsetY}px</span>
                            </div>
                            <input
                              type="range"
                              min={-60}
                              max={60}
                              step={2}
                              value={slot.offsetY}
                              onChange={(e) =>
                                patchSlot(key, { offsetY: Number(e.target.value) || 0 })
                              }
                              className="accent-primary w-full cursor-pointer"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </form>
  )
}

export function CoverConfigDialog({
  open,
  onOpenChange,
  bookMeta,
  onSave,
}: CoverConfigDialogProps) {
  const { t: labelText } = useI18n()
  const [busy, setBusy] = useState(false)

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return
        onOpenChange(next)
      }}
      preventOutsideDismiss={busy}
      title={labelText('labels.coverStudio')}
      description={labelText('labels.chooseALayoutUploadArtwork')}
      maxWidthClass="max-w-5xl"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {labelText('labels.cancel')}
          </Button>
          <Button type="submit" form="cover-config-form">
            {labelText('labels.applyToCover')}
          </Button>
        </>
      }
    >
      <CoverConfigEditor
        bookMeta={bookMeta}
        formId="cover-config-form"
        resetKey={open}
        onBusyChange={setBusy}
        onSubmit={(next) => {
          onSave(next)
          onOpenChange(false)
        }}
      />
    </AppDialog>
  )
}
