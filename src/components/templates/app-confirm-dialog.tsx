import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { AppDialog } from '@/components/templates/app-dialog'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

export interface AppConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  /** Optional safety word/name that must match before confirming */
  confirmMatchText?: string
  onConfirm: () => void | Promise<void>
}

export function AppConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = true,
  confirmMatchText,
  onConfirm,
}: AppConfirmDialogProps) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setTyped('')
      setBusy(false)
    }
  }, [open])

  const matches = !confirmMatchText || typed.trim() === confirmMatchText.trim()

  async function handleConfirm() {
    if (!matches || busy) return
    setBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            disabled={!matches || busy}
            onClick={() => void handleConfirm()}
          >
            {busy ? 'Processando...' : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {destructive && (
          <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-md px-3 py-2 text-xs">
            <AlertTriangle className="size-4 shrink-0" />
            <span>Esta ação não pode ser desfeita.</span>
          </div>
        )}
        {confirmMatchText && (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-match-input">
              Digite <strong>{confirmMatchText}</strong> para confirmar:
            </Label>
            <Input
              id="confirm-match-input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={confirmMatchText}
              autoComplete="off"
            />
          </div>
        )}
      </div>
    </AppDialog>
  )
}
