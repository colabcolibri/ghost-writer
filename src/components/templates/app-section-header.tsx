import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AppSectionHeaderProps {
  title: string
  subtitle?: string
  action?: ReactNode
  className?: string
}

export function AppSectionHeader({ title, subtitle, action, className }: AppSectionHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="text-muted-foreground text-xs">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  )
}
