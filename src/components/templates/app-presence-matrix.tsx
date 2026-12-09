import { useMemo, useState } from 'react'
import { AlertTriangle, Eye, Search, Star } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ENTITY_KIND_OPTIONS } from '@/lib/book-kind-modules'
import { buildChapterBadges, type EntityPresenceRow } from '@/lib/editorial-metrics'
import type { BookChapter, BookKind, CharacterProfile, EntityKind } from '@/types/book'

export interface AppPresenceMatrixProps {
  bookId: string
  bookKind: BookKind
  chapters: BookChapter[]
  totalBodyChapters: number
  rows: EntityPresenceRow[]
  locale?: string
  showFilters?: boolean
  emptyMessage?: string
  onOpenChapter: (chapterId: string) => void
  onInspectEntity?: (entity: CharacterProfile) => void
}

export function AppPresenceMatrix({
  bookId,
  bookKind,
  chapters,
  totalBodyChapters,
  rows,
  locale = 'pt-BR',
  showFilters = true,
  emptyMessage,
  onOpenChapter,
  onInspectEntity,
}: AppPresenceMatrixProps) {
  const isEn = locale === 'en'
  const isNonFiction = bookKind === 'nonfiction'
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | EntityKind>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'alerts' | 'active' | 'uncited'>('all')

  const chapterBadges = useMemo(() => buildChapterBadges(chapters), [chapters])
  const totalCols = Math.max(1, chapterBadges.length)
  const heatmapRows = Math.ceil(totalCols / 12)
  const heatmapCols = Math.ceil(totalCols / heatmapRows)

  const filteredRows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return rows.filter((row) => {
      if (isNonFiction && kindFilter !== 'all' && row.entityKind !== kindFilter) {
        return false
      }
      if (statusFilter === 'alerts') {
        if (isNonFiction ? !row.usedBeforeIntro : row.trailingAbsent < 3) return false
      } else if (statusFilter === 'active') {
        if (row.bodyTotalMentions === 0) return false
      } else if (statusFilter === 'uncited') {
        if (row.bodyTotalMentions > 0) return false
      }
      if (q) {
        const hay = `${row.entry.character.name} ${row.entry.character.role || ''} ${(row.entry.character.aliases || []).join(' ')}`.toLocaleLowerCase('pt-BR')
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [rows, query, kindFilter, statusFilter, isNonFiction])

  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {emptyMessage ||
          (isNonFiction
            ? isEn
              ? 'No concepts, practices, or cases registered yet.'
              : 'Nenhum conceito, prática ou estudo de caso cadastrado ainda.'
            : isEn
              ? 'No characters registered yet.'
              : 'Nenhum personagem cadastrado ainda.')}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {showFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative min-w-52 flex-1 max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isNonFiction
                  ? isEn
                    ? 'Filter concept, practice, or alias...'
                    : 'Filtrar conceito, prática ou alias...'
                  : isEn
                    ? 'Filter character...'
                    : 'Filtrar personagem...'
              }
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isNonFiction && (
              <>
                {(['all', 'concept', 'practice', 'case_study'] as const).map((k) => {
                  const active = kindFilter === k
                  const label =
                    k === 'all'
                      ? isEn
                        ? 'All'
                        : 'Todos'
                      : isEn
                        ? ENTITY_KIND_OPTIONS[k].shortEn
                        : ENTITY_KIND_OPTIONS[k].shortPt
                  return (
                    <Button
                      key={k}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setKindFilter(k)}
                    >
                      {label}
                    </Button>
                  )
                })}
              </>
            )}

            {(['all', 'alerts', 'uncited'] as const).map((st) => {
              const active = statusFilter === st
              const label =
                st === 'all'
                  ? isEn
                    ? 'Any status'
                    : 'Qualquer'
                  : st === 'alerts'
                    ? isNonFiction
                      ? isEn
                        ? 'Order alerts'
                        : 'Antes da intro'
                      : isEn
                        ? 'Absent 3+'
                        : 'Ausentes 3+'
                    : isEn
                      ? 'Uncited'
                      : 'Sem menções'
              return (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={active ? 'secondary' : 'ghost'}
                  className="h-7 px-2 text-xs"
                  onClick={() => setStatusFilter(st)}
                >
                  {label}
                </Button>
              )
            })}
          </div>
        </div>
      )}

      {filteredRows.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
          {isEn ? 'No items match the current filters.' : 'Nenhum item encontrado com os filtros atuais.'}
        </p>
      ) : (
        <div className="divide-y rounded-xl border">
          {filteredRows.map((row) => {
            const { character } = row.entry
            const avatarFile = !isNonFiction
              ? character.avatarImage || character.referenceImages?.[0]
              : undefined
            const kindMeta = ENTITY_KIND_OPTIONS[row.entityKind]

            return (
              <div
                key={character.id}
                className="flex flex-col gap-4 p-4 transition-colors hover:bg-muted/20 lg:flex-row lg:items-center lg:gap-6"
              >
                {/* Identity & Summary */}
                <div className="flex min-w-0 shrink-0 items-center gap-3 lg:w-72">
                  {isNonFiction ? (
                    <span
                      className="size-3 shrink-0 rounded-full ring-2 ring-offset-2 ring-offset-background"
                      style={{ backgroundColor: character.color }}
                    />
                  ) : avatarFile ? (
                    <img
                      src={`/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(avatarFile)}`}
                      alt={character.name}
                      className="size-10 shrink-0 rounded-full border object-cover"
                      style={{ borderColor: `${character.color}66` }}
                    />
                  ) : (
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                      style={{ backgroundColor: character.color }}
                    >
                      {character.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-serif text-base font-semibold">
                        {character.name}
                      </span>
                      {isNonFiction && (
                        <Badge
                          variant="outline"
                          className={`shrink-0 px-1.5 py-0 text-[10px] font-medium ${kindMeta.badgeClass}`}
                        >
                          {isEn ? kindMeta.shortEn : kindMeta.shortPt}
                        </Badge>
                      )}
                    </div>

                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="text-foreground/90 font-medium tabular-nums">
                        {row.bodyTotalMentions}{' '}
                        {isEn
                          ? row.bodyTotalMentions === 1
                            ? 'mention'
                            : 'mentions'
                          : row.bodyTotalMentions === 1
                            ? 'menção'
                            : 'menções'}
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {row.bodyChaptersCount}/{Math.max(1, totalBodyChapters)}{' '}
                        {isEn ? 'chaps' : 'caps'}
                      </span>
                      {row.firstSeenIdx >= 0 && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">
                            {isEn ? `1st: C${row.firstSeenIdx + 1}` : `1ª: C${row.firstSeenIdx + 1}`}
                          </span>
                        </>
                      )}
                    </div>

                    {isNonFiction && row.usedBeforeIntro && row.declaredIntroIdx !== undefined && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="size-3 shrink-0" />
                        {isEn
                          ? `Cited in C${row.firstSeenIdx + 1} before intro (C${row.declaredIntroIdx + 1})`
                          : `Citado em C${row.firstSeenIdx + 1} antes da intro (C${row.declaredIntroIdx + 1})`}
                      </div>
                    )}

                    {!isNonFiction && row.trailingAbsent >= 3 && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="size-3 shrink-0" />
                        {isEn
                          ? `Absent for ${row.trailingAbsent} chapters`
                          : `Ausente há ${row.trailingAbsent} capítulos`}
                      </div>
                    )}
                  </div>
                </div>

                {/* Balanced Visual Chapter Heatmap Grid */}
                <div className="min-w-0 flex-1">
                  <div
                    className="grid gap-1.5"
                    style={{
                      gridTemplateColumns: `repeat(${heatmapCols}, minmax(0, 1fr))`,
                    }}
                  >
                    {chapterBadges.map(({ ch, group, short }) => {
                      const count = row.countsByChapter.get(ch.id) || 0
                      const ratio = count > 0 ? Math.max(0.35, count / row.maxInChapter) : 0
                      const isPeak = row.peakChapterId === ch.id && count > 0
                      const isIntro = isNonFiction && character.introducedInChapterId === ch.id
                      const isSideMatter = group !== 'text'

                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => onOpenChapter(ch.id)}
                          title={`${ch.title}: ${count}${isIntro ? (isEn ? ' (Introduced here)' : ' (Introdução)') : ''}`}
                          className={`relative flex flex-col items-center justify-center rounded-md border py-1 text-[10px] leading-tight tabular-nums transition-transform hover:scale-105 cursor-pointer ${
                            isSideMatter ? 'border-dashed bg-muted/25' : ''
                          } ${
                            isIntro
                              ? 'ring-2 ring-primary ring-offset-1 ring-offset-background'
                              : isPeak
                                ? 'ring-1 ring-foreground/40 ring-offset-1'
                                : ''
                          }`}
                          style={
                            count > 0
                              ? {
                                  backgroundColor: character.color,
                                  opacity: ratio,
                                  color: '#fff',
                                  borderColor: 'transparent',
                                }
                              : undefined
                          }
                        >
                          {isIntro && (
                            <Star
                              className="absolute -top-1 -right-1 size-2.5 fill-amber-400 text-amber-500"
                              aria-hidden="true"
                            />
                          )}
                          <span className={count > 0 ? 'opacity-90' : 'text-muted-foreground/70'}>
                            {short}
                          </span>
                          <span
                            className={
                              count > 0
                                ? 'text-xs font-semibold'
                                : 'text-muted-foreground/35 text-xs'
                            }
                          >
                            {count > 0 ? count : '·'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {onInspectEntity && (
                  <div className="flex shrink-0 justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 whitespace-nowrap text-xs"
                      onClick={() => onInspectEntity(character)}
                    >
                      <Eye className="size-3.5 shrink-0" />
                      {isNonFiction
                        ? isEn
                          ? 'View card'
                          : 'Ver ficha'
                        : isEn
                          ? 'Dossier'
                          : 'Ver dossiê'}
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
