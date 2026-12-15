import { ScrollArea } from '@/components'
import { useCallback, useEffect, useState } from 'react'
import {
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  WifiOff,
} from 'lucide-react'
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components'
import { useI18n } from '@/i18n'
import {
  updateCheckerRepository,
  type UpdateCheckResult,
} from '@/lib/update-checker-repository'

interface UpdateCheckerControlProps {
  variant: 'badge' | 'panel'
}

export function UpdateCheckerControl({ variant }: UpdateCheckerControlProps) {
  const { locale } = useI18n()
  const isEn = locale === 'en'

  const [info, setInfo] = useState<UpdateCheckResult | null>(null)
  const [checking, setChecking] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [updateMessage, setUpdateMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [open, setOpen] = useState(false)

  const runCheck = useCallback(async (force = false) => {
    setChecking(true)
    try {
      const res = await updateCheckerRepository.check(force)
      setInfo(res)
    } catch {
      // keep silent when offline or in static preview
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    void runCheck(false)
  }, [runCheck])

  const handleApplyUpdate = useCallback(async () => {
    setUpdating(true)
    setUpdateMessage(null)
    try {
      const res = await updateCheckerRepository.applyUpdate()
      setUpdateMessage({
        ok: res.ok,
        text: res.ok
          ? isEn
            ? 'Updated! Restart the Ghost Writer server to load the new version.'
            : 'Atualizado! Reinicie o servidor do Ghost Writer para carregar a nova versão.'
          : res.output,
      })
      if (res.ok) {
        void runCheck(true)
      }
    } catch (err) {
      setUpdateMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Erro ao atualizar.',
      })
    } finally {
      setUpdating(false)
    }
  }, [isEn, runCheck])

  // Compact header badge: only visible when an update is actually available
  if (variant === 'badge') {
    if (!info || info.status !== 'update_available') return null
    return (
      <Popover open={open} onOpenChange={(next) => setOpen(next)}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
              title={
                isEn
                  ? `${info.behindBy} new update(s) available on GitHub`
                  : `${info.behindBy} atualização(ões) disponível(is) no GitHub`
              }
            />
          }
        >
          <ArrowUpCircle className="size-3.5 shrink-0" />
          <span className="hidden md:inline">
            {isEn ? `Update (+${info.behindBy})` : `Nova versão (+${info.behindBy})`}
          </span>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 space-y-3 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold">
                {isEn ? 'New version on GitHub' : 'Nova versão no GitHub'}
              </p>
              <p className="text-muted-foreground font-mono text-[11px]">
                {info.localShortSha || 'local'} → {info.remoteShortSha} (+{info.behindBy})
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              disabled={checking}
              onClick={() => void runCheck(true)}
              title={isEn ? 'Check again' : 'Verificar novamente'}
            >
              <RefreshCw className={`size-3.5 ${checking ? 'animate-spin' : ''}`} />
            </Button>
          </div>

          {info.latestCommits.length > 0 && (
            <ScrollArea className="min-h-0 max-h-40">
              <ul className="bg-muted/40 space-y-1.5 rounded-lg border p-2 text-[11px]">
                {info.latestCommits.map((c) => (
                  <li key={c.sha} className="flex items-start gap-1.5 leading-snug">
                    <span className="text-muted-foreground shrink-0 font-mono text-[10px]">
                      {c.sha}
                    </span>
                    <span className="line-clamp-2">{c.message}</span>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          )}

          {updateMessage && (
            <p
              className={`rounded-md border px-2.5 py-1.5 text-[11px] leading-relaxed ${
                updateMessage.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-destructive/30 bg-destructive/10 text-destructive'
              }`}
            >
              {updateMessage.text}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <a
              href={info.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[11px]"
            >
              <ExternalLink className="size-3" />
              GitHub
            </a>
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              disabled={updating}
              onClick={() => void handleApplyUpdate()}
            >
              {updating ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Download className="size-3" />
              )}
              {updating
                ? isEn
                  ? 'Updating…'
                  : 'Atualizando…'
                : isEn
                  ? 'Update now'
                  : 'Atualizar agora'}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    )
  }

  // Full settings panel section
  return (
    <div className="bg-muted/40 space-y-2.5 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xs font-medium">
            {isEn ? 'Ghost Writer updates (GitHub)' : 'Atualizações do Ghost Writer (GitHub)'}
          </p>
          <p className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
            {info?.status === 'update_available' ? (
              <>
                <ArrowUpCircle className="size-3 text-amber-600 dark:text-amber-400" />
                <span>
                  {isEn
                    ? `${info.behindBy} new commit(s) available (${info.localShortSha} → ${info.remoteShortSha})`
                    : `${info.behindBy} novidade(s) disponível(is) (${info.localShortSha} → ${info.remoteShortSha})`}
                </span>
              </>
            ) : info?.status === 'offline' ? (
              <>
                <WifiOff className="size-3" />
                <span>{isEn ? 'Offline — could not reach GitHub' : 'Offline — não foi possível consultar o GitHub'}</span>
              </>
            ) : info ? (
              <>
                <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isEn
                    ? `Up to date (v${info.appVersion} · ${info.localShortSha || info.branch})`
                    : `Atualizado (v${info.appVersion} · ${info.localShortSha || info.branch})`}
                </span>
              </>
            ) : (
              <span>{isEn ? 'Checking GitHub…' : 'Verificando no GitHub…'}</span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {info?.status === 'update_available' && (
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1 px-2.5 text-xs"
              disabled={updating}
              onClick={() => void handleApplyUpdate()}
            >
              {updating ? <Loader2 className="size-3 animate-spin" /> : <Download className="size-3" />}
              {isEn ? 'Update' : 'Atualizar'}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            disabled={checking}
            onClick={() => void runCheck(true)}
          >
            <RefreshCw className={`size-3 ${checking ? 'animate-spin' : ''}`} />
            {isEn ? 'Check' : 'Verificar'}
          </Button>
        </div>
      </div>

      {info?.status === 'update_available' && info.latestCommits.length > 0 && (
        <ScrollArea className="min-h-0 max-h-28">
          <ul className="bg-background/70 space-y-1 rounded-md border p-2 text-[11px]">
            {info.latestCommits.map((c) => (
              <li key={c.sha} className="flex items-start gap-1.5">
                <span className="text-muted-foreground shrink-0 font-mono text-[10px]">{c.sha}</span>
                <span className="truncate">{c.message}</span>
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}

      {updateMessage && (
        <p
          className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
            updateMessage.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {updateMessage.text}
        </p>
      )}
    </div>
  )
}
