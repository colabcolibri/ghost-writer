import { AppImageLightbox as CoreAppImageLightbox, type AppImageLightboxProps } from '@ghost/ui'
import { useI18n } from '@/i18n'

export type { AppImageLightboxProps } from '@ghost/ui'

export function AppImageLightbox(props: AppImageLightboxProps) {
  const { t } = useI18n()
  return (
    <CoreAppImageLightbox
      {...props}
      closeLabel={props.closeLabel || t('common.close')}
    />
  )
}
