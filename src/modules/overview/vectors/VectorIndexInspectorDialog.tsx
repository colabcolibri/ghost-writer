import { useMemo, useState } from 'react'
import { Cpu, Layers } from 'lucide-react'
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ScrollArea,
} from '@/components'
import type { VectorAnalysisReport } from '@/lib/vector-repository'

interface VectorIndexInspectorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  report: VectorAnalysisReport | null
  chapterLabel: (chapterId: string) => string
  onOpenChapter: (chapterId: string) => void
  isEn: boolean
}

export function VectorIndexInspectorDialog({
  open,
  onOpenChange,
  report,
  chapterLabel,
  onOpenChapter,
  isEn,
}: VectorIndexInspectorDialogProps) {
  const [sourceFilter, setSourceFilter] = useState<'all' | 'chapter' | 'concept' | 'knowledge'>('all')

  const filteredChunks = useMemo(() => {
    if (!report?.chunks) return []
    if (sourceFilter === 'all') return report.chunks
    return report.chunks.filter((c) => c.sourceType === sourceFilter)
  }, [report?.chunks, sourceFilter])

  const sourceLabel = (sourceType: 'chapter' | 'concept' | 'knowledge') => {
    if (sourceType === 'chapter') return isEn ? 'Chapter' : 'Capítulo'
    if (sourceType === 'concept') return isEn ? 'Concept' : 'Conceito'
    return isEn ? 'Knowledge' : 'Conhecimento'
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[82vh] max-w-3xl flex-col gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif">
            <Layers className="size-4" />
            {isEn ? 'Vector Index Inspector' : 'Inspetor do Índice Vetorial'}
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-mono">
              <Cpu className="size-3" />
              {report?.model || 'Xenova/bge-m3'} · {report?.dimensions || 1024}d
            </span>
            <span>·</span>
            <span className="font-mono">.index/vectors.json</span>
            {report?.updatedAt && (
              <>
                <span>·</span>
                <span>
                  {new Date(report.updatedAt).toLocaleString(isEn ? 'en-US' : 'pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {report && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all' as const, label: isEn ? `All (${report.chunks.length})` : `Todos (${report.chunks.length})` },
                  { id: 'chapter' as const, label: isEn ? `Chapters (${report.bySourceType.chapter})` : `Capítulos (${report.bySourceType.chapter})` },
                  { id: 'concept' as const, label: isEn ? `Concepts (${report.bySourceType.concept})` : `Conceitos (${report.bySourceType.concept})` },
                  { id: 'knowledge' as const, label: isEn ? `Knowledge (${report.bySourceType.knowledge})` : `Conhecimento (${report.bySourceType.knowledge})` },
                ]
              ).map((f) => (
                <Button
                  key={f.id}
                  type="button"
                  size="sm"
                  variant={sourceFilter === f.id ? 'default' : 'outline'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setSourceFilter(f.id)}
                >
                  {f.label}
                </Button>
              ))}
            </div>

            <ScrollArea className="min-h-0 flex-1 rounded-xl border">
              <div className="divide-y">
                {filteredChunks.map((chunk) => (
                  <div key={chunk.id} className="space-y-1 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {sourceLabel(chunk.sourceType)}
                        </Badge>
                        {chunk.sourceType === 'chapter' ? (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenChange(false)
                              onOpenChapter(chunk.sourceId)
                            }}
                            className="text-primary cursor-pointer font-medium hover:underline"
                          >
                            {chapterLabel(chunk.sourceId)}
                            {chunk.heading ? ` · ${chunk.heading}` : ''}
                          </button>
                        ) : (
                          <span className="font-medium">{chunk.heading || chunk.sourceId}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground font-mono tabular-nums">
                          {chunk.charCount} chars
                        </span>
                        <Badge
                          variant="outline"
                          className={
                            chunk.stale
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }
                        >
                          {chunk.stale
                            ? isEn
                              ? 'Pending'
                              : 'Pendente'
                            : isEn
                              ? 'Synced'
                              : 'Em dia'}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-muted-foreground line-clamp-2 leading-relaxed">
                      {chunk.preview}…
                    </p>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
