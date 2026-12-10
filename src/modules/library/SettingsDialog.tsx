import { useEffect, useState } from 'react'
import { Check, Copy, Cpu, Download, FolderOpen, Loader2, RotateCcw, Sparkles } from 'lucide-react'
import {
  AppDialog,
  Badge,
  Button,
  Input,
  Label,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useI18n } from '@/i18n'
import { bookRepository, type StudioRuntimeConfig } from '@/lib/book-repository'
import { buildMcpSetupPrompt } from '@/lib/mcp-setup-prompt'
import {
  vectorRepository,
  type VectorModelDownloadProgress,
  type VectorModelPresetId,
  type VectorModelStatus,
} from '@/lib/vector-repository'
import { UpdateCheckerControl } from '@/modules/system/UpdateCheckerControl'

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (next: StudioRuntimeConfig) => void
}

export function SettingsDialog({ open, onOpenChange, onSaved }: SettingsDialogProps) {
  const { t, locale } = useI18n()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)
  const [copiedMcp, setCopiedMcp] = useState(false)
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [booksDir, setBooksDir] = useState('')
  const [defaultBooksRoot, setDefaultBooksRoot] = useState('')
  const [envOverride, setEnvOverride] = useState(false)
  const [defaultAuthor, setDefaultAuthor] = useState('')
  const [defaultTargetWords, setDefaultTargetWords] = useState('45000')
  const [vectorPreset, setVectorPreset] = useState<VectorModelPresetId>('bge-m3')
  const [vectorModels, setVectorModels] = useState<VectorModelStatus[]>([])
  const [downloadingModel, setDownloadingModel] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<VectorModelDownloadProgress | null>(null)

  const mcpUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/mcp` : 'http://127.0.0.1:6010/mcp'

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError(null)
    void bookRepository
      .getConfig()
      .then((res) => {
        setBooksDir(res.config.booksDir || res.booksRoot || '')
        setDefaultBooksRoot(res.defaultBooksRoot || '')
        setEnvOverride(Boolean(res.envOverride))
        setDefaultAuthor(res.config.defaultAuthor || '')
        setDefaultTargetWords(String(res.config.defaultTargetWords || 45000))
        setVectorPreset(res.config.vectorModelPreset || 'bge-m3')
      })
      .finally(() => setLoading(false))
    void vectorRepository
      .getModelsStatus()
      .then((res) => {
        setVectorModels(res.models)
        if (res.activePreset) setVectorPreset(res.activePreset)
      })
      .catch(() => undefined)
  }, [open])

  async function handlePrepareVectorModel() {
    setDownloadingModel(true)
    setDownloadProgress({ status: 'initiate', progress: 0 })
    setError(null)
    try {
      await vectorRepository.prepareModelStream(vectorPreset, (evt) => {
        setDownloadProgress(evt)
      })
      setVectorModels((prev) =>
        prev.map((m) => (m.id === vectorPreset ? { ...m, cached: true } : m)),
      )
      const refreshed = await vectorRepository.getModelsStatus()
      setVectorModels(refreshed.models)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setDownloadingModel(false)
      setDownloadProgress(null)
    }
  }

  async function handlePickFolder() {
    setPicking(true)
    setError(null)
    try {
      const res = await bookRepository.pickFolder()
      if (res.path) {
        setBooksDir(res.path)
      } else if (res.unsupported) {
        setError(t('settings.pickUnsupported'))
      }
    } finally {
      setPicking(false)
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const cleanedDir =
        booksDir.trim() && booksDir.trim() !== defaultBooksRoot ? booksDir.trim() : undefined
      const saved = await bookRepository.saveConfig({
        booksDir: cleanedDir,
        defaultAuthor: defaultAuthor.trim() || undefined,
        defaultTargetWords: Number(defaultTargetWords) || undefined,
        vectorModelPreset: vectorPreset,
      })
      onSaved?.(saved)
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('settings.saveError'))
    } finally {
      setSaving(false)
    }
  }

  function handleCopyMcp() {
    void navigator.clipboard.writeText(mcpUrl).then(() => {
      setCopiedMcp(true)
      window.setTimeout(() => setCopiedMcp(false), 1800)
    })
  }

  function handleCopyPrompt() {
    const prompt = buildMcpSetupPrompt(mcpUrl, booksDir || defaultBooksRoot, locale)
    void navigator.clipboard.writeText(prompt).then(() => {
      setCopiedPrompt(true)
      window.setTimeout(() => setCopiedPrompt(false), 2000)
    })
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('settings.title')}
      description={t('settings.description')}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="gw-settings-form" disabled={saving || loading}>
            {saving ? t('settings.savingButton') : t('settings.saveButton')}
          </Button>
        </>
      }
    >
      <form id="gw-settings-form" onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="gw-books-dir">{t('settings.booksDirLabel')}</Label>
          <div className="flex gap-2">
            <Input
              id="gw-books-dir"
              value={booksDir}
              onChange={(e) => setBooksDir(e.target.value)}
              placeholder={t('settings.booksDirPlaceholder')}
              className="font-mono text-xs"
              disabled={loading || envOverride}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={loading || picking || envOverride}
              onClick={() => void handlePickFolder()}
            >
              <FolderOpen className="size-3.5" />
              {picking ? t('settings.pickingFolder') : t('settings.pickFolder')}
            </Button>
          </div>
          {defaultBooksRoot && booksDir !== defaultBooksRoot && !envOverride && (
            <button
              type="button"
              onClick={() => setBooksDir(defaultBooksRoot)}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[11px] cursor-pointer"
            >
              <RotateCcw className="size-3" />
              {t('settings.restoreDefault', { path: defaultBooksRoot })}
            </button>
          )}
          {envOverride && (
            <p className="text-amber-600 text-[11px]">{t('settings.envOverrideNote')}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="gw-default-author">{t('settings.defaultAuthorLabel')}</Label>
            <Input
              id="gw-default-author"
              value={defaultAuthor}
              onChange={(e) => setDefaultAuthor(e.target.value)}
              placeholder="Sérgio Luciano Jr."
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gw-default-words">{t('settings.defaultWordsLabel')}</Label>
            <Input
              id="gw-default-words"
              type="number"
              min={1000}
              step={1000}
              value={defaultTargetWords}
              onChange={(e) => setDefaultTargetWords(e.target.value)}
              disabled={loading}
            />
          </div>
        </div>

        <div className="bg-muted/40 space-y-2.5 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs">{t('settings.mcpLabel')}</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2 text-xs"
              onClick={handleCopyMcp}
            >
              {copiedMcp ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              {copiedMcp ? t('settings.urlCopied') : t('settings.copyUrl')}
            </Button>
          </div>
          <code className="block truncate font-mono text-xs">{mcpUrl}</code>

          <div className="border-border/60 border-t pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-medium">{t('settings.promptTitle')}</p>
                <p className="text-muted-foreground text-[11px]">{t('settings.promptDesc')}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 shrink-0 gap-1.5 text-xs"
                onClick={handleCopyPrompt}
              >
                {copiedPrompt ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Sparkles className="size-3.5" />
                )}
                {copiedPrompt ? t('settings.promptCopied') : t('settings.copyPrompt')}
              </Button>
            </div>
          </div>
        </div>

        {/* Vector Embeddings Master Config (Non-Fiction) */}
        <div className="bg-muted/40 space-y-2.5 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Cpu className="size-3.5 text-muted-foreground" />
              <Label className="text-xs">
                {locale === 'en'
                  ? 'Local Vector Model (Non-Fiction)'
                  : 'Modelo Vetorial Local (Não-Ficção)'}
              </Label>
            </div>
            {(() => {
              const current = vectorModels.find((m) => m.id === vectorPreset)
              return current ? (
                <Badge variant="outline" className="text-[11px]">
                  {current.cached
                    ? locale === 'en'
                      ? 'Cached locally'
                      : 'Pronto no cache'
                    : locale === 'en'
                      ? 'Not downloaded'
                      : 'Não baixado'}
                </Badge>
              ) : null
            })()}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={vectorPreset}
              onValueChange={(v) => setVectorPreset(v as VectorModelPresetId)}
              disabled={loading || downloadingModel}
            >
              <SelectTrigger className="h-8 flex-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bge-m3">
                  Xenova/bge-m3 · 1024d (Recomendado PT-BR)
                </SelectItem>
                <SelectItem value="multilingual-e5-base">
                  Xenova/multilingual-e5-base · 768d (Médio)
                </SelectItem>
                <SelectItem value="multilingual-e5-small">
                  Xenova/multilingual-e5-small · 384d (Leve)
                </SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 shrink-0 gap-1.5 text-xs"
              disabled={downloadingModel || loading}
              onClick={() => void handlePrepareVectorModel()}
            >
              {downloadingModel ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              {downloadingModel
                ? locale === 'en'
                  ? 'Downloading...'
                  : 'Baixando...'
                : locale === 'en'
                  ? 'Download model'
                  : 'Baixar modelo'}
            </Button>
          </div>
          {downloadingModel && downloadProgress && (
            <div className="space-y-1.5 pt-1">
              <div className="text-muted-foreground flex items-center justify-between gap-2 text-[11px] tabular-nums">
                <span className="truncate font-mono">
                  {downloadProgress.file ||
                    (locale === 'en' ? 'Preparing model...' : 'Preparando modelo...')}
                </span>
                <span className="shrink-0">
                  {typeof downloadProgress.loaded === 'number' &&
                  typeof downloadProgress.total === 'number' &&
                  downloadProgress.total > 0
                    ? `${(downloadProgress.loaded / 1048576).toFixed(1)} / ${(downloadProgress.total / 1048576).toFixed(1)} MB · `
                    : ''}
                  {typeof downloadProgress.progress === 'number'
                    ? `${Math.round(downloadProgress.progress)}%`
                    : ''}
                </span>
              </div>
              <Progress value={Math.round(downloadProgress.progress || 0)} className="h-1.5" />
            </div>
          )}
          <p className="text-muted-foreground text-[11px]">
            {locale === 'en'
              ? 'Used to index chapters, concepts, and knowledge locally on disk (.index/vectors.json).'
              : 'Usado para indexar capítulos, conceitos e conhecimento localmente (.index/vectors.json).'}
          </p>
        </div>

        <UpdateCheckerControl variant="panel" />

        {error && <p className="text-destructive text-xs">{error}</p>}
      </form>
    </AppDialog>
  )
}
