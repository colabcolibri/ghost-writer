import { useEffect, useState } from 'react'
import {
  AppDialog,
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components'
import type { TagCategory } from '@/types/book'

interface MarkPassageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  quote: string
  categories: TagCategory[]
  onSave: (mark: { categoryId: string; quote: string; note: string }) => void
}

export function MarkPassageDialog({
  open,
  onOpenChange,
  quote,
  categories,
  onSave,
}: MarkPassageDialogProps) {
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (open) {
      setCategoryId(categories[0]?.id || '')
      setNote('')
    }
  }, [open, categories])

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!quote.trim() || !categoryId) return
    onSave({ categoryId, quote: quote.trim(), note: note.trim() })
    onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Marcar Trecho Específico"
      description="Classifique este trecho para acompanhar temas, habilidades ou revisões."
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="mark-passage-form" disabled={!categoryId}>
            Salvar Marcação
          </Button>
        </>
      }
    >
      <form id="mark-passage-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-muted/60 rounded-md border p-3 font-serif text-sm italic">
          “{quote}”
        </div>
        <div className="space-y-1.5">
          <Label>Categoria</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mark-note">Nota editorial (opcional)</Label>
          <Textarea
            id="mark-note"
            placeholder="Ex: Aqui aparece a habilidade #4 de escuta ativa..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </form>
    </AppDialog>
  )
}
