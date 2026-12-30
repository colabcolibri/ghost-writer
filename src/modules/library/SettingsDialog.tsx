import {isShowcase} from '@/lib/edition'
import {ConnectionsDialog} from '@/modules/mcp/Connections'
import {Plug} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Check, CheckCircle2, Copy, Cpu, Download, FolderOpen, Loader2, RotateCcw, Sparkles } from 'lucide-react'
import {
  AppDialog,
  Badge,
  Button,
  Input,
  Label,
  Progress,
} from '@/components'
import { useI18n } from '@/i18n'
import { bookRepository, type StudioRuntimeConfig } from '@/lib/book-repository'
import { buildMcpSetupPrompt, MCP_CONFIG_SNIPPET } from '@/lib/mcp-setup-prompt'
import {
  vectorRepository,
  type VectorModelDownloadProgress,
  type VectorModelPresetId,
  type VectorModelStatus,
} from '@/lib/vector-repository'
import { UpdateCheckerControl } from '@/modules/system/UpdateCheckerControl'

interface SettingsDialogProps {
  bookId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (next: StudioRuntimeConfig) => void
}

export function SettingsDialog({ bookId, open, onOpenChange, onSaved }: SettingsDialogProps) {
  const { t, locale } = useI18n()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)
  const [connections,showConnections]=useState(false)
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
  const [downloadingPreset, setDownloadingPreset] = useState<VectorModelPresetId | null>(null)
  const [downloadProgress, setDownloadProgress] = useState<VectorModelDownloadProgress | null>(null)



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

  async function handlePrepareVectorModel(presetId: VectorModelPresetId) {
    setDownloadingPreset(presetId)
    setDownloadProgress({ status: 'initiate', progress: 0 })
    setError(null)
    try {
      await vectorRepository.prepareModelStream(presetId, (evt) => {
        setDownloadProgress(evt)
      })
      setVectorModels((prev) =>
        prev.map((m) => (m.id === presetId ? { ...m, cached: true } : m)),
      )
      const refreshed = await vectorRepository.getModelsStatus()
      setVectorModels(refreshed.models)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setDownloadingPreset(null)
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
    void navigator.clipboard.writeText(MCP_CONFIG_SNIPPET).then(() => {
      setCopiedMcp(true)
      window.setTimeout(() => setCopiedMcp(false), 1800)
    })
  }

  function handleCopyPrompt() {
    const prompt = buildMcpSetupPrompt(locale)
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
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs cursor-pointer"
            >
              <RotateCcw className="size-3" />
              {t('settings.restoreDefault', { path: defaultBooksRoot })}
            </button>
          )}
          {envOverride && (
            <p className="text-amber-600 text-xs">{t('settings.envOverrideNote')}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="gw-default-author">{t('settings.defaultAuthorLabel')}</Label>
            <Input
              id="gw-default-author"
              value={defaultAuthor}
              onChange={(e) => setDefaultAuthor(e.target.value)}
              placeholder={t('library.author')}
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

        {!isShowcase && <Button type="button" variant="outline" onClick={()=>showConnections(true)}>
          <Plug/>{locale==='en'?'MCP connections':'Conexões MCP'}
        </Button>}
        <details className="space-y-3"><summary className="cursor-pointer text-sm">{locale==='en'?'Advanced · MCP and local search':'Avançado · MCP e busca local'}</summary>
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
          <pre className="whitespace-pre-wrap break-all font-mono text-xs">{MCP_CONFIG_SNIPPET}</pre>

          <div className="border-border/60 border-t pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-medium">{t('settings.promptTitle')}</p>
                <p className="text-muted-foreground text-xs">{t('settings.promptDesc')}</p>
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
        <div className="bg-muted/35 space-y-3 rounded-xl border p-3.5">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <Cpu className="text-muted-foreground size-3.5" />
              <Label className="text-xs font-semibold">
                {locale === 'en'
                  ? 'Local Vector Model (Non-Fiction)'
                  : 'Modelo Vetorial Local (Não-Ficção)'}
              </Label>
            </div>
            <p className="text-muted-foreground text-xs">
              {locale === 'en'
                ? 'Choose the default embedding model used to index chapters, concepts, and knowledge locally.'
                : 'Escolha o modelo padrão para indexar capítulos, conceitos e conhecimento localmente (.index/vectors.json).'}
            </p>
          </div>

          <div className="space-y-2">
            {(
              [
                {
                  id: 'bge-m3' as const,
                  title: 'Xenova/bge-m3',
                  dims: '1024d',
                  desc:
                    locale === 'en'
                      ? 'Best for PT-BR & long sections (~570 MB)'
                      : 'Recomendado para PT-BR e seções longas (~570 MB)',
                },
                {
                  id: 'multilingual-e5-base' as const,
                  title: 'Xenova/multilingual-e5-base',
                  dims: '768d',
                  desc:
                    locale === 'en'
                      ? 'Balanced speed & quality (~280 MB)'
                      : 'Equilibrado entre velocidade e precisão (~280 MB)',
                },
                {
                  id: 'multilingual-e5-small' as const,
                  title: 'Xenova/multilingual-e5-small',
                  dims: '384d',
                  desc:
                    locale === 'en'
                      ? 'Lightweight & fast (~120 MB)'
                      : 'Leve e rápido (~120 MB)',
                },
              ]
            ).map((opt) => {
              const selected = vectorPreset === opt.id
              const modelInfo = vectorModels.find((m) => m.id === opt.id)
              const isCached = Boolean(modelInfo?.cached)
              const isDownloadingThis = downloadingPreset === opt.id

              return (
                <div
                  key={opt.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => !downloadingPreset && setVectorPreset(opt.id)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !downloadingPreset) {
                      e.preventDefault()
                      setVectorPreset(opt.id)
                    }
                  }}
                  className={`cursor-pointer rounded-lg border px-3 py-2.5 transition-colors ${
                    selected
                      ? 'border-primary bg-primary/8'
                      : 'border-border/70 bg-background/60 hover:bg-accent/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${
                          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40'
                        }`}
                      >
                        {selected && <span className="size-1.5 rounded-full bg-current" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold">{opt.title}</span>
                          <Badge variant="secondary" className="px-1.5 py-0 font-mono text-xs">
                            {opt.dims}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">{opt.desc}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isCached ? (
                        <Badge
                          variant="outline"
                          className="gap-1 border-emerald-500/40 bg-emerald-500/12 text-xs text-emerald-700 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="size-3" />
                          {locale === 'en' ? 'Ready' : 'Pronto no cache'}
                        </Badge>
                      ) : (
                        <Button
                          type="button"
                          variant={selected ? 'default' : 'outline'}
                          size="sm"
                          className="h-7 gap-1.5 px-2.5 text-xs"
                          disabled={Boolean(downloadingPreset) || loading}
                          onClick={(e) => {
                            e.stopPropagation()
                            setVectorPreset(opt.id)
                            void handlePrepareVectorModel(opt.id)
                          }}
                        >
                          {isDownloadingThis ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Download className="size-3" />
                          )}
                          {isDownloadingThis
                            ? locale === 'en'
                              ? 'Downloading...'
                              : 'Baixando...'
                            : locale === 'en'
                              ? 'Download'
                              : 'Baixar'}
                        </Button>
                      )}
                    </div>
                  </div>

                  {isDownloadingThis && downloadProgress && (
                    <div className="mt-2.5 space-y-1 border-t border-border/50 pt-2">
                      <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs tabular-nums">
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
                </div>
              )
            })}
          </div>
        </div>

        </details>
        <UpdateCheckerControl variant="panel" />

        {error && <p className="text-destructive text-xs">{error}</p>}
      </form>
      {connections&&<ConnectionsDialog bookId={bookId} close={()=>showConnections(false)}/>}
    </AppDialog>
  )
}
