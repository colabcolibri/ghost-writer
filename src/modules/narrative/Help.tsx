import { Info } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger, Button, AppSelect } from '@/components'
import type { ComponentProps } from 'react'
export function Help({ label, text }: { label: string; text: string }) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            className="size-6 shrink-0 text-muted-foreground"
            variant="ghost"
            size="icon"
            aria-label={'Info · ' + label}
          />
        }
      >
        <Info className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="max-w-[min(19rem,85vw)] space-y-1 p-4 text-sm">
        <strong>{label}</strong>
        <p>{text}</p>
      </PopoverContent>
    </Popover>
  )
}
export function GuidedSelect({
  help,
  ...props
}: ComponentProps<typeof AppSelect> & { help: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center gap-1 text-xs font-medium">
        {props.ariaLabel}
        <Help label={props.ariaLabel ?? ''} text={help} />
      </div>
      <AppSelect {...props} />
    </div>
  )
}
