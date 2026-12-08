import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AppShellProps {
  header: ReactNode
  sidebar?: ReactNode
  inspector?: ReactNode
  sidebarOpen?: boolean
  inspectorOpen?: boolean
  children: ReactNode
  className?: string
}

export function AppShell({
  header,
  sidebar,
  inspector,
  sidebarOpen = true,
  inspectorOpen = true,
  children,
  className,
}: AppShellProps) {
  return (
    <div className={cn('bg-background text-foreground flex h-dvh flex-col overflow-hidden', className)}>
      <header className="no-print bg-card/80 border-border/60 flex h-12 shrink-0 items-center justify-between gap-4 border-b px-4 backdrop-blur-sm">
        {header}
      </header>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {sidebar && sidebarOpen && (
          <aside className="no-print bg-surface border-border/60 hidden w-68 shrink-0 flex-col border-r md:flex">
            {sidebar}
          </aside>
        )}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
        {inspector && inspectorOpen && (
          <aside className="no-print bg-surface border-border/60 hidden w-[348px] shrink-0 flex-col border-l lg:flex">
            {inspector}
          </aside>
        )}
      </div>
    </div>
  )
}
