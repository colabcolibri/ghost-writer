import type { ReactNode } from 'react'
import { AppDialog } from '@/components/templates/app-dialog'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'

export interface AppImageLightboxProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  imageUrl?: string | null
  alt?: string
  closeLabel?: string
  extraFooter?: ReactNode
}

export function AppImageLightbox({
  open,
  onClose,
  title,
  description,
  imageUrl,
  alt,
  closeLabel,
  extraFooter,
}: AppImageLightboxProps) {
  const { t } = useI18n()
  return (
    <AppDialog
      open={open}
      onOpenChange={(nextOpen) => !nextOpen && onClose()}
      title={title}
      description={description}
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          {extraFooter}
          <Button variant="outline" onClick={onClose}>
            {closeLabel || t('common.close')}
          </Button>
        </div>
      }
    >
      {imageUrl && (
        <div className="bg-muted/30 flex items-center justify-center rounded-lg border p-3">
          <img
            src={imageUrl}
            alt={alt || title}
            className="max-h-[65vh] w-auto max-w-full rounded object-contain"
          />
        </div>
      )}
    </AppDialog>
  )
}
