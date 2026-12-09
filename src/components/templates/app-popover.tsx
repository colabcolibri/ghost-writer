import type { ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface AppPopoverProps {
  trigger: ReactNode
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
}

/**
 * Reusable shadcn Popover template with optional header (title + description)
 * and structured content area.
 */
export function AppPopover({
  trigger,
  title,
  description,
  children,
  align = 'start',
  side = 'bottom',
  className,
}: AppPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} side={side} className={cn('space-y-2.5', className)}>
        {(title || description) && (
          <div className="space-y-0.5 border-b pb-2">
            {title && <p className="text-xs font-semibold">{title}</p>}
            {description && <p className="text-muted-foreground text-[11px]">{description}</p>}
          </div>
        )}
        {children}
      </PopoverContent>
    </Popover>
  )
}
