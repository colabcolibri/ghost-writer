import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export interface MultiSelectOption<T extends string = string> {
  value: T
  label: string
  dotClass?: string
}

export interface AppMultiSelectProps<T extends string = string> {
  options: MultiSelectOption<T>[]
  value: T[]
  onChange: (next: T[]) => void
  placeholder: string
  clearLabel?: string
  className?: string
}

export function AppMultiSelect<T extends string = string>({
  options,
  value,
  onChange,
  placeholder,
  clearLabel = 'Limpar',
  className,
}: AppMultiSelectProps<T>) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function toggleOption(optValue: T) {
    if (value.includes(optValue)) {
      onChange(value.filter((v) => v !== optValue))
    } else {
      onChange([...value, optValue])
    }
  }

  const selectedOptions = options.filter((o) => value.includes(o.value))

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          'border-input bg-background hover:bg-accent/40 flex h-8 w-full items-center justify-between gap-2 rounded-md border px-2.5 text-xs shadow-xs transition-colors cursor-pointer',
          open && 'ring-ring/40 border-ring ring-2',
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {selectedOptions.length === 0 ? (
            <span className="text-muted-foreground truncate">{placeholder}</span>
          ) : selectedOptions.length === 1 ? (
            <>
              {selectedOptions[0].dotClass && (
                <span className={cn('size-2 shrink-0 rounded-full', selectedOptions[0].dotClass)} />
              )}
              <span className="truncate font-medium">{selectedOptions[0].label}</span>
            </>
          ) : (
            <>
              {selectedOptions[0].dotClass && (
                <span className={cn('size-2 shrink-0 rounded-full', selectedOptions[0].dotClass)} />
              )}
              <span className="truncate font-medium">{selectedOptions[0].label}</span>
              <Badge variant="secondary" className="h-4 px-1 text-[10px] tabular-nums">
                +{selectedOptions.length - 1}
              </Badge>
            </>
          )}
        </span>
        <ChevronDown className="text-muted-foreground size-3.5 shrink-0 opacity-70" />
      </button>

      {open && (
        <div className="bg-popover text-popover-foreground absolute top-full left-0 z-50 mt-1 min-w-full w-56 rounded-md border p-1 shadow-md">
          <div className="space-y-0.5">
            {options.map((opt) => {
              const checked = value.includes(opt.value)
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleOption(opt.value)}
                  className={cn(
                    'hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors cursor-pointer',
                    checked && 'bg-accent/60 font-medium',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-3.5 shrink-0 items-center justify-center rounded-[3px] border',
                      checked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40',
                    )}
                  >
                    {checked && <Check className="size-2.5" />}
                  </span>
                  {opt.dotClass && (
                    <span className={cn('size-2 shrink-0 rounded-full', opt.dotClass)} />
                  )}
                  <span className="truncate">{opt.label}</span>
                </button>
              )
            })}
          </div>
          {value.length > 0 && (
            <div className="mt-1 border-t pt-1">
              <button
                type="button"
                onClick={() => {
                  onChange([])
                  setOpen(false)
                }}
                className="text-muted-foreground hover:text-foreground hover:bg-accent/50 w-full rounded-sm px-2 py-1 text-left text-xs transition-colors cursor-pointer"
              >
                {clearLabel}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
