import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface AppStatCardProps {
  label: string
  value: string | number
  hint?: string
  icon?: ReactNode
  className?: string
}

export function AppStatCard({ label, value, hint, icon, className }: AppStatCardProps) {
  return (
    <Card className={cn('gap-2 py-4', className)}>
      <CardContent className="flex items-start justify-between gap-3 px-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-muted-foreground truncate text-xs font-medium">{label}</p>
          <p className="truncate text-2xl font-semibold tracking-tight">{value}</p>
          {hint && <p className="text-muted-foreground truncate text-xs">{hint}</p>}
        </div>
        {icon && (
          <div className="bg-secondary text-secondary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
            {icon}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
