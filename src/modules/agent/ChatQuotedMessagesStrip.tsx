import { CornerUpLeft, X } from 'lucide-react'
import type { QuotedChatMessage } from '@/lib/agent-chat-store'
import { cn } from '@/lib/utils'

interface ChatQuotedMessagesStripProps {
  quotes: QuotedChatMessage[]
  isEn: boolean
  compact?: boolean
  onRemove?: (id: string) => void
  onJumpToMessage?: (id: string) => void
}

export function ChatQuotedMessagesStrip({
  quotes,
  isEn,
  compact = false,
  onRemove,
  onJumpToMessage,
}: ChatQuotedMessagesStripProps) {
  if (quotes.length === 0) return null

  return (
    <div className={cn('space-y-1', compact ? 'mb-1.5' : '')}>
      {quotes.map((q) => {
        const who =
          q.role === 'user'
            ? isEn
              ? 'You'
              : 'Você'
            : isEn
              ? 'Assistant'
              : 'Assistente'

        return (
          <div
            key={q.id}
            className={cn(
              'border-l-primary/60 bg-muted/55 flex items-center justify-between gap-2 rounded-r-md border-l-2 px-2.5 py-1 text-xs',
              compact && 'bg-background/55',
            )}
          >
            <button
              type="button"
              disabled={!onJumpToMessage}
              onClick={() => onJumpToMessage?.(q.id)}
              className={cn(
                'min-w-0 flex-1 text-left',
                onJumpToMessage ? 'cursor-pointer hover:opacity-85' : 'cursor-default',
              )}
            >
              <div className="text-muted-foreground flex items-center gap-1 text-[11px] font-medium">
                <CornerUpLeft className="size-3 shrink-0" />
                <span>{who}</span>
              </div>
              <p className="text-foreground/85 line-clamp-1 text-xs">{q.excerpt}</p>
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(q.id)}
                className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer rounded p-0.5 transition-colors"
                title={isEn ? 'Remove reference' : 'Remover referência'}
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
