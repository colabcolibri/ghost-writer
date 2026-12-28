import { CheckCircle2, Database, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { Badge, Button, Progress } from '@/components'
import type { VectorAnalysisReport, VectorIndexProgress } from '@/lib/vector-repository'

interface VectorSyncBarProps {
  report: VectorAnalysisReport | null
  syncing: boolean
  syncProgress: VectorIndexProgress | null
  isEn: boolean
  onSync: () => void
  onOpenInspector: () => void
}

export function VectorSyncBar({
  report,
  syncing,
  syncProgress,
  isEn,
  onSync,
  onOpenInspector,
}: VectorSyncBarProps) {
  const progressPct =
    syncProgress && syncProgress.total > 0
      ? Math.round((syncProgress.current / syncProgress.total) * 100)
      : 0

  const isUpToDate = Boolean(report?.indexed && report.staleCount === 0)
  const pendingCount = report?.staleCount ?? 0

  return (
    <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
            <Sparkles className="size-4" />
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-base font-semibold">
                {isEn ? 'Semantic Intelligence' : 'Inteligência Semântica'}
              </h3>
              {report?.indexed ? (
                <Badge
                  variant="outline"
                  className={
                    isUpToDate
                      ? 'gap-1 border-emerald-500/40 bg-emerald-500/12 text-xs text-emerald-700 dark:text-emerald-300'
                      : 'gap-1 border-amber-500/40 bg-amber-500/12 text-xs text-amber-700 dark:text-amber-300'
                  }
                >
                  <CheckCircle2 className="size-3" />
                  {isUpToDate
                    ? isEn
                      ? 'Index up to date'
                      : 'Índice em dia'
                    : isEn
                      ? `${pendingCount} pending updates`
                      : `${pendingCount} pendentes`}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground text-xs">
                  {isEn ? 'Not indexed' : 'Não indexado'}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground text-xs">
              {report?.indexed
                ? isEn
                  ? `${report.chunkCount} semantic segments indexed · ${report.redundancyTotal ?? report.redundancies.length} similar passage pairs`
                  : `${report.chunkCount} trechos indexados · ${report.redundancyTotal ?? report.redundancies.length} pares de trechos semelhantes`
                : isEn
                  ? 'Generate local embeddings to enable meaning-based search, concept coverage, and overlap detection.'
                  : 'Gere o índice vetorial local para ativar busca por significado, cobertura semântica e detecção de sobreposições.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report?.indexed && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-muted-foreground h-8 gap-1.5 text-xs"
              onClick={onOpenInspector}
            >
              <Database className="size-3.5" />
              {isEn ? 'Inspect index' : 'Inspecionar índice'}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant={isUpToDate ? 'outline' : 'default'}
            className="h-8 gap-1.5 text-xs"
            disabled={syncing}
            onClick={onSync}
          >
            {syncing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            {syncing
              ? isEn
                ? 'Syncing...'
                : 'Sincronizando...'
              : report?.indexed
                ? isEn
                  ? 'Sync index'
                  : 'Atualizar índice'
                : isEn
                  ? 'Index book'
                  : 'Indexar livro'}
          </Button>
        </div>
      </div>

      {syncing && syncProgress && (
        <div className="bg-muted/35 space-y-1.5 rounded-lg border px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium">
              {syncProgress.phase === 'scanning'
                ? isEn
                  ? 'Scanning chapters, concepts, and knowledge...'
                  : 'Lendo capítulos, conceitos e conhecimento...'
                : syncProgress.phase === 'saving'
                  ? isEn
                    ? 'Saving vector index...'
                    : 'Salvando índice vetorial...'
                  : `${isEn ? 'Embedding' : 'Vetorizando'}: ${syncProgress.label || ''}`}
            </span>
            {syncProgress.phase === 'embedding' && (
              <span className="font-mono text-xs tabular-nums">
                {syncProgress.current}/{syncProgress.total} ({progressPct}%)
              </span>
            )}
          </div>
          <Progress value={syncProgress.phase === 'saving' ? 100 : progressPct} className="h-1.5" />
        </div>
      )}
    </div>
  )
}
