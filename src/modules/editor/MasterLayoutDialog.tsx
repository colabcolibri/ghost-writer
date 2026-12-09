import { useEffect, useState } from 'react'
import { AppDialog, Button, Input, Label } from '@/components'
import { DEFAULT_BOOK_LAYOUT, type BookLayoutConfig } from '@/types/book'

interface MasterLayoutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  layoutConfig: BookLayoutConfig
  onApply: (config: BookLayoutConfig) => void
}

export function MasterLayoutDialog({
  open,
  onOpenChange,
  layoutConfig,
  onApply,
}: MasterLayoutDialogProps) {
  const [draft, setDraft] = useState<BookLayoutConfig>(layoutConfig)

  useEffect(() => {
    if (open) setDraft(layoutConfig)
  }, [open, layoutConfig])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Configuração Master da Página"
      description="Define fonte, entrelinha e espaçamento de todo o livro na Prévia e no PDF."
      footer={
        <div className="flex w-full items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const resetConfig: BookLayoutConfig = {
                ...DEFAULT_BOOK_LAYOUT,
                imageStyle: draft.imageStyle,
              }
              setDraft(resetConfig)
              onApply(resetConfig)
            }}
          >
            Restaurar padrão
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                onApply(draft)
                onOpenChange(false)
              }}
            >
              Aplicar no livro
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="master-font-size">Tamanho da fonte (px)</Label>
          <Input
            id="master-font-size"
            type="number"
            min={12}
            max={20}
            step={0.5}
            value={draft.fontSize}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, fontSize: Number(e.target.value) || 15 }))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="master-line-height">Entrelinha</Label>
          <Input
            id="master-line-height"
            type="number"
            min={1.2}
            max={2.2}
            step={0.04}
            value={draft.lineHeight}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, lineHeight: Number(e.target.value) || 1.38 }))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="master-paragraph-gap">Espaço entre parágrafos (px)</Label>
          <Input
            id="master-paragraph-gap"
            type="number"
            min={0}
            max={24}
            step={1}
            value={draft.paragraphGap}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                paragraphGap: Math.max(0, Number(e.target.value) || 0),
              }))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="master-indent">Recuo 1ª linha (px)</Label>
          <Input
            id="master-indent"
            type="number"
            min={0}
            max={48}
            step={4}
            value={draft.firstLineIndent}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                firstLineIndent: Math.max(0, Number(e.target.value) || 0),
              }))
            }
          />
        </div>
      </div>
    </AppDialog>
  )
}
