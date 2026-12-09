import { useMemo, useState } from 'react'
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { AppPopover, Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type {
  BookChapter,
  BookKind,
  NarrativeThread,
  NarrativeThreadKind,
  NarrativeThreadStatus,
  ThreadBeatKind,
} from '@/types/book'
import {
  BEAT_KIND_VISUALS,
  THREAD_KIND_VISUALS,
  THREAD_STATUS_VISUALS,
} from './thread-visuals'
import { AuditSourceBadge } from './AuditSourceBadge'

interface ThreadCardProps {
  thread: NarrativeThread
  bookKind?: BookKind
  chapterById: Map<string, BookChapter>
  chapterOrderById?: Map<string, number>
  copied?: boolean
  onOpenChapter: (chapterId: string) => void
  onWorkWithAi: (thread: NarrativeThread) => void
  onEdit: (thread: NarrativeThread) => void
  onDelete: (threadId: string) => void
}

export function ThreadCard({
  thread,
  bookKind = 'fiction',
  chapterById,
  chapterOrderById,
  copied = false,
  onOpenChapter,
  onWorkWithAi,
  onEdit,
  onDelete,
}: ThreadCardProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const isNonFiction = bookKind === 'nonfiction'
  const [expanded, setExpanded] = useState(false)

  const kindVisual = THREAD_KIND_VISUALS[thread.kind]
  const statusVisual = THREAD_STATUS_VISUALS[thread.status]

  const orderedBeats = useMemo(() => {
    return [...thread.beats].sort((a, b) => {
      const orderA = chapterById.get(a.chapterId)?.order ?? Number.MAX_SAFE_INTEGER
      const orderB = chapterById.get(b.chapterId)?.order ?? Number.MAX_SAFE_INTEGER
      return orderA - orderB
    })
  }, [thread.beats, chapterById])

  const kindLabel = (kind: NarrativeThreadKind) => {
    if (isNonFiction) {
      const nfMap: Record<NarrativeThreadKind, string> = {
        plot: isEn ? 'Core Pillar' : 'Pilar Central',
        character_arc: isEn ? 'Practice Arc' : 'Jornada Prática',
        mystery: isEn ? 'Open Question' : 'Questão Aberta',
        theme: isEn ? 'Theme' : 'Tema',
        object: isEn ? 'Concept Anchor' : 'Conceito-Âncora',
      }
      return nfMap[kind]
    }
    const map: Record<NarrativeThreadKind, string> = {
      plot: t('threads.kindPlot'),
      character_arc: t('threads.kindCharacterArc'),
      mystery: t('threads.kindMystery'),
      theme: t('threads.kindTheme'),
      object: t('threads.kindObject'),
    }
    return map[kind]
  }

  const statusLabel = (status: NarrativeThreadStatus) => {
    const map: Record<NarrativeThreadStatus, string> = {
      open: t('threads.statusOpen'),
      developing: t('threads.statusDeveloping'),
      ongoing: t('threads.statusOngoing'),
      resolved: t('threads.statusResolved'),
      abandoned: t('threads.statusAbandoned'),
    }
    return map[status]
  }

  const beatLabel = (kind: ThreadBeatKind) => {
    if (isNonFiction) {
      const nfMap: Record<ThreadBeatKind, string> = {
        planted: isEn ? 'Introduced' : 'Abertura',
        developed: isEn ? 'Developed' : 'Desenvolvido',
        twist: isEn ? 'Deepened' : 'Aprofundamento',
        resolved: isEn ? 'Closed' : 'Fechamento',
      }
      return nfMap[kind]
    }
    const map: Record<ThreadBeatKind, string> = {
      planted: t('threads.beatPlanted'),
      developed: t('threads.beatDeveloped'),
      twist: t('threads.beatTwist'),
      resolved: t('threads.beatResolved'),
    }
    return map[kind]
  }

  return (
    <Card
      className={`editorial-sheet overflow-hidden border-l-4 ${statusVisual.accentBorderClass}`}
    >
      <CardContent className="space-y-4 p-5">
        {/* Top bar: badges left, actions right — title stays full-width below */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={`gap-1.5 text-xs font-medium ${statusVisual.badgeClass}`}
              >
                <span className={`size-1.5 rounded-full ${statusVisual.dotClass}`} />
                {statusLabel(thread.status)}
              </Badge>
              <Badge
                variant="outline"
                className={`text-xs font-medium ${kindVisual.badgeClass}`}
              >
                {kindLabel(thread.kind)}
              </Badge>
              {thread.scope === 'collection' && (
                <Badge variant="outline" className="gap-1 text-xs">
                  <Layers className="size-3" />
                  {t('inspector.collectionBadge')}
                </Badge>
              )}
              <AuditSourceBadge
                auditRefs={thread.auditRefs}
                auditPassId={thread.auditPassId}
                auditRunAt={thread.auditRunAt}
              />
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant={copied ? 'default' : 'outline'}
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs"
                onClick={() => onWorkWithAi(thread)}
              >
                {copied ? <Check className="size-3.5" /> : <Sparkles className="size-3.5" />}
                {copied ? t('threads.copiedWorkPrompt') : t('threads.workWithAi')}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                title={t('threads.editThread')}
                onClick={() => onEdit(thread)}
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive size-8"
                title={t('common.delete')}
                onClick={() => onDelete(thread.id)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>

          <h3 className="font-serif text-xl leading-snug font-semibold tracking-tight">
            {thread.title}
          </h3>

          {thread.description && (
            <p className="text-muted-foreground text-sm leading-relaxed">
              {thread.description}
            </p>
          )}
        </div>

        {/* Interactive progression rail + Timeline toggle */}
        {orderedBeats.length > 0 && (
          <div className="space-y-3 border-t pt-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Compact Clickable Beat Track with Popover details */}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                {orderedBeats.map((beat, idx) => {
                  const ch = chapterById.get(beat.chapterId)
                  const chNum = chapterOrderById?.get(beat.chapterId)
                  const beatVisual = BEAT_KIND_VISUALS[beat.kind]
                  const shortCode = chNum ? `C${chNum}` : ch?.title.slice(0, 6) || beat.chapterId
                  return (
                    <div key={beat.id} className="flex items-center gap-1.5">
                      {idx > 0 && <span className="bg-border h-px w-3 shrink-0" />}
                      <AppPopover
                        title={
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${beatVisual.badgeClass}`}
                            >
                              {beatLabel(beat.kind)}
                            </span>
                            <span className="text-muted-foreground truncate text-[11px] font-normal">
                              {ch ? ch.title : beat.chapterId}
                            </span>
                          </div>
                        }
                        className="w-80"
                        trigger={
                          <button
                            type="button"
                            className="hover:bg-accent/60 bg-muted/35 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors"
                          >
                            <span className={`size-2 rounded-full border ${beatVisual.nodeClass}`} />
                            <span className="font-mono tabular-nums">{shortCode}</span>
                          </button>
                        }
                      >
                        <p className="text-foreground/90 text-xs leading-relaxed">
                          {beat.summary}
                        </p>
                        {ch && (
                          <div className="pt-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 w-full gap-1.5 text-xs"
                              onClick={() => onOpenChapter(ch.id)}
                            >
                              <BookOpen className="size-3" />
                              {isEn ? 'Open chapter' : 'Abrir capítulo'}
                            </Button>
                          </div>
                        )}
                      </AppPopover>
                    </div>
                  )
                })}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground h-7 shrink-0 gap-1 px-2 text-xs"
                onClick={() => setExpanded((prev) => !prev)}
              >
                {expanded ? (
                  <>
                    <ChevronUp className="size-3.5" />
                    {t('threads.hideTimeline')}
                  </>
                ) : (
                  <>
                    <ChevronDown className="size-3.5" />
                    {t('threads.showTimeline', { count: orderedBeats.length })}
                  </>
                )}
              </Button>
            </div>

            {/* Connected vertical story timeline */}
            {expanded && (
              <ol className="relative ml-2 space-y-3 border-l-2 border-border/80 pl-5">
                {orderedBeats.map((beat) => {
                  const ch = chapterById.get(beat.chapterId)
                  const beatVisual = BEAT_KIND_VISUALS[beat.kind]
                  return (
                    <li key={beat.id} className="relative">
                      <span
                        className={`absolute top-1.5 -left-[27px] size-3 rounded-full border-2 ${beatVisual.nodeClass}`}
                      />
                      <div className="bg-surface/40 hover:bg-surface/80 rounded-lg border border-border/70 px-3.5 py-2.5 transition-colors">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${beatVisual.badgeClass}`}
                            >
                              {beatLabel(beat.kind)}
                            </span>
                            <button
                              type="button"
                              onClick={() => ch && onOpenChapter(ch.id)}
                              className="text-foreground hover:text-primary text-xs font-medium underline-offset-4 hover:underline cursor-pointer"
                            >
                              {ch ? ch.title : beat.chapterId}
                            </button>
                          </div>
                        </div>
                        <p className="text-foreground/90 text-sm leading-relaxed">
                          {beat.summary}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
