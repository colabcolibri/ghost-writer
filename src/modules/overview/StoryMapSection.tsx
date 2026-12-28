import { useMemo, useState } from 'react'
import { ChevronRight, Star } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader } from '@/components'
import { useI18n } from '@/i18n'
import { getChapterSectionGroup } from '@/lib/editorial-sections'
import { type EntityPresenceRow } from '@/lib/editorial-metrics'
import { CHAPTER_STATUS_META, countWords, estimateReadingMinutes, formatNumber } from '@/lib/text-metrics'
import type { BookChapter, BookKind, BookMeta, BookTagsData } from '@/types/book'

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

  const hasTextChapters = useMemo(
    () => orderedChapters.some((ch) => getChapterSectionGroup(ch.kind) === 'text'),
    [orderedChapters],
  )
  const [showSideMatter, setShowSideMatter] = useState(!hasTextChapters)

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

      const entitiesInChapter = presenceRows
        .map((row) => ({
          character: row.entry.character,
          entityKind: row.entityKind,
          count: row.countsByChapter.get(chapter.id) || 0,
          isIntro: isNonFiction && row.entry.character.introducedInChapterId === chapter.id,
        }))
        .filter((e) => e.count > 0 || e.isIntro)
        .sort((a, b) => b.count - a.count)

      return {
        chapter,
        group,
        bodyNumber,
        words,
        marksCount,
        entitiesInChapter,
        introducedConcepts: entitiesInChapter.filter((e) => e.isIntro),
        conceptsCount: entitiesInChapter.filter((e) => e.entityKind === 'concept').length,
        practicesCount: entitiesInChapter.filter((e) => e.entityKind === 'practice').length,
      }
    })
  }, [orderedChapters, chaptersContent, tags.marks, presenceRows, isNonFiction])

  const sideMatterCount = useMemo(
    () => chapterData.filter((c) => c.group !== 'text').length,
    [chapterData],
  )

  const visibleChapters = useMemo(
    () => (showSideMatter ? chapterData : chapterData.filter((c) => c.group === 'text')),
    [chapterData, showSideMatter],
  )

  const totalVisibleWords = useMemo(
    () => visibleChapters.reduce((sum, c) => sum + c.words, 0),
    [visibleChapters],
  )

  const totalDoneCount = useMemo(
    () => visibleChapters.filter((c) => c.chapter.status === 'pronto').length,
    [visibleChapters],
  )

  const partGroups = useMemo(() => {
    const known = new Set(sortedParts.map(part => part.id))
    const groups = sortedParts.map(part => ({
      part, items: visibleChapters.filter(c => c.chapter.partId === part.id),
    }))
    const ungrouped = visibleChapters.filter(c => !known.has(c.chapter.partId))
    return [...groups, {
      part: { id: 'unassigned', title: isEn ? 'Other chapters' : 'Capítulos sem parte' },
      items: ungrouped,
    }]
      .map(({part, items}) => {
        const words = items.reduce((sum, c) => sum + c.words, 0)
        const doneCount = items.filter((c) => c.chapter.status === 'pronto').length
        return { part, items, words, doneCount }
      })
      .filter((g) => g.items.length > 0)
  }, [sortedParts, visibleChapters, isEn])

  return (
    <div className="space-y-4">
      {/* Quiet Editorial Summary Line (no extra box) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          <span className="text-foreground font-medium">
            {visibleChapters.length}{' '}
            {showSideMatter
              ? isEn
                ? 'sections'
                : 'seções'
              : isEn
                ? 'chapters'
                : 'capítulos'}
          </span>
          <span>·</span>
          <span>
            {formatNumber(totalVisibleWords, locale)} {t('common.words')}
          </span>
          <span>·</span>
          <span>~{estimateReadingMinutes(totalVisibleWords)} {t('labels.min')}</span>
          <span>·</span>
          <span>
            {totalDoneCount}/{visibleChapters.length} {isEn ? 'ready' : 'prontos'}
          </span>
        </div>

        {sideMatterCount > 0 && hasTextChapters && (
          <div className="flex items-center gap-1 rounded-lg border bg-background p-0.5">
            <Button
              type="button"
              size="sm"
              variant={!showSideMatter ? 'secondary' : 'ghost'}
              className="h-6 px-2.5 text-xs"
              onClick={() => setShowSideMatter(false)}
            >
              {isEn ? 'Chapters only' : 'Só capítulos'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={showSideMatter ? 'secondary' : 'ghost'}
              className="h-6 px-2.5 text-xs"
              onClick={() => setShowSideMatter(true)}
            >
              {isEn ? `All (+${sideMatterCount})` : `Tudo (+${sideMatterCount})`}
            </Button>
          </div>
        )}
      </div>

      {/* Clean Part Outlines */}
      {partGroups.map(({ part, items, words, doneCount }) => (
        <Card key={part.id} className="editorial-sheet overflow-hidden">
          <CardHeader className="bg-muted/20 flex flex-row flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
            <div className="flex items-center gap-2.5">
              <h3 className="font-serif text-base font-semibold">{part.title}</h3>
              <span className="text-muted-foreground text-xs tabular-nums">
                {doneCount}/{items.length}
              </span>
            </div>
            <span className="text-muted-foreground text-xs tabular-nums">
              {formatNumber(words, locale)} {t('common.words')} · ~{estimateReadingMinutes(words)} {t('labels.min')}
            </span>
          </CardHeader>

          <CardContent className="divide-y p-0">
            {items.map((item) => {
              const { chapter, group, bodyNumber, words: chWords, marksCount } = item
              const status = CHAPTER_STATUS_META[chapter.status]

              // Build a single quiet editorial subtitle line
              let metaLine = ''
              if (isNonFiction) {
                const parts: string[] = []
                if (item.conceptsCount > 0) {
                  parts.push(`${item.conceptsCount} ${isEn ? 'concepts' : 'conceitos'}`)
                }
                if (item.practicesCount > 0) {
                  parts.push(`${item.practicesCount} ${isEn ? 'practices' : 'práticas'}`)
                }
                if (marksCount > 0) {
                  parts.push(`${marksCount} ${isEn ? 'notes' : 'notas'}`)
                }
                metaLine = parts.join(' · ')
              } else {
                const names = item.entitiesInChapter
                  .slice(0, 4)
                  .map((e) => e.character.name)
                  .join(', ')
                const parts: string[] = []
                if (names) parts.push(names)
                if (marksCount > 0) parts.push(`${marksCount} ${isEn ? 'notes' : 'notas'}`)
                metaLine = parts.join(' · ')
              }

              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => onOpenChapter(chapter.id)}
                  className="hover:bg-accent/35 group flex w-full cursor-pointer items-center gap-4 px-5 py-3.5 text-left transition-colors"
                >
                  {/* Number / Group Column */}
                  <span className="text-muted-foreground w-9 shrink-0 font-mono text-xs tabular-nums">
                    {bodyNumber !== null
                      ? String(bodyNumber).padStart(2, '0')
                      : group === 'pre'
                        ? 'PRÉ'
                        : 'PÓS'}
                  </span>

                  {/* Main Title + Single Quiet Line */}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="block truncate font-serif text-sm font-medium group-hover:underline sm:text-base">
                      {chapter.title}
                    </span>

                    {(metaLine || (isNonFiction && item.introducedConcepts.length > 0)) && (
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        {isNonFiction && item.introducedConcepts.length > 0 && (
                          <span className="text-foreground/80 inline-flex items-center gap-1">
                            <Star className="size-2.5 shrink-0 fill-amber-400 text-amber-500" />
                            <span className="truncate">
                              {item.introducedConcepts.map((c) => c.character.name).join(', ')}
                            </span>
                          </span>
                        )}
                        {isNonFiction && item.introducedConcepts.length > 0 && metaLine && (
                          <span>·</span>
                        )}
                        {metaLine && <span className="truncate">{metaLine}</span>}
                      </div>
                    )}
                  </div>

                  {/* Right Aligned Metrics */}
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="hidden text-right sm:block">
                      <div className="text-foreground text-xs font-medium tabular-nums">
                        {formatNumber(chWords, locale)}
                      </div>
                      <div className="text-muted-foreground text-xs tabular-nums">
                        ~{estimateReadingMinutes(chWords)} {t('labels.min')}
                      </div>
                    </div>
                    <Badge variant={status.badgeVariant} className="w-20 justify-center text-xs">
                      {status.label}
                    </Badge>
                    <ChevronRight className="text-muted-foreground/50 group-hover:text-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              )
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
