import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  Image as ImageIcon,
  List,
  Quote,
  Table2,
} from 'lucide-react'
import { AppStatCard, Badge, Button, Card, CardContent, CardHeader } from '@/components'
import { useI18n } from '@/i18n'
import type { EntityPresenceRow } from '@/lib/editorial-metrics'
import { countWords, estimateReadingMinutes, formatNumber } from '@/lib/text-metrics'
import { VectorAnalysisPanel } from './VectorAnalysisPanel'
import type { BookChapter, BookKind } from '@/types/book'

interface BookPacingSectionProps {
  bookId: string
  bookKind: BookKind
  bodyChapters: BookChapter[]
  chaptersContent: Record<string, string>
  presenceRows: EntityPresenceRow[]
  onOpenChapter: (chapterId: string) => void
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

export function BookPacingSection({
  bookId,
  bookKind,
  bodyChapters,
  chaptersContent,
  presenceRows,
  onOpenChapter,
}: BookPacingSectionProps) {
  const { locale } = useI18n()
  const isEn = locale === 'en'
  const isNonFiction = bookKind === 'nonfiction'
  const [filter, setFilter] = useState<'all' | 'short' | 'balanced' | 'long'>('all')

  const rows = useMemo(() => {
    return bodyChapters.map((chapter, idx) => {
      const content = chaptersContent[chapter.id] || ''
      const words = countWords(content)
      const signals = isNonFiction ? countDidacticSignals(content) : null
      const touchedEntities = presenceRows.filter(
        (r) => (r.countsByChapter.get(chapter.id) || 0) > 0,
      ).length
      return {
        chapter,
        index: idx,
        words,
        readMin: estimateReadingMinutes(words),
        signals,
        touchedEntities,
      }
    })
  }, [bodyChapters, chaptersContent, presenceRows, isNonFiction])

  const stats = useMemo(() => {
    if (rows.length === 0) {
      return { avg: 0, maxWords: 1, minRow: null, maxRow: null, outliers: 0 }
    }
    const total = rows.reduce((sum, r) => sum + r.words, 0)
    const avg = Math.round(total / rows.length)
    const maxRow = rows.reduce((best, cur) => (cur.words > best.words ? cur : best), rows[0])
    const minRow = rows.reduce((best, cur) => (cur.words < best.words ? cur : best), rows[0])
    const outliers = rows.filter((r) => r.words < avg * 0.7 || r.words > avg * 1.3).length
    return {
      avg,
      maxWords: Math.max(1, maxRow.words),
      minRow,
      maxRow,
      outliers,
    }
  }, [rows])

  const avgLinePct = Math.min(96, Math.max(4, Math.round((stats.avg / stats.maxWords) * 100)))

  const filteredRows = useMemo(() => {
    if (filter === 'short') return rows.filter((r) => r.words < stats.avg * 0.7)
    if (filter === 'long') return rows.filter((r) => r.words > stats.avg * 1.3)
    if (filter === 'balanced') {
      return rows.filter((r) => r.words >= stats.avg * 0.7 && r.words <= stats.avg * 1.3)
    }
    return rows
  }, [rows, filter, stats.avg])

  if (rows.length === 0) {
    return (
      <Card className="editorial-sheet">
        <CardContent className="text-muted-foreground py-10 text-center text-sm">
          {isEn ? 'No textual chapters yet to analyze pacing.' : 'Ainda não há capítulos textuais para analisar o ritmo.'}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AppStatCard
          label={isEn ? 'Average / chapter' : 'Média por capítulo'}
          value={formatNumber(stats.avg, locale)}
          hint={`~${estimateReadingMinutes(stats.avg)} min ${isEn ? 'reading' : 'de leitura'}`}
          icon={<Activity className="size-4" />}
        />
        <AppStatCard
          label={isEn ? 'Shortest chapter' : 'Capítulo mais curto'}
          value={stats.minRow ? formatNumber(stats.minRow.words, locale) : '0'}
          hint={stats.minRow ? `C${stats.minRow.index + 1} · ${stats.minRow.chapter.title}` : ''}
          icon={<ArrowDownRight className="size-4" />}
        />
        <AppStatCard
          label={isEn ? 'Longest chapter' : 'Capítulo mais longo'}
          value={stats.maxRow ? formatNumber(stats.maxRow.words, locale) : '0'}
          hint={stats.maxRow ? `C${stats.maxRow.index + 1} · ${stats.maxRow.chapter.title}` : ''}
          icon={<ArrowUpRight className="size-4" />}
        />
        <AppStatCard
          label={isEn ? 'Out-of-pace chapters' : 'Fora do ritmo (±30%)'}
          value={stats.outliers}
          hint={
            stats.outliers === 0
              ? isEn
                ? 'Well balanced pacing'
                : 'Ritmo muito equilibrado'
              : isEn
                ? `of ${rows.length} textual chapters`
                : `de ${rows.length} capítulos textuais`
          }
          icon={<BarChart3 className="size-4" />}
        />
      </div>

      {/* Interactive Pacing Chart */}
      <Card className="editorial-sheet">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div>
            <h3 className="font-serif text-lg font-semibold">
              {isNonFiction
                ? isEn
                  ? 'Chapter Length & Pacing Balance'
                  : 'Ritmo & Extensão dos Capítulos'
                : isEn
                  ? 'Narrative Pacing by Chapter'
                  : 'Ritmo Narrativo por Capítulo'}
            </h3>
            <p className="text-muted-foreground text-xs">
              {isEn
                ? `Dashed line marks the book average (${formatNumber(stats.avg, locale)} words). Click any chapter to open it.`
                : `A linha tracejada marca a média do livro (${formatNumber(stats.avg, locale)} palavras). Clique em um capítulo para abrir.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'all' as const, label: isEn ? `All (${rows.length})` : `Todos (${rows.length})` },
              { id: 'short' as const, label: isEn ? 'Short (<70%)' : 'Curtos (<70%)' },
              { id: 'balanced' as const, label: isEn ? 'Balanced' : 'No ritmo' },
              { id: 'long' as const, label: isEn ? 'Long (>130%)' : 'Longos (>130%)' },
            ]).map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={filter === opt.id ? 'default' : 'outline'}
                className="h-7 px-2.5 text-xs"
                onClick={() => setFilter(opt.id)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-1.5 pt-4">
          {filteredRows.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-xs">
              {isEn ? 'No chapters match this pacing filter.' : 'Nenhum capítulo corresponde a este filtro de ritmo.'}
            </p>
          ) : (
            filteredRows.map((row) => {
              const pct = Math.max(2, Math.round((row.words / stats.maxWords) * 100))
              const deltaPct = stats.avg > 0 ? Math.round(((row.words - stats.avg) / stats.avg) * 100) : 0
              const isShort = row.words < stats.avg * 0.7
              const isLong = row.words > stats.avg * 1.3
              const barColorClass = isLong
                ? 'bg-amber-500/80'
                : isShort
                  ? 'bg-sky-500/75'
                  : 'bg-primary/80'

              return (
                <button
                  key={row.chapter.id}
                  type="button"
                  onClick={() => onOpenChapter(row.chapter.id)}
                  className="hover:bg-accent/45 group grid w-full cursor-pointer grid-cols-[minmax(160px,240px)_1fr_135px] items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums">
                      C{String(row.index + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate text-xs font-medium group-hover:underline">
                      {row.chapter.title}
                    </span>
                  </div>

                  {/* Proportional Bar with Average Reference Line */}
                  <div className="relative flex h-5 items-center">
                    <div className="bg-muted/65 h-2.5 w-full overflow-hidden rounded-full">
                      <div
                        className={`h-full rounded-full transition-all ${barColorClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div
                      title={`${isEn ? 'Average' : 'Média'}: ${formatNumber(stats.avg, locale)}`}
                      className="border-foreground/35 pointer-events-none absolute top-0 bottom-0 border-l border-dashed"
                      style={{ left: `${avgLinePct}%` }}
                    />
                  </div>

                  {/* Word count + Delta + Read time */}
                  <div className="flex items-center justify-end gap-2 font-mono text-xs tabular-nums">
                    <span className="text-foreground font-medium">
                      {formatNumber(row.words, locale)}
                    </span>
                    <span
                      className={`w-10 text-right text-[10px] ${
                        isLong
                          ? 'text-amber-600 dark:text-amber-400'
                          : isShort
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-muted-foreground'
                      }`}
                    >
                      {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                    </span>
                    <span className="text-muted-foreground hidden items-center gap-0.5 text-[10px] sm:inline-flex">
                      <Clock className="size-2.5" />
                      {row.readMin}m
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Non-Fiction Pedagogical Density & Semantic Vector Index */}
      {isNonFiction && (
        <>
          <VectorAnalysisPanel
            bookId={bookId}
            bodyChapters={bodyChapters}
            onOpenChapter={onOpenChapter}
          />
          <Card className="editorial-sheet">
          <CardHeader className="border-b pb-3.5">
            <h3 className="font-serif text-lg font-semibold">
              {isEn ? 'Didactic Density per Chapter' : 'Densidade Didática por Capítulo'}
            </h3>
            <p className="text-muted-foreground text-xs">
              {isEn
                ? 'Tracks tables, lists, callout quotes, diagrams/images, and concepts covered to spot text-heavy chapters.'
                : 'Acompanha tabelas, listas, citações/destaques, diagramas e conceitos por capítulo para identificar trechos densos demais.'}
            </p>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {rows.map((row) => {
              const s = row.signals!
              const totalVisuals = s.tables + s.lists + s.quotes + s.images
              const isDense = row.words >= 800 && totalVisuals === 0
              return (
                <button
                  key={row.chapter.id}
                  type="button"
                  onClick={() => onOpenChapter(row.chapter.id)}
                  className="hover:bg-accent/40 flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3 text-left transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                      C{String(row.index + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate text-sm font-medium">{row.chapter.title}</span>
                    {isDense && (
                      <Badge
                        variant="outline"
                        className="gap-1 border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300"
                      >
                        <AlertTriangle className="size-2.5" />
                        {isEn ? 'Text-heavy' : 'Texto denso'}
                      </Badge>
                    )}
                  </div>

                  <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs tabular-nums">
                    <span className="inline-flex items-center gap-1" title={isEn ? 'Tables' : 'Tabelas'}>
                      <Table2 className="size-3.5" /> {s.tables}
                    </span>
                    <span className="inline-flex items-center gap-1" title={isEn ? 'Lists' : 'Listas'}>
                      <List className="size-3.5" /> {s.lists}
                    </span>
                    <span className="inline-flex items-center gap-1" title={isEn ? 'Quotes' : 'Citações'}>
                      <Quote className="size-3.5" /> {s.quotes}
                    </span>
                    <span className="inline-flex items-center gap-1" title={isEn ? 'Images' : 'Imagens'}>
                      <ImageIcon className="size-3.5" /> {s.images}
                    </span>
                    <Badge variant="secondary" className="text-[11px] font-normal">
                      {row.touchedEntities} {isEn ? 'concepts' : 'conceitos'}
                    </Badge>
                  </div>
                </button>
              )
            })}
          </CardContent>
        </Card>
        </>
      )}
    </div>
  )
}
