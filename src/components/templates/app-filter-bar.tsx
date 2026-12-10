import { AppFilterBar as CoreAppFilterBar, type AppFilterBarProps } from '@ghost/ui'
import { useI18n } from '@/i18n'

export type { AppFilterOption, AppFilterBarProps } from '@ghost/ui'

export function AppFilterBar<T extends string>(props: AppFilterBarProps<T>) {
  const { t } = useI18n()
  return (
    <CoreAppFilterBar
      {...props}
      searchPlaceholder={props.searchPlaceholder || t('common.search')}
      clearSearchLabel={props.clearSearchLabel || t('common.clearSearch')}
    />
  )
}
