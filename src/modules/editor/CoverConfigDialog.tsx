import { useEffect, useState } from 'react'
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
  Textarea,
} from '@/components'
import { bookRepository } from '@/lib/book-repository'
import type { BookAsset, BookCoverConfig, BookMeta, CoverLayoutId } from '@/types/book'

interface CoverConfigDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookMeta: BookMeta
  onSave: (coverConfig: BookCoverConfig) => void
}

const COVER_LAYOUT_OPTIONS: Array<{ id: CoverLayoutId; label: string }> = [
  { id: 'imagem-cheia', label: 'Imagem Cheia (texto sobreposto)' },
  { id: 'imagem-topo', label: 'Imagem no Topo + Texto abaixo' },
  { id: 'imagem-central', label: 'Clássico Emoldurado (imagem grande)' },
  { id: 'tipografico', label: 'Tipográfico (sem imagem)' },
]

export function CoverConfigDialog({
  open,
  onOpenChange,
  bookMeta,
  onSave,
}: CoverConfigDialogProps) {
  const existing = bookMeta.coverConfig
  const [assets, setAssets] = useState<BookAsset[]>([])
  const [layout, setLayout] = useState<CoverLayoutId>(existing?.layout || 'imagem-central')
  const [title, setTitle] = useState(existing?.title || bookMeta.title)
  const [subtitle, setSubtitle] = useState(existing?.subtitle || bookMeta.subtitle)
  const [author, setAuthor] = useState(existing?.author || bookMeta.author)
  const [tagline, setTagline] = useState(existing?.tagline || '')
  const [imageName, setImageName] = useState(existing?.imageName || '')
  const [textTone, setTextTone] = useState<'light' | 'dark'>(existing?.textTone || 'light')

  useEffect(() => {
    if (!open) return
    setLayout(existing?.layout || 'imagem-central')
    setTitle(existing?.title || bookMeta.title)
    setSubtitle(existing?.subtitle || bookMeta.subtitle)
    setAuthor(existing?.author || bookMeta.author)
    setTagline(existing?.tagline || '')
    setImageName(existing?.imageName || '')
    setTextTone(existing?.textTone || 'light')
    void bookRepository.listAssets(bookMeta.id).then(setAssets)
  }, [open, bookMeta, existing])

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onSave({
      layout,
      title: title.trim(),
      subtitle: subtitle.trim(),
      author: author.trim(),
      tagline: tagline.trim(),
      imageName: imageName === '__none__' ? '' : imageName,
      textTone,
    })
    onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Configurar Capa do Livro"
      description="Escolha o formato da capa, a imagem e os textos de apresentação."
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
      <form id="cover-config-form" onSubmit={handleSubmit} className="space-y-3.5">
        <div className="space-y-1.5">
          <Label>Formato da Capa</Label>
          <Select value={layout} onValueChange={(v) => setLayout(v as CoverLayoutId)}>
            <SelectTrigger>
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
        </div>

        {layout !== 'tipografico' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Imagem da Capa (Do Livro)</Label>
              <Select
                value={imageName || '__none__'}
                onValueChange={(v) => setImageName(v === '__none__' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Usar do texto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Usar imagem do .md</SelectItem>
                  {assets.map((a) => (
                    <SelectItem key={a.name} value={a.name}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {layout === 'imagem-cheia' && (
              <div className="space-y-1.5">
                <Label>Cor do texto sobre imagem</Label>
                <Select
                  value={textTone}
                  onValueChange={(v) => setTextTone(v as 'light' | 'dark')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Claro (branco)</SelectItem>
                    <SelectItem value="dark">Escuro (preto)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="cover-title">Título</Label>
            <Input
              id="cover-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cover-author">Autor</Label>
            <Input
              id="cover-author"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cover-subtitle">Subtítulo</Label>
          <Input
            id="cover-subtitle"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cover-tagline">Texto extra / Frase de capa</Label>
          <Textarea
            id="cover-tagline"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Deixe vazio para puxar o texto do arquivo da capa"
          />
        </div>
      </form>
    </AppDialog>
  )
}
