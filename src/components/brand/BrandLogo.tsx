import { cn } from '@ghost/ui/base'

interface BrandLogoProps {
  className?: string
  showWordmark?: boolean
  subtitle?: string
}

/**
 * Ghost Writer (GW) — Identidade visual oficial.
 */
export function BrandLogo({ className, showWordmark = true, subtitle }: BrandLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <img
        src="./gw-logo.jpg"
        alt="Ghost Writer (GW)"
        className="size-9 shrink-0 rounded-lg border border-border/70 object-cover shadow-xs"
      />
      {showWordmark && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="font-serif text-xl font-semibold tracking-tight">GW</span>
            <span className="text-muted-foreground text-xs font-medium">Ghost Writer</span>
          </div>
          {subtitle && <p className="text-muted-foreground text-xs">{subtitle}</p>}
        </div>
      )}
    </div>
  )
}
