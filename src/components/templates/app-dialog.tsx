import type { ReactNode } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

export interface AppDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  maxWidthClass?: string
  scrollable?: boolean
  preventOutsideDismiss?: boolean
}

export function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
  scrollable = true,
  preventOutsideDismiss = false,
}: AppDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(maxWidthClass, 'flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0')}
        onInteractOutside={
          preventOutsideDismiss
            ? (e) => {
                e.preventDefault()
              }
            : undefined
        }
        onFocusOutside={
          preventOutsideDismiss
            ? (e) => {
                e.preventDefault()
              }
            : undefined
        }
      >
        <DialogHeader className="shrink-0 px-6 pt-6 pr-12 pb-3">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {scrollable ? (
          <ScrollArea className="max-h-[65vh] w-full">
            <div className="px-6 py-2">{children}</div>
          </ScrollArea>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-6 py-2">{children}</div>
        )}

        {footer && (
          <DialogFooter className="shrink-0 px-6 pt-3 pb-6">{footer}</DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
