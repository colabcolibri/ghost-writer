import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Lightbulb } from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type { EntityPresenceRow } from '@/lib/editorial-metrics'
import type { NonfictionTaxonomyConfig } from '@/lib/nonfiction-taxonomy'
import {
  vectorRepository,
  type VectorAnalysisReport,
  type VectorIndexProgress,
} from '@/lib/vector-repository'
import type { BookChapter, CharacterProfile } from '@/types/book'
import { HybridConceptCoverageSection } from './vectors/HybridConceptCoverageSection'
import { VectorIndexInspectorDialog } from './vectors/VectorIndexInspectorDialog'
import { VectorRedundanciesSection } from './vectors/VectorRedundanciesSection'
import { VectorSearchSection } from './vectors/VectorSearchSection'
import { VectorSyncBar } from './vectors/VectorSyncBar'

interface VectorAnalysisPanelProps {
  searchOpen: boolean
  setSearchOpen: (open: boolean) => void
  ask: (prompt: string) => void
  bookId: string
  bodyChapters: BookChapter[]
  presenceRows: EntityPresenceRow[]
  taxonomy?: NonfictionTaxonomyConfig
  onOpenChapter: (chapterId: string) => void
  onInspectEntity?: (entity: CharacterProfile) => void
}

type EditorialMode = 'coverage' | 'redundancies'

export function VectorAnalysisPanel({
  searchOpen,
  setSearchOpen,
  ask,
  bookId,
  bodyChapters,
  presenceRows,
  taxonomy,
  onOpenChapter,
  onInspectEntity,
}: VectorAnalysisPanelProps) {
  const { locale } = useI18n()
  const isEn = locale === 'en'

  const [report, setReport] = useState<VectorAnalysisReport | null>(() =>
    vectorRepository.getCachedAnalysis(bookId),
  )
  const preference = 'writer.autoIndex.' + bookId
  const [auto, setAuto] = useState(() => localStorage.getItem(preference) === 'true')
  const [checking, setChecking] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncProgress, setSyncProgress] = useState<VectorIndexProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<EditorialMode>('coverage')
  const [inspectorOpen, setInspectorOpen] = useState(false)

  const chapterMap = useMemo(
    () => new Map(bodyChapters.map((ch, idx) => [ch.id, { ch, num: idx + 1 }])),
    [bodyChapters],
  )

  useEffect(() => {
    let active = true
    void vectorRepository
      .getAnalysis(bookId)
      .then((res) => {
        if (!active) return
        setReport(res)
        if (res.activeJob?.running || (auto && res.indexed && res.staleCount > 0)) {
          void handleSync()
        }
      })
      .catch((err) => {
        if (active) setError(String(err))
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId])

  async function handleSync() {
    setSyncing(true)
    setSyncProgress({ phase: 'scanning', current: 0, total: 1 })
    setError(null)
    try {
      const next = await vectorRepository.syncIndexStream(bookId, setSyncProgress)
      setReport(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSyncing(false)
      setSyncProgress(null)
    }
  }

  const chapterLabel = (chapterId: string) => {
    const found = chapterMap.get(chapterId)
    return found ? `Cap. ${found.num} · ${found.ch.title}` : chapterId
  }

  const chapterShort = (chapterId: string) => {
    const found = chapterMap.get(chapterId)
    return found ? `C${found.num}` : chapterId
  }

  const semanticCoverage = useMemo(
    () => report?.conceptCoverage.filter((hit) => chapterMap.has(hit.chapterId)) ?? [],
    [report, chapterMap],
  )
  const indexed = Boolean(report?.indexed)
  const redundancyCount = report?.redundancyTotal ?? report?.redundancies.length ?? 0

  return (
    <div className="space-y-5">
      <details
        className="space-y-3 rounded-xl border p-3 text-sm"
        open={syncing || Boolean(error) || (!checking && !report?.indexed)}
      >
        <summary className="cursor-pointer" aria-live="polite">
          {isEn ? 'Local search details' : 'Detalhes da busca local'} ·{' '}
          {checking || syncing
            ? isEn
              ? 'Updating…'
              : 'Atualizando…'
            : error
              ? isEn
                ? 'Unavailable'
                : 'Indisponível'
              : !report?.indexed
                ? isEn
                  ? 'Not configured'
                  : 'Não configurada'
                : report.staleCount
                  ? isEn
                    ? 'Partial results'
                    : 'Resultados parciais'
                  : isEn
                    ? 'Up to date'
                    : 'Em dia'}
        </summary>
        <p>
          {isEn
            ? 'The first run may download a model. Processing runs locally.'
            : 'A primeira execução pode baixar um modelo. O processamento ocorre neste computador.'}
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={auto}
            onChange={(event) => {
              setAuto(event.target.checked)
              localStorage.setItem(preference, String(event.target.checked))
            }}
          />
          {isEn
            ? 'Refresh an existing index when I open coverage'
            : 'Atualizar o índice existente ao abrir a cobertura deste livro'}
        </label>
        {!checking && (
          <VectorSyncBar
            report={report}
            syncing={syncing}
            syncProgress={syncProgress}
            isEn={isEn}
            onSync={() => void handleSync()}
            onOpenInspector={() => setInspectorOpen(true)}
          />
        )}
      </details>

      {error && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <Card className="editorial-sheet">
        <CardContent className="space-y-5 pt-5">
          <details open={searchOpen} onToggle={(event) => setSearchOpen(event.currentTarget.open)}>
            <summary className="cursor-pointer text-sm">
              {isEn ? 'Search by meaning' : 'Buscar por significado'}
            </summary>
            <VectorSearchSection
              bookId={bookId}
              indexed={indexed}
              chapterLabel={chapterLabel}
              onOpenChapter={onOpenChapter}
              isEn={isEn}
            />
          </details>

          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            <Button
              type="button"
              size="sm"
              variant={mode === 'coverage' ? 'default' : 'outline'}
              className="h-8 gap-1.5 text-xs"
              onClick={() => setMode('coverage')}
            >
              <Lightbulb className="size-3.5" />
              {isEn ? 'Concept Coverage' : 'Cobertura de Conceitos'}
              <Badge
                variant={mode === 'coverage' ? 'secondary' : 'outline'}
                className="ml-0.5 px-1.5 py-0 text-xs tabular-nums"
              >
                {presenceRows.length}
              </Badge>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={mode === 'redundancies' ? 'default' : 'outline'}
              className="h-8 gap-1.5 text-xs"
              onClick={() => setMode('redundancies')}
            >
              <BookOpen className="size-3.5" />
              {isEn ? 'Similar passages' : 'Trechos semelhantes'}
              <Badge
                variant={mode === 'redundancies' ? 'secondary' : 'outline'}
                className="ml-0.5 px-1.5 py-0 text-xs tabular-nums"
              >
                {report?.redundancies.length ?? 0}
              </Badge>
            </Button>
          </div>

          {mode === 'coverage' ? (
            <HybridConceptCoverageSection
              bookId={bookId}
              ask={ask}
              presenceRows={presenceRows}
              semanticCoverage={semanticCoverage}
              taxonomy={taxonomy}
              indexed={indexed}
              totalBodyChapters={bodyChapters.length}
              chapterLabel={chapterLabel}
              chapterShort={chapterShort}
              onOpenChapter={onOpenChapter}
              onInspectEntity={onInspectEntity}
              isEn={isEn}
            />
          ) : (
            <VectorRedundanciesSection
              total={redundancyCount}
              redundancies={report?.redundancies ?? []}
              indexed={indexed}
              chapterLabel={chapterLabel}
              onOpenChapter={onOpenChapter}
              isEn={isEn}
            />
          )}
        </CardContent>
      </Card>

      <VectorIndexInspectorDialog
        open={inspectorOpen}
        onOpenChange={setInspectorOpen}
        report={report}
        chapterLabel={chapterLabel}
        onOpenChapter={onOpenChapter}
        isEn={isEn}
      />
    </div>
  )
}
