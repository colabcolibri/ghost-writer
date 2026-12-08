import { useEffect, useState } from 'react'
import { Check, Copy, FolderOpen, RotateCcw, Sparkles } from 'lucide-react'
import { AppDialog, Button, Input, Label } from '@/components'
import { bookRepository, type StudioRuntimeConfig } from '@/lib/book-repository'
import { buildMcpSetupPrompt } from '@/lib/mcp-setup-prompt'

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (next: StudioRuntimeConfig) => void
}

export function SettingsDialog({ open, onOpenChange, onSaved }: SettingsDialogProps) {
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
      })
      .finally(() => setLoading(false))
  }, [open])

  async function handlePickFolder() {
    setPicking(true)
    setError(null)
    try {
      const res = await bookRepository.pickFolder()
      if (res.path) {
        setBooksDir(res.path)
      } else if (res.unsupported) {
        setError('Seletor nativo disponível apenas no macOS. Cole o caminho da pasta acima.')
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
      })
      onSaved?.(saved)
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar configurações')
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
    const prompt = buildMcpSetupPrompt(mcpUrl, booksDir || defaultBooksRoot)
    void navigator.clipboard.writeText(prompt).then(() => {
      setCopiedPrompt(true)
      window.setTimeout(() => setCopiedPrompt(false), 2000)
    })
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Configurações Gerais"
      description="Persistidas localmente em .gw-config.json (aplicadas ao Studio e ao MCP)."
      maxWidthClass="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="gw-settings-form" disabled={saving || loading}>
            {saving ? 'Salvando...' : 'Salvar configurações'}
          </Button>
        </>
      }
    >
      <form id="gw-settings-form" onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="gw-books-dir">Pasta onde os livros são salvos</Label>
          <div className="flex gap-2">
            <Input
              id="gw-books-dir"
              value={booksDir}
              onChange={(e) => setBooksDir(e.target.value)}
              placeholder="/caminho/para/seus/livros"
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
              {picking ? 'Abrindo...' : 'Escolher'}
            </Button>
          </div>
          {defaultBooksRoot && booksDir !== defaultBooksRoot && !envOverride && (
            <button
              type="button"
              onClick={() => setBooksDir(defaultBooksRoot)}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[11px] cursor-pointer"
            >
              <RotateCcw className="size-3" />
              Restaurar pasta padrão ({defaultBooksRoot})
            </button>
          )}
          {envOverride && (
            <p className="text-amber-600 text-[11px]">
              Sobrescrita pela variável de ambiente <code>GW_BOOKS_DIR</code>.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="gw-default-author">Autor padrão (novos livros)</Label>
            <Input
              id="gw-default-author"
              value={defaultAuthor}
              onChange={(e) => setDefaultAuthor(e.target.value)}
              placeholder="Sérgio Luciano Jr."
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gw-default-words">Meta de palavras padrão</Label>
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
            <Label className="text-xs">Endpoint MCP local (Streamable HTTP)</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2 text-xs"
              onClick={handleCopyMcp}
            >
              {copiedMcp ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              {copiedMcp ? 'URL copiada' : 'Copiar URL'}
            </Button>
          </div>
          <code className="block truncate font-mono text-xs">{mcpUrl}</code>

          <div className="border-border/60 border-t pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-medium">Prompt pronto para sua IA</p>
                <p className="text-muted-foreground text-[11px]">
                  Cole na sua IA: ela pergunta se instala global ou local, configura e valida o MCP.
                </p>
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
                {copiedPrompt ? 'Prompt copiado!' : 'Copiar prompt'}
              </Button>
            </div>
          </div>
        </div>

        {error && <p className="text-destructive text-xs">{error}</p>}
      </form>
    </AppDialog>
  )
}
