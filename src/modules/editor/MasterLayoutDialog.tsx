import { useEffect, useState } from 'react'
import { AppDialog, Button } from '@/components'
import { useI18n } from '@/i18n'
import { BookTypographySettings } from '@/modules/editorial/BookTypographySettings'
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
  const { t } = useI18n()
  const [draft, setDraft] = useState<BookLayoutConfig>(layoutConfig)

  useEffect(() => {
    if (open) setDraft(layoutConfig)
  }, [open, layoutConfig])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('overview.layoutMasterTitle')}
      description={t('overview.layoutMasterDesc')}
      maxWidthClass="max-w-2xl"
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
            {t('overview.imageResetDefault')}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                onApply(draft)
                onOpenChange(false)
              }}
            >
              {t('overview.layoutApplyBook')}
            </Button>
          </div>
        </div>
      }
    >
      <BookTypographySettings value={draft} onChange={setDraft} />
    </AppDialog>
  )
}
