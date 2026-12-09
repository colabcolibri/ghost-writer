import { useState } from 'react'
import { AlertCircle, Loader2, Plus, X } from 'lucide-react'
import { AppDialog } from '@/components'
import type { AgentChatAttachment } from '@/lib/agent-repository'

export interface PendingChatAttachment {
  localId: string
  name: string
  previewUrl: string
  status: 'uploading' | 'ready' | 'error'
  attachment?: AgentChatAttachment
  error?: string
}

interface ChatAttachmentStripProps {
  items: Array<{
    key: string
    name: string
    src: string
    status?: 'uploading' | 'ready' | 'error'
    error?: string
  }>
  onRemove?: (key: string) => void
  onAddMore?: () => void
  addLabel?: string
  removeLabel?: string
  compact?: boolean
}

export function ChatAttachmentStrip({
  items,
  onRemove,
  onAddMore,
  addLabel = 'Adicionar imagem',
  removeLabel = 'Remover imagem',
  compact = false,
}: ChatAttachmentStripProps) {
  const [lightboxItem, setLightboxItem] = useState<{ src: string; name: string } | null>(null)

  if (items.length === 0) return null

  const thumbSize = compact ? 'size-16' : 'size-14'

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {items.map((item) => {
          const isUploading = item.status === 'uploading'
          const isError = item.status === 'error'
          return (
            <div
              key={item.key}
              className={`group relative ${thumbSize} shrink-0 rounded-xl border bg-muted/40 transition-all ${
                isError
                  ? 'border-destructive/60 ring-1 ring-destructive/30'
                  : 'border-border/80 hover:border-primary/50'
              }`}
              title={isError && item.error ? `${item.name} — ${item.error}` : item.name}
            >
              <button
                type="button"
                onClick={() => {
                  if (!isUploading && !isError) {
                    setLightboxItem({ src: item.src, name: item.name })
                  }
                }}
                className="block size-full overflow-hidden rounded-[11px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <img
                  src={item.src}
                  alt={item.name}
                  className={`size-full object-cover transition-transform duration-200 group-hover:scale-105 ${
                    isUploading ? 'opacity-50 blur-[0.5px]' : isError ? 'opacity-40 grayscale' : ''
                  }`}
                />
              </button>

              {isUploading && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[11px] bg-background/40">
                  <Loader2 className="text-foreground size-4 animate-spin" />
                </div>
              )}

              {isError && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[11px] bg-destructive/15">
                  <AlertCircle className="text-destructive size-4" />
                </div>
              )}

              {onRemove && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(item.key)
                  }}
                  aria-label={`${removeLabel}: ${item.name}`}
                  title={removeLabel}
                  className="bg-foreground text-background hover:bg-destructive hover:text-destructive-foreground absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-background shadow-sm transition-colors cursor-pointer"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          )
        })}

        {onAddMore && (
          <button
            type="button"
            onClick={onAddMore}
            title={addLabel}
            aria-label={addLabel}
            className={`text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-accent/50 flex ${thumbSize} shrink-0 items-center justify-center rounded-xl border border-dashed border-border transition-colors cursor-pointer`}
          >
            <Plus className="size-4" />
          </button>
        )}
      </div>

      <AppDialog
        open={Boolean(lightboxItem)}
        onOpenChange={(open) => {
          if (!open) setLightboxItem(null)
        }}
        title={lightboxItem?.name || ''}
        maxWidthClass="sm:max-w-3xl"
      >
        {lightboxItem && (
          <div className="flex max-h-[75vh] items-center justify-center overflow-auto rounded-lg bg-muted/30 p-2">
            <img
              src={lightboxItem.src}
              alt={lightboxItem.name}
              className="max-h-[70vh] max-w-full rounded-md object-contain"
            />
          </div>
        )}
      </AppDialog>
    </>
  )
}
