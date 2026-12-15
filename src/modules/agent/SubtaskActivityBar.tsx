import { ScrollArea } from '@/components'
import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Loader2,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react'
import { AppConfirmDialog, Badge, Button } from '@/components'
import { useI18n } from '@/i18n'
import type { AgentSubtaskRecord } from '@/lib/agent-repository'
import { computeSubtaskDisplayStatus, type SubtaskDisplayStatus } from './agent-work-status'
import { ChatMarkdown } from '@ghost/ui'

interface SubtaskActivityBarProps {
  subtasks: AgentSubtaskRecord[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onCancel: (taskId: string) => void
  onDelete: (taskId: string) => void
  onNotifyAgent?: (task: AgentSubtaskRecord) => void
  onOpenGwLink?: (href: string) => void
}

function formatDuration(ms?: number): string {
  if (!ms || ms < 0) return ''
  const secs = Math.round(ms / 1000)
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  const rem = secs % 60
  return `${mins}m ${rem}s`
}

export function SubtaskActivityBar({
  subtasks,
  open,
  onOpenChange,
  onCancel,
  onDelete,
  onNotifyAgent,
  onOpenGwLink,
}: SubtaskActivityBarProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [internalExpanded, setInternalExpanded] = useState(false)
  const [openTaskIds, setOpenTaskIds] = useState<Set<string>>(new Set())
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'delete' | 'cancel'
    task: AgentSubtaskRecord
  } | null>(null)

  const expanded = open !== undefined ? open : internalExpanded
  const setExpanded = (next: boolean) => {
    setInternalExpanded(next)
    onOpenChange?.(next)
  }

  if (subtasks.length === 0 && !expanded) return null

  const runningCount = subtasks.filter((st) => st.status === 'running').length
  const pendingCount = subtasks.filter(
    (st) => computeSubtaskDisplayStatus(st) === 'pending',
  ).length

  function statusBadgeProps(status: SubtaskDisplayStatus): { label: string; className: string } {
    switch (status) {
      case 'running':
        return {
          label: t('agent.workStatusRunning'),
          className: 'border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-400',
        }
      case 'pending':
        return {
          label: t('agent.workStatusPending'),
          className: 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400',
        }
      case 'done':
        return {
          label: t('agent.workStatusDone'),
          className: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        }
      case 'error':
        return {
          label: t('agent.workStatusError'),
          className: 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400',
        }
      case 'cancelled':
        return {
          label: t('agent.subtaskStatusCancelled'),
          className: 'border-border bg-muted/60 text-muted-foreground',
        }
    }
  }

  function toggleTaskDetail(id: string) {
    setOpenTaskIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="border-border/60 bg-surface/75 shrink-0 border-b text-xs">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="hover:bg-accent/40 flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 transition-colors"
      >
        <div className="flex items-center gap-2">
          {runningCount > 0 ? (
            <Loader2 className="text-primary size-3.5 animate-spin shrink-0" />
          ) : pendingCount > 0 ? (
            <Clock className="size-3.5 shrink-0 text-amber-500" />
          ) : (
            <Layers className="text-muted-foreground size-3.5 shrink-0" />
          )}
          <span className="font-medium">
            {runningCount > 0
              ? t('agent.subtasksRunning', { count: runningCount })
              : pendingCount > 0
                ? t('agent.subtasksPending', { count: pendingCount })
                : t('agent.subtasksHistory', { count: subtasks.length })}
          </span>
          {(runningCount > 0 || pendingCount > 0) && subtasks.length > runningCount && (
            <span className="text-muted-foreground text-[11px]">
              · {subtasks.length} total
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="text-muted-foreground size-3.5 shrink-0" />
        ) : (
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
        )}
      </button>

      {expanded && (
        <ScrollArea className="min-h-0 max-h-72">
          <div className="space-y-2 border-t px-3 py-2.5">
            {subtasks.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-xs">
                {t('agent.subtasksEmpty')}
              </p>
            ) : (
              subtasks.map((task) => {
                const isOpen = openTaskIds.has(task.id)
                const displayStatus = computeSubtaskDisplayStatus(task)
                const isRunning = displayStatus === 'running'
                const badge = statusBadgeProps(displayStatus)
                const isNative = task.source === 'native'
                return (
                  <div
                    key={task.id}
                    className="bg-card overflow-hidden rounded-lg border"
                  >
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => toggleTaskDetail(task.id)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        {isRunning ? (
                          <Loader2 className="text-primary size-3.5 animate-spin shrink-0" />
                        ) : displayStatus === 'pending' ? (
                          <Clock className="size-3.5 shrink-0 text-amber-500" />
                        ) : displayStatus === 'done' ? (
                          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                        ) : (
                          <XCircle className="size-3.5 shrink-0 text-rose-500" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-medium">{task.title}</span>
                            <Badge
                              variant="outline"
                              className={`px-1.5 py-0 text-[10px] font-medium ${badge.className}`}
                            >
                              {badge.label}
                            </Badge>
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                              {task.role}
                            </Badge>
                          </div>
                          <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="font-mono">{task.providerId}</span>
                            <span>
                              · {isNative ? task.subagentType || t('agent.subtaskSourceNative') : 'GW'}
                            </span>
                            {(task.steps ?? []).length > 0 && (
                              <span>
                                · {t('agent.subtaskStepsLabel', { count: (task.steps ?? []).length })}
                              </span>
                            )}
                            {task.durationMs ? (
                              <span className="inline-flex items-center gap-0.5">
                                · <Clock className="size-2.5" /> {formatDuration(task.durationMs)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {isRunning && !isNative ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive h-6 px-1.5 text-[11px]"
                            onClick={() => setConfirmAction({ kind: 'cancel', task })}
                          >
                            {t('agent.subtaskCancel')}
                          </Button>
                        ) : !isRunning ? (
                          <>
                            {displayStatus === 'pending' && onNotifyAgent && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-6 gap-1 px-2 text-[10px]"
                                onClick={() => onNotifyAgent(task)}
                              >
                                <Send className="size-2.5" />
                                {t('agent.subtaskDeliverNow')}
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ kind: 'delete', task })}
                              className="text-muted-foreground hover:text-destructive cursor-pointer p-1"
                              title={t('common.delete')}
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="bg-surface/50 space-y-2 border-t px-3 py-2.5 text-xs">
                        {task.prompt && (
                          <div className="space-y-1">
                            <p className="text-muted-foreground text-[10px] font-semibold tracking-wider uppercase">
                              {t('agent.subtaskPromptLabel')}
                            </p>
                            <p className="text-muted-foreground line-clamp-4 whitespace-pre-wrap text-[11px] leading-relaxed">
                              {task.prompt}
                            </p>
                          </div>
                        )}
                        {(task.steps ?? []).length > 0 && (
                          <div className="space-y-1">
                            <p className="text-muted-foreground text-[10px] font-semibold tracking-wider uppercase">
                              {t('agent.subtaskStepsLabel', { count: (task.steps ?? []).length })}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {(task.steps ?? []).map((st) => (
                                <Badge
                                  key={st.id}
                                  variant="secondary"
                                  className="font-mono text-[10px] font-normal"
                                >
                                  {st.name}
                                  {st.detail ? `: ${st.detail.slice(0, 32)}` : ''}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {task.error && (
                          <p className="text-destructive text-xs leading-relaxed">{task.error}</p>
                        )}
                        {task.result && (
                          <div className="space-y-1">
                            <p className="text-muted-foreground text-[10px] font-semibold tracking-wider uppercase">
                              {t('agent.subtaskResultLabel')}
                            </p>
                            <div className="rounded-md border bg-background/70 p-2.5">
                              <ChatMarkdown content={task.result} onNavigateGwLink={onOpenGwLink} />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </ScrollArea>
      )}
      <AppConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setConfirmAction(null)
        }}
        title={
          confirmAction?.kind === 'cancel'
            ? isEn
              ? 'Cancel running subagent?'
              : 'Cancelar subagente em andamento?'
            : isEn
              ? 'Delete subagent record?'
              : 'Excluir subagente do histórico?'
        }
        description={
          confirmAction?.kind === 'cancel'
            ? isEn
              ? `This will stop "${confirmAction.task.title}" before it finishes.`
              : `Isso vai interromper "${confirmAction.task.title}" antes de concluir o trabalho.`
            : isEn
              ? `This will permanently remove "${confirmAction?.task.title || ''}" and its output from the subtasks list.`
              : `Isso vai remover permanentemente "${confirmAction?.task.title || ''}" e o resultado dele da lista de subagentes.`
        }
        confirmLabel={
          confirmAction?.kind === 'cancel'
            ? isEn
              ? 'Cancel subagent'
              : 'Cancelar subagente'
            : isEn
              ? 'Delete'
              : 'Excluir'
        }
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={() => {
          if (!confirmAction) return
          if (confirmAction.kind === 'cancel') {
            onCancel(confirmAction.task.id)
          } else {
            onDelete(confirmAction.task.id)
          }
          setConfirmAction(null)
        }}
      />
    </div>
  )
}
