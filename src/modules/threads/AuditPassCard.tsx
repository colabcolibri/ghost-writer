import { useState } from 'react'
import { Check, ChevronDown, ChevronUp, Clock, Copy, Sparkles } from 'lucide-react'
import { Badge, Button } from '@/components'

interface AuditPassCardProps {
  title: string
  description: string
  badgeLabel?: string
  highlighted?: boolean
  lastRunLabel?: string
  neverRunLabel?: string
  summary?: string
  isEn: boolean
  copied: boolean
  runInChatLabel: string
  copyLabel: string
  copiedLabel: string
  onRunInChat?: () => void
  onCopy: () => void
}

export function AuditPassCard({
  title,
  description,
  badgeLabel,
  highlighted = false,
  lastRunLabel,
  neverRunLabel,
  summary,
  isEn,
  copied,
  runInChatLabel,
  copyLabel,
  copiedLabel,
  onRunInChat,
  onCopy,
}: AuditPassCardProps) {
  const [summaryOpen, setSummaryOpen] = useState(false)

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border p-4 ${
        highlighted ? 'border-primary/35 bg-primary/5' : 'bg-card'
      }`}
    >
      {/* Header + description at full width */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{title}</p>
          {badgeLabel && (
            <Badge variant="outline" className="text-[11px]">
              {badgeLabel}
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground text-xs leading-relaxed">{description}</p>
      </div>

      {/* Status + collapsible summary toggle */}
      {(lastRunLabel || neverRunLabel || summary) && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {(lastRunLabel || neverRunLabel) && (
              <span className="text-muted-foreground/85 inline-flex items-center gap-1.5 text-[11px]">
                <Clock className="size-3 shrink-0" />
                {lastRunLabel || neverRunLabel}
              </span>
            )}
            {summary && (
              <button
                type="button"
                onClick={() => setSummaryOpen((prev) => !prev)}
                className="text-primary hover:bg-primary/10 inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors"
              >
                {summaryOpen ? (
                  <>
                    <ChevronUp className="size-3.5" />
                    {isEn ? 'Hide AI summary' : 'Ocultar síntese da IA'}
                  </>
                ) : (
                  <>
                    <ChevronDown className="size-3.5" />
                    {isEn ? 'View AI summary' : 'Ver síntese da IA'}
                  </>
                )}
              </button>
            )}
          </div>

          {summary && summaryOpen && (
            <div className="bg-surface/80 text-foreground/90 rounded-lg border px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap">
              <span className="text-primary mr-1.5 font-semibold">
                {isEn ? 'AI summary:' : 'Síntese da IA:'}
              </span>
              {summary}
            </div>
          )}
        </div>
      )}

      {/* Clean aligned footer */}
      <div className="border-border/60 flex flex-wrap items-center justify-end gap-2 border-t pt-2.5">
        <Button
          type="button"
          variant={copied ? 'default' : 'outline'}
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={onCopy}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? copiedLabel : copyLabel}
        </Button>
        {onRunInChat && (
          <Button type="button" size="sm" className="h-8 gap-1.5 text-xs" onClick={onRunInChat}>
            <Sparkles className="size-3.5" />
            {runInChatLabel}
          </Button>
        )}
      </div>
    </div>
  )
}
