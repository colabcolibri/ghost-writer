import { BookOpen, CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components'
import type { VectorRedundancyPair } from '@/lib/vector-repository'

interface VectorRedundanciesSectionProps {
  total: number
  redundancies: VectorRedundancyPair[]
  indexed: boolean
  chapterLabel: (chapterId: string) => string
  onOpenChapter: (chapterId: string) => void
  isEn: boolean
}

export function VectorRedundanciesSection({
  total,
  redundancies,
  indexed,
  chapterLabel,
  onOpenChapter,
  isEn,
}: VectorRedundanciesSectionProps) {
  if (!indexed) {
    return (
      <div className="text-muted-foreground rounded-xl border border-dashed py-10 text-center text-sm">
        {isEn
          ? 'Index the book above to detect overlapping passages across chapters.'
          : 'Indexe o livro acima para detectar trechos repetidos ou sobrepostos entre capítulos.'}
      </div>
    )
  }

  if (redundancies.length === 0) {
    return (
      <div className="bg-surface/35 flex flex-col items-center gap-2 rounded-xl border py-10 text-center">
        <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
        <p className="text-sm font-medium">
          {isEn ? 'No high-similarity overlaps detected' : 'Nenhuma sobreposição alta detectada'}
        </p>
        <p className="text-muted-foreground max-w-md text-xs">
          {isEn
            ? 'No indexed passages in different chapters reached the similarity threshold.'
            : 'Nenhum par de trechos indexados em capítulos diferentes atingiu o limiar de semelhança.'}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground text-xs">
        {total > redundancies.length &&
          (isEn
            ? `Showing the top ${redundancies.length} of ${total}. `
            : `Exibindo os ${redundancies.length} pares mais semelhantes de ${total}. `)}
        {isEn
          ? 'Passages can share a topic without repeating a point. Compare both sides to decide whether to consolidate or keep as intentional reinforcement.'
          : 'A semelhança pode indicar um assunto em comum. Não implica repetição. Compare os dois lados para decidir se consolida ou mantém como reforço intencional.'}
      </p>

      <div className="space-y-3">
        {redundancies.map((pair, idx) => (
          <div
            key={`${pair.sourceChapterId}-${pair.targetChapterId}-${idx}`}
            className="bg-surface/40 space-y-3 rounded-xl border p-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenChapter(pair.sourceChapterId)}
                  className="text-primary inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                >
                  <BookOpen className="size-3.5" />
                  {chapterLabel(pair.sourceChapterId)}
                </button>
                <span className="text-muted-foreground">↔</span>
                <button
                  type="button"
                  onClick={() => onOpenChapter(pair.targetChapterId)}
                  className="text-primary inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                >
                  <BookOpen className="size-3.5" />
                  {chapterLabel(pair.targetChapterId)}
                </button>
              </div>
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 font-mono text-xs text-amber-700 dark:text-amber-300"
              >
                {Math.round(pair.score * 100)}% {isEn ? 'similar' : 'similaridade'}
              </Badge>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="bg-background/70 space-y-1 rounded-lg border p-3">
                <div className="text-muted-foreground truncate text-xs font-medium">
                  {chapterLabel(pair.sourceChapterId)}
                  {pair.sourceHeading ? ` · ${pair.sourceHeading}` : ''}
                </div>
                <p className="text-foreground/85 leading-relaxed">“{pair.sourceSnippet}…”</p>
              </div>
              <div className="bg-background/70 space-y-1 rounded-lg border p-3">
                <div className="text-muted-foreground truncate text-xs font-medium">
                  {chapterLabel(pair.targetChapterId)}
                  {pair.targetHeading ? ` · ${pair.targetHeading}` : ''}
                </div>
                <p className="text-foreground/85 leading-relaxed">“{pair.targetSnippet}…”</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
