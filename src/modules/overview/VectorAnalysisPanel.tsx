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
  bookId: string
  bodyChapters: BookChapter[]
  presenceRows: EntityPresenceRow[]
  taxonomy?: NonfictionTaxonomyConfig
  onOpenChapter: (chapterId: string) => void
  onInspectEntity?: (entity: CharacterProfile) => void
}

type EditorialMode = 'coverage' | 'redundancies'

export function VectorAnalysisPanel({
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
        if (res.activeJob?.running) {
          void handleSync()
        }
      })
      .catch(() => {
        // ignore initial load error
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
    let refreshingPartial = false
    let lastRefreshCount = 0
    try {
      const next = await vectorRepository.syncIndexStream(bookId, (prog) => {
        setSyncProgress(prog)
        if (
          prog.phase === 'embedding' &&
          prog.current > lastRefreshCount &&
          !refreshingPartial
        ) {
          refreshingPartial = true
          lastRefreshCount = prog.current
          void vectorRepository
            .getAnalysis(bookId)
            .then((partial) => setReport(partial))
            .catch(() => undefined)
            .finally(() => {
              refreshingPartial = false
            })
        }
      })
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
  const redundancyCount = report?.redundancies.length ?? 0

  return (
    <div className="space-y-5">
      <VectorSyncBar
        report={report}
        syncing={syncing}
        syncProgress={syncProgress}
        isEn={isEn}
        onSync={() => void handleSync()}
        onOpenInspector={() => setInspectorOpen(true)}
      />

      {error && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <Card className="editorial-sheet">
        <CardContent className="space-y-5 pt-5">
          <VectorSearchSection
            bookId={bookId}
            indexed={indexed}
            chapterLabel={chapterLabel}
            onOpenChapter={onOpenChapter}
            isEn={isEn}
          />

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
              {isEn ? 'Chapter Overlaps' : 'Sobreposições entre Capítulos'}
              <Badge
                variant={mode === 'redundancies' ? 'secondary' : 'outline'}
                className="ml-0.5 px-1.5 py-0 text-xs tabular-nums"
              >
                {redundancyCount}
              </Badge>
            </Button>
          </div>

          {mode === 'coverage' ? (
            <HybridConceptCoverageSection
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
