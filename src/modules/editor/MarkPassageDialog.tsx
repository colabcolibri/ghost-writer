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
import { useI18n } from '@/i18n'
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
  const { t } = useI18n()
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
      title={t('editor.markDialogTitle')}
      description={t('editor.markDialogDesc')}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="mark-passage-form" disabled={!categoryId}>
            {t('editor.markSaveButton')}
          </Button>
        </>
      }
    >
      <form id="mark-passage-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-muted/60 rounded-md border p-3 font-serif text-sm italic">
          “{quote}”
        </div>
        <div className="space-y-1.5">
          <Label>{t('editor.markCategoryLabel')}</Label>
          <Select value={categoryId} onValueChange={(v) => v !== null && setCategoryId(v)}>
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
          <Label htmlFor="mark-note">{t('editor.markNoteLabel')}</Label>
          <Textarea
            id="mark-note"
            placeholder={t('editor.markNotePh')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </form>
    </AppDialog>
  )
}
