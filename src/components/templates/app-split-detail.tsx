import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface AppSplitDetailProps {
  list: ReactNode
  detail: ReactNode | null
  emptyDetail?: ReactNode
  listWidthClass?: string
  className?: string
}

/**
 * Reusable Master-Detail layout shell.
 * Left pane renders a compact scannable list; right pane stays sticky with full item details.
 */
export function AppSplitDetail({
  list,
  detail,
  emptyDetail,
  listWidthClass = 'lg:grid-cols-[360px_1fr]',
  className,
}: AppSplitDetailProps) {
  return (
    <div className={cn('grid items-start gap-5', listWidthClass, className)}>
      <Card className="editorial-sheet overflow-hidden">
        <CardContent className="divide-y p-1.5">{list}</CardContent>
      </Card>

      <div className="lg:sticky lg:top-6">
        {detail ||
          emptyDetail || (
            <Card className="editorial-sheet">
              <CardContent className="text-muted-foreground py-12 text-center text-sm">
                Selecione um item à esquerda para ver os detalhes.
              </CardContent>
            </Card>
          )}
      </div>
    </div>
  )
}
