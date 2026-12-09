import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Bookmark,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Lightbulb,
  Star,
  Users,
  Wrench,
} from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader } from '@/components'
import { useI18n } from '@/i18n'
import { getChapterSectionGroup } from '@/lib/editorial-sections'
import {
  extractChapterSubheadings,
  type EntityPresenceRow,
} from '@/lib/editorial-metrics'
import { CHAPTER_STATUS_META, countWords, estimateReadingMinutes, formatNumber } from '@/lib/text-metrics'
import type { BookChapter, BookKind, BookMeta, BookTagsData } from '@/types/book'

const PART_ACCENT_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#0891b2',
  '#db2777',
]

interface StoryMapSectionProps {
  meta: BookMeta
  bookKind: BookKind
  orderedChapters: BookChapter[]
  chaptersContent: Record<string, string>
  tags: BookTagsData
  presenceRows: EntityPresenceRow[]
  onOpenChapter: (chapterId: string) => void
}

export function StoryMapSection({
  meta,
  bookKind,
  orderedChapters,
  chaptersContent,
  tags,
  presenceRows,
  onOpenChapter,
}: StoryMapSectionProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const isNonFiction = bookKind === 'nonfiction'
  const [showSideMatter, setShowSideMatter] = useState(true)

  const sortedParts = useMemo(
    () => [...meta.parts].sort((a, b) => a.order - b.order),
    [meta.parts],
  )

  const chapterData = useMemo(() => {
    let bodySeq = 0
    return orderedChapters.map((chapter) => {
      const group = getChapterSectionGroup(chapter.kind)
      const bodyNumber = group === 'text' ? (bodySeq += 1) : null
      const content = chaptersContent[chapter.id] || ''
      const words = countWords(content)
      const marksCount = tags.marks.filter((m) => m.chapterId === chapter.id).length
      const subheadings = extractChapterSubheadings(content, 3)

      const entitiesInChapter = presenceRows
        .map((row) => ({
          character: row.entry.character,
          entityKind: row.entityKind,
          count: row.countsByChapter.get(chapter.id) || 0,
          isIntro: isNonFiction && row.entry.character.introducedInChapterId === chapter.id,
        }))
        .filter((e) => e.count > 0 || e.isIntro)
        .sort((a, b) => b.count - a.count)

      const introducedConcepts = entitiesInChapter.filter((e) => e.isIntro)
      const conceptsCount = entitiesInChapter.filter((e) => e.entityKind === 'concept').length
      const practicesCount = entitiesInChapter.filter((e) => e.entityKind === 'practice').length

      return {
        chapter,
        group,
        bodyNumber,
        words,
        marksCount,
        subheadings,
        entitiesInChapter,
        introducedConcepts,
        conceptsCount,
        practicesCount,
      }
    })
  }, [orderedChapters, chaptersContent, tags.marks, presenceRows, isNonFiction])

  const visibleChapters = useMemo(
    () => (showSideMatter ? chapterData : chapterData.filter((c) => c.group === 'text')),
    [chapterData, showSideMatter],
  )

  const totalVisibleWords = useMemo(
    () => Math.max(1, visibleChapters.reduce((sum, c) => sum + c.words, 0)),
    [visibleChapters],
  )

  const maxChapterWords = useMemo(
    () => Math.max(1, ...visibleChapters.map((c) => c.words)),
    [visibleChapters],
  )

  const sideMatterCount = useMemo(
    () => chapterData.filter((c) => c.group !== 'text').length,
    [chapterData],
  )

  const partSummaries = useMemo(() => {
    return sortedParts
      .map((part, idx) => {
        const items = visibleChapters.filter((c) => c.chapter.partId === part.id)
        const words = items.reduce((sum, c) => sum + c.words, 0)
        const doneCount = items.filter((c) => c.chapter.status === 'pronto').length
        return {
          part,
          items,
          words,
          doneCount,
          sharePct: Math.round((words / totalVisibleWords) * 100),
          color: PART_ACCENT_COLORS[idx % PART_ACCENT_COLORS.length],
        }
      })
      .filter((p) => p.items.length > 0)
  }, [sortedParts, visibleChapters, totalVisibleWords])

  return (
    <div className="space-y-6">
      {/* Proportional Pacing & Distribution Overview */}
      <Card className="editorial-sheet">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-semibold">
                {isNonFiction
                  ? isEn
                    ? 'Book Architecture & Pedagogical Balance'
                    : 'Arquitetura da Obra & Equilíbrio Pedagógico'
                  : isEn
                    ? 'Story Pacing & Act Distribution'
                    : 'Ritmo da Narrativa & Distribuição por Partes'}
              </h3>
              <p className="text-muted-foreground text-xs">
                {isNonFiction
                  ? isEn
                    ? 'Proportional length by part, subheadings outline, introduced concepts, and practical density per chapter.'
                    : 'Proporção por parte, tópicos internos, conceitos introduzidos e densidade de práticas por capítulo.'
                  : isEn
                    ? 'Proportional length by act/part, scene outline, character presence, and editorial status per chapter.'
                    : 'Proporção por ato/parte, estrutura interna, presença de personagens e status editorial por capítulo.'}
              </p>
            </div>

            {sideMatterCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs"
                onClick={() => setShowSideMatter((v) => !v)}
              >
                {showSideMatter ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {showSideMatter
                  ? isEn
                    ? `Hide front/back (${sideMatterCount})`
                    : `Ocultar pré/pós (${sideMatterCount})`
                  : isEn
                    ? `Show front/back (${sideMatterCount})`
                    : `Mostrar pré/pós (${sideMatterCount})`}
              </Button>
            )}
          </div>

          {/* Stacked Bar */}
          <div className="bg-muted/60 flex h-3 w-full overflow-hidden rounded-full">
            {partSummaries.map((ps) => (
              <div
                key={ps.part.id}
                title={`${ps.part.title}: ${formatNumber(ps.words)} ${t('common.words')} (${ps.sharePct}%)`}
                style={{
                  width: `${Math.max(2, ps.sharePct)}%`,
                  backgroundColor: ps.color,
                }}
                className="h-full border-r border-background/50 last:border-r-0 transition-all"
              />
            ))}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 text-xs">
            {partSummaries.map((ps) => (
              <div key={ps.part.id} className="flex items-center gap-1.5">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: ps.color }}
                />
                <span className="font-medium">{ps.part.title}</span>
                <span className="text-muted-foreground tabular-nums">
                  {ps.sharePct}% · {ps.items.length} {isEn ? 'sec.' : 'seç.'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Detailed Part Cards */}
      {partSummaries.map((ps) => {
        const completionPct = Math.round((ps.doneCount / Math.max(1, ps.items.length)) * 100)
        return (
          <Card key={ps.part.id} className="editorial-sheet">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b pb-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: ps.color }}
                />
                <h4 className="font-serif text-lg font-semibold">{ps.part.title}</h4>
                <Badge variant="outline" className="text-xs font-normal tabular-nums">
                  {ps.doneCount}/{ps.items.length} {isEn ? 'ready' : 'prontos'} ({completionPct}%)
                </Badge>
              </div>
              <div className="text-muted-foreground flex items-center gap-3 text-xs tabular-nums">
                <span>
                  {formatNumber(ps.words)} {t('common.words')} ({ps.sharePct}%)
                </span>
                <span>·</span>
                <span>~{estimateReadingMinutes(ps.words)} min</span>
              </div>
            </CardHeader>

            <CardContent className="divide-y p-0">
              {ps.items.map((item) => {
                const { chapter, group, bodyNumber, words, marksCount, subheadings } = item
                const status = CHAPTER_STATUS_META[chapter.status]
                const widthPct = Math.max(3, Math.round((words / maxChapterWords) * 100))
                const readMin = estimateReadingMinutes(words)
                const accentClass =
                  chapter.status === 'pronto'
                    ? 'border-l-emerald-500/80'
                    : chapter.status === 'revisao'
                      ? 'border-l-amber-500/80'
                      : chapter.status === 'rascunho'
                        ? 'border-l-sky-500/70'
                        : 'border-l-border'

                const topFictionCast = !isNonFiction ? item.entitiesInChapter.slice(0, 5) : []
                const needsPracticeHint =
                  isNonFiction &&
                  group === 'text' &&
                  item.conceptsCount >= 2 &&
                  item.practicesCount === 0

                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => onOpenChapter(chapter.id)}
                    className={`hover:bg-accent/40 flex w-full cursor-pointer flex-col gap-3 border-l-4 px-5 py-4 text-left transition-colors ${accentClass}`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums">
                          {bodyNumber !== null
                            ? `C${String(bodyNumber).padStart(2, '0')}`
                            : group === 'pre'
                              ? 'PRÉ'
                              : 'PÓS'}
                        </span>
                        <span className="truncate font-serif text-base font-semibold">
                          {chapter.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
                          <FileText className="size-3" />
                          {formatNumber(words)}
                        </span>
                        <span className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
                          <Clock className="size-3" />
                          {readMin}m
                        </span>
                        <Badge variant={status.badgeVariant} className="shrink-0">
                          {status.label}
                        </Badge>
                      </div>
                    </div>

                    {/* Outline Subheadings Preview */}
                    {subheadings.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {subheadings.map((h, i) => (
                          <span
                            key={`${chapter.id}-h-${i}`}
                            className="bg-muted/50 text-muted-foreground max-w-xs truncate rounded-md px-2 py-0.5 text-[11px]"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Editorial Intelligence Row (Fiction vs Non-Fiction) */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {isNonFiction ? (
                          <>
                            {item.introducedConcepts.map((intro) => (
                              <Badge
                                key={intro.character.id}
                                variant="secondary"
                                className="gap-1 px-2 py-0 text-[11px] font-normal"
                              >
                                <Star className="size-2.5 fill-amber-400 text-amber-500" />
                                {intro.character.name}
                              </Badge>
                            ))}
                            {item.conceptsCount > 0 && (
                              <span className="text-muted-foreground inline-flex items-center gap-1">
                                <Lightbulb className="size-3 text-violet-500" />
                                {item.conceptsCount} {isEn ? 'concepts' : 'conceitos'}
                              </span>
                            )}
                            {item.practicesCount > 0 && (
                              <span className="text-muted-foreground inline-flex items-center gap-1">
                                <Wrench className="size-3 text-emerald-500" />
                                {item.practicesCount} {isEn ? 'practices' : 'práticas'}
                              </span>
                            )}
                            {needsPracticeHint && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="size-3" />
                                {isEn ? 'No practice detected' : 'Sem prática detectada'}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            {topFictionCast.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Users className="text-muted-foreground size-3" />
                                {topFictionCast.map((c) => (
                                  <span
                                    key={c.character.id}
                                    className="bg-muted/55 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]"
                                  >
                                    <span
                                      className="size-2 rounded-full"
                                      style={{ backgroundColor: c.character.color }}
                                    />
                                    <span>{c.character.name}</span>
                                    <span className="text-muted-foreground tabular-nums">
                                      {c.count}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        )}

                        {marksCount > 0 && (
                          <span className="text-muted-foreground inline-flex items-center gap-1">
                            <Bookmark className="size-3" />
                            {marksCount} {isEn ? 'marks' : 'marcas'}
                          </span>
                        )}
                      </div>

                      {/* Relative length bar */}
                      <div className="bg-muted/60 h-1.5 w-28 shrink-0 overflow-hidden rounded-full">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${widthPct}%`, backgroundColor: ps.color }}
                        />
                      </div>
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
