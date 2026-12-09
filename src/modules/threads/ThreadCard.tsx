import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components'
import { useI18n } from '@/i18n'
import type {
  BookChapter,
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
  chapterById: Map<string, BookChapter>
  copied?: boolean
  onOpenChapter: (chapterId: string) => void
  onWorkWithAi: (thread: NarrativeThread) => void
  onEdit: (thread: NarrativeThread) => void
  onDelete: (threadId: string) => void
}

function shortChapterLabel(chapter: BookChapter | undefined, fallbackId: string): string {
  if (!chapter) return fallbackId
  return chapter.title.split('—')[0].trim()
}

export function ThreadCard({
  thread,
  chapterById,
  copied = false,
  onOpenChapter,
  onWorkWithAi,
  onEdit,
  onDelete,
}: ThreadCardProps) {
  const { t } = useI18n()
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

        {/* Progression rail + timeline toggle */}
        {orderedBeats.length > 0 && (
          <div className="space-y-4 border-t pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {orderedBeats.map((beat, idx) => {
                  const ch = chapterById.get(beat.chapterId)
                  const beatVisual = BEAT_KIND_VISUALS[beat.kind]
                  return (
                    <div key={beat.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => ch && onOpenChapter(ch.id)}
                        title={`${beatLabel(beat.kind)} — ${ch ? ch.title : beat.chapterId}`}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors cursor-pointer ${beatVisual.railClass}`}
                      >
                        <span
                          className={`size-1.5 rounded-full border ${beatVisual.nodeClass}`}
                        />
                        <span>{shortChapterLabel(ch, beat.chapterId)}</span>
                      </button>
                      {idx < orderedBeats.length - 1 && (
                        <ArrowRight className="text-muted-foreground/50 size-3 shrink-0" />
                      )}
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
