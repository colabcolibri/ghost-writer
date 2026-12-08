import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface AppPageHeaderProps {
  title: string
  subtitle?: string
  leading?: ReactNode
  badge?: ReactNode
  onBack?: () => void
  backLabel?: string
  actions?: ReactNode
  className?: string
}

export function AppPageHeader({
  title,
  subtitle,
  leading,
  badge,
  onBack,
  backLabel = 'Voltar',
  actions,
  className,
}: AppPageHeaderProps) {
  return (
    <header
      className={cn(
        'border-border/70 bg-card/80 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-sm sm:px-6',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {onBack && (
          <Button variant="ghost" size="sm" onClick={onBack} className="h-8 px-2">
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">{backLabel}</span>
          </Button>
        )}
        {leading}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-serif text-base font-semibold sm:text-lg">{title}</h1>
            {badge}
          </div>
          {subtitle && (
            <p className="text-muted-foreground truncate text-xs">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
