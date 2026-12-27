import { Search } from 'lucide-react'
import { Input } from '@/components'

export function CatalogSearch({
  value,
  change,
  label,
  count,
  total,
}: {
  value: string
  change: (text: string) => void
  label: string
  count: number
  total: number
}) {
  return (
    <div className="relative min-w-0">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.stopPropagation()
            change('')
          }
        }}
        className="h-9 rounded-xl bg-background pl-9 pr-20 text-sm"
      />
      <span
        role="status"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground"
      >
        {count}/{total}
      </span>
    </div>
  )
}
