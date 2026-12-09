import type { ReactNode } from 'react'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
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
 * Reusable shadcn Popover template composed over official shadcn Popover primitives.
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
      <PopoverContent align={align} side={side} className={cn('space-y-2.5 p-3.5', className)}>
        {(title || description) && (
          <PopoverHeader className="border-b pb-2">
            {title && <PopoverTitle className="text-xs font-semibold">{title}</PopoverTitle>}
            {description && (
              <PopoverDescription className="text-[11px]">{description}</PopoverDescription>
            )}
          </PopoverHeader>
        )}
        {children}
      </PopoverContent>
    </Popover>
  )
}
