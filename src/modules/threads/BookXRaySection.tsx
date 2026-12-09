import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  GitBranch,
  Layers,
  ShieldAlert,
} from 'lucide-react'
import { AppPresenceMatrix, Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindModule } from '@/lib/book-kind-modules'
import type { EntityPresenceRow } from '@/lib/editorial-metrics'
import { formatNumber } from '@/lib/text-metrics'
import type { BookChapter, BookKind } from '@/types/book'

export interface PacingRow {
  chapter: BookChapter
  words: number
}

interface BookXRaySectionProps {
  bookId: string
  bookKind: BookKind
  bodyChapters: BookChapter[]
  chaptersContent: Record<string, string>
  pacingStats: {
    rows: PacingRow[]
    avg: number
    maxWords: number
  }
  presenceRows: EntityPresenceRow[]
  openThreadsCount: number
  openIssuesCount: number
  unanchoredNotesCount: number
  onOpenChapter: (chapterId: string) => void
  onFilterOpenThreads: () => void
  onFilterOpenIssues: () => void
}

function countDidacticSignals(markdown: string): {
  tables: number
  lists: number
  quotes: number
  images: number
} {
  const lines = markdown.split('\n')
  let tables = 0
  let lists = 0
  let quotes = 0
  let images = 0
  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i].trim()
    if (!t) continue
    if (/^!\[[^\]]*\]\([^)]+\)$/.test(t)) images += 1
    else if (t.startsWith('> ')) quotes += 1
    else if (/^[-*]\s+/.test(t) || /^\d+\.\s+/.test(t)) lists += 1
    else if (t.includes('|') && i + 1 < lines.length && /^\|?\s*:?-{3,}/.test(lines[i + 1].trim())) {
      tables += 1
    }
  }
  return { tables, lists, quotes, images }
}

export function BookXRaySection({
  bookId,
  bookKind,
  bodyChapters,
  chaptersContent,
  pacingStats,
  presenceRows,
  openThreadsCount,
  openIssuesCount,
  unanchoredNotesCount,
  onOpenChapter,
  onFilterOpenThreads,
  onFilterOpenIssues,
}: BookXRaySectionProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const moduleSpec = getBookKindModule(bookKind)
  const isConceptMode = moduleSpec.xrayMode === 'concept-coverage'

  const [pacingFilter, setPacingFilter] = useState<'all' | 'short' | 'long'>('all')

  const filteredPacingRows = useMemo(() => {
    if (pacingFilter === 'short') {
      return pacingStats.rows.filter((r) => r.words < pacingStats.avg * 0.7)
    }
    if (pacingFilter === 'long') {
      return pacingStats.rows.filter((r) => r.words > pacingStats.avg * 1.3)
    }
    return pacingStats.rows
  }, [pacingStats, pacingFilter])

  const didacticBalanceRows = useMemo(() => {
    if (!isConceptMode) return []
    return bodyChapters.map((ch) => {
      const content = chaptersContent[ch.id] || ''
      const words = pacingStats.rows.find((r) => r.chapter.id === ch.id)?.words || 0
      const signals = countDidacticSignals(content)
      const touchedEntities = presenceRows.filter((e) => (e.countsByChapter.get(ch.id) || 0) > 0).length
      const structuredCount = signals.tables + signals.images + (signals.lists > 0 ? 1 : 0) + (signals.quotes > 0 ? 1 : 0)
      return {
        chapter: ch,
        words,
        touchedEntities,
        signals,
        needsExampleOrPractice: words >= 1400 && structuredCount === 0,
      }
    })
  }, [isConceptMode, bodyChapters, chaptersContent, pacingStats.rows, presenceRows])

  return (
    <div className="space-y-6">
      {/* Structural health summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button type="button" onClick={onFilterOpenThreads} className="cursor-pointer text-left">
          <Card className="editorial-sheet hover:border-primary/40 transition-colors">
            <CardContent className="flex items-center gap-3 p-4">
              <GitBranch className="text-primary size-5 shrink-0" />
              <span className="text-sm font-medium">
                {t('threads.xrayOpenThreads', { count: openThreadsCount })}
              </span>
            </CardContent>
          </Card>
        </button>
        <button type="button" onClick={onFilterOpenIssues} className="cursor-pointer text-left">
          <Card className="editorial-sheet hover:border-primary/40 transition-colors">
            <CardContent className="flex items-center gap-3 p-4">
              <ShieldAlert className="size-5 shrink-0 text-amber-500" />
              <span className="text-sm font-medium">
                {t('threads.xrayOpenIssues', { count: openIssuesCount })}
              </span>
            </CardContent>
          </Card>
        </button>
        <Card className="editorial-sheet">
          <CardContent className="flex items-center gap-3 p-4">
            <BookMarked className="text-muted-foreground size-5 shrink-0" />
            <span className="text-sm font-medium">
              {t('threads.xrayUnanchoredNotes', { count: unanchoredNotesCount })}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Pacing bar chart */}
      <Card className="editorial-sheet">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl font-semibold">{t('threads.xrayPacingTitle')}</h3>
              <span className="text-muted-foreground text-xs">
                {t('threads.xrayPacingAvg', { avg: formatNumber(pacingStats.avg, locale) })}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'short', 'long'] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={pacingFilter === mode ? 'default' : 'outline'}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setPacingFilter(mode)}
                >
                  {mode === 'all'
                    ? t('threads.xrayPacingAll')
                    : mode === 'short'
                      ? t('threads.xrayPacingShort')
                      : t('threads.xrayPacingLong')}
                </Button>
              ))}
            </div>
          </div>
          {filteredPacingRows.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-xs">
              {t('threads.filterEmptyTitle')}
            </p>
          ) : (
            <div className="space-y-2">
              {filteredPacingRows.map(({ chapter, words }) => {
                const pct = Math.max(2, Math.round((words / pacingStats.maxWords) * 100))
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => onOpenChapter(chapter.id)}
                    className="hover:bg-accent/50 grid w-full cursor-pointer grid-cols-[180px_1fr_72px] items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors"
                  >
                    <span className="truncate text-xs font-medium">{chapter.title}</span>
                    <div className="bg-muted h-2.5 overflow-hidden rounded-full">
                      <div className="bg-primary/80 h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-muted-foreground text-right font-mono text-xs">
                      {formatNumber(words, locale)}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modular Matrix: Cast Presence (Fiction) vs Concept Coverage Map (Non-Fiction) */}
      <Card className="editorial-sheet">
        <CardContent className="space-y-4 p-5">
          <div>
            <h3 className="font-serif text-xl font-semibold">
              {isConceptMode
                ? isEn
                  ? 'Conceptual Coverage & Prerequisite Map'
                  : 'Mapa de Cobertura Conceitual & Pré-requisitos'
                : t('threads.xrayCastTitle')}
            </h3>
            <p className="text-muted-foreground text-xs">
              {isConceptMode
                ? isEn
                  ? 'Tracks where each concept, practice, or case appears and flags terms used before their declared introduction.'
                  : 'Mostra em quais capítulos cada conceito, prática ou caso aparece e alerta quando é citado antes de ser apresentado.'
                : t('threads.xrayCastSubtitle')}
            </p>
          </div>

          <AppPresenceMatrix
            bookId={bookId}
            bookKind={bookKind}
            chapters={bodyChapters}
            totalBodyChapters={bodyChapters.length}
            rows={presenceRows}
            locale={locale}
            showFilters
            onOpenChapter={onOpenChapter}
          />
        </CardContent>
      </Card>

      {/* Non-Fiction Extra: Didactic Balance per Chapter */}
      {isConceptMode && didacticBalanceRows.length > 0 && (
        <Card className="editorial-sheet">
          <CardContent className="space-y-3 p-5">
            <div>
              <h3 className="flex items-center gap-2 font-serif text-xl font-semibold">
                <Layers className="text-primary size-4" />
                {isEn
                  ? 'Didactic Balance per Chapter'
                  : 'Equilíbrio Didático por Capítulo'}
              </h3>
              <p className="text-muted-foreground text-xs">
                {isEn
                  ? 'Highlights long theoretical chapters that have no tables, lists, quotes, or diagrams.'
                  : 'Destaca capítulos longos de teoria pura sem tabelas, listas, citações ou diagramas de apoio.'}
              </p>
            </div>
            <div className="divide-y">
              {didacticBalanceRows.map((row) => (
                <button
                  key={row.chapter.id}
                  type="button"
                  onClick={() => onOpenChapter(row.chapter.id)}
                  className="hover:bg-accent/40 flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 py-2 text-left transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{row.chapter.title}</p>
                    <p className="text-muted-foreground text-[11px]">
                      {formatNumber(row.words, locale)}{' '}
                      {isEn ? 'words' : 'palavras'} · {row.touchedEntities}{' '}
                      {isEn ? 'concepts/cases' : 'conceitos/casos'} · {row.signals.tables}{' '}
                      {isEn ? 'tables' : 'tabelas'} · {row.signals.images}{' '}
                      {isEn ? 'images' : 'imagens'}
                    </p>
                  </div>
                  {row.needsExampleOrPractice ? (
                    <Badge
                      variant="outline"
                      className="border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300"
                    >
                      <AlertTriangle className="mr-1 size-3" />
                      {isEn ? 'Dense theory (add example/practice)' : 'Teoria densa (sem quadro/prática)'}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-emerald-500/35 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="mr-1 size-3" />
                      {isEn ? 'Balanced' : 'Equilibrado'}
                    </Badge>
                  )}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
