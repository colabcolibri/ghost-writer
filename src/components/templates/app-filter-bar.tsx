import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'

export interface AppFilterOption<T extends string> {
  value: T
  label: string
  count?: number
}

export interface AppFilterBarProps<T extends string> {
  options?: AppFilterOption<T>[]
  value?: T
  onChange?: (value: T) => void
  searchValue?: string
  onSearchChange?: (query: string) => void
  searchPlaceholder?: string
  actions?: ReactNode
  className?: string
}

export function AppFilterBar<T extends string>({
  options,
  value,
  onChange,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  actions,
  className,
}: AppFilterBarProps<T>) {
  const { t } = useI18n()
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {onSearchChange && (
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={searchValue ?? ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder || t('common.search')}
            className="h-8 pr-7 pl-8 text-xs"
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer"
              aria-label={t('common.clearSearch')}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {options && options.length > 0 && onChange && (
        <div className="bg-muted/70 flex flex-wrap items-center gap-1 rounded-md p-0.5">
          {options.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{opt.label}</span>
                {opt.count !== undefined && (
                  <span className="text-muted-foreground text-[10px] tabular-nums">
                    {opt.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  )
}
