import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AppPanelSectionProps {
  title: string
  description?: string
  badge?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function AppPanelSection({
  title,
  description,
  badge,
  actions,
  children,
  className,
}: AppPanelSectionProps) {
  return (
    <section className={cn('bg-card space-y-4 rounded-xl border p-5 shadow-2xs', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-base font-semibold">{title}</h3>
            {badge}
          </div>
          {description && <p className="text-muted-foreground text-xs">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}
