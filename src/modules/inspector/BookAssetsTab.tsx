import { useCallback, useEffect, useRef, useState } from 'react'
import { ImagePlus, Plus, Trash2, Upload } from 'lucide-react'
import {
  AppDialog,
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
import { formatImageMarkdown, type IllustrationMode } from '@/lib/markdown-utils'
import { cn } from '@/lib/utils'
import type { BookAsset } from '@/types/book'

interface BookAssetsTabProps {
  bookId: string
  hasActiveChapter: boolean
  onInsertMarkdown: (snippet: string) => void
}

type AssetSection = 'assets' | 'references'

export function BookAssetsTab({
  bookId,
  hasActiveChapter,
  onInsertMarkdown,
}: BookAssetsTabProps) {
  const [section, setSection] = useState<AssetSection>('assets')
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [references, setReferences] = useState<BookAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [insertTarget, setInsertTarget] = useState<BookAsset | null>(null)
  const [caption, setCaption] = useState('')
  const [mode, setMode] = useState<IllustrationMode>('inline')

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
  }

  function handleConfirmInsert(event: React.FormEvent) {
    event.preventDefault()
    if (!insertTarget) return
    const markdown = formatImageMarkdown(insertTarget.name, caption, mode)
    onInsertMarkdown(markdown)
    setInsertTarget(null)
  }

  const activeList = section === 'assets' ? assets : references

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-border/50 space-y-2 border-b px-3 py-2">
        <div className="bg-muted flex h-7 items-center rounded-md p-0.5">
          <button
            type="button"
            onClick={() => setSection('assets')}
            className={cn(
              'h-6 flex-1 rounded-sm text-xs font-medium transition-colors cursor-pointer',
              section === 'assets'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Do Livro ({assets.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('references')}
            className={cn(
              'h-6 flex-1 rounded-sm text-xs font-medium transition-colors cursor-pointer',
              section === 'references'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Referências ({references.length})
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-xs">
            {section === 'assets' ? 'Ilustrações publicáveis' : 'Guia visual (IA e humanos)'}
          </span>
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
            className="h-7 text-xs"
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
        ) : activeList.length === 0 ? (
          <div className="space-y-3 py-8 text-center">
            <ImagePlus className="text-muted-foreground mx-auto size-8 opacity-60" />
            <p className="text-muted-foreground text-xs">
              {section === 'assets'
                ? 'Nenhuma ilustração no livro ainda.'
                : 'Nenhuma imagem de referência cadastrada ainda.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeList.map((item) => (
              <div key={item.name} className="bg-card space-y-2 rounded-lg border p-2.5">
                <div className="bg-muted/40 overflow-hidden rounded-md border">
                  <img src={item.url} alt={item.name} className="h-32 w-full object-contain" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium" title={item.name}>
                    {item.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {section === 'assets' && hasActiveChapter && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => openInsertDialog(item)}
                      >
                        <Plus className="size-3" />
                        Inserir
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="text-muted-foreground hover:text-destructive p-1 cursor-pointer"
                      title="Excluir imagem"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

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
            <Label>Formato na página</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as IllustrationMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inline">No meio do texto (padrão)</SelectItem>
                <SelectItem value="opening">Abertura / Destaque maior</SelectItem>
                <SelectItem value="full-page">Página inteira dedicada</SelectItem>
              </SelectContent>
            </Select>
          </div>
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
    </div>
  )
}
