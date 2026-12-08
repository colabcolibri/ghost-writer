import type { ReactNode } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface AppCardProps {
  title?: ReactNode
  description?: ReactNode
  headerAction?: ReactNode
  footer?: ReactNode
  accentColor?: string
  elevated?: boolean
  children: ReactNode
  className?: string
}

export function AppCard({
  title,
  description,
  headerAction,
  footer,
  accentColor,
  elevated = true,
  children,
  className,
}: AppCardProps) {
  return (
    <Card
      className={cn(
        'relative overflow-hidden',
        elevated && 'editorial-sheet',
        accentColor && 'pl-2',
        className,
      )}
    >
      {accentColor && (
        <div
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ backgroundColor: accentColor }}
        />
      )}
      {(title || description || headerAction) && (
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              {title && <CardTitle>{title}</CardTitle>}
              {description && <CardDescription>{description}</CardDescription>}
            </div>
            {headerAction}
          </div>
        </CardHeader>
      )}
      <CardContent>{children}</CardContent>
      {footer && <CardFooter className="border-t pt-3">{footer}</CardFooter>}
    </Card>
  )
}
