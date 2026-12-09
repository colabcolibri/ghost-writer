import { useState } from 'react'
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { AppDialog, Badge, Button } from '@/components'
import { useI18n } from '@/i18n'
import { clearCachedModels } from '@/lib/agent-chat-store'
import {
  agentRepository,
  type AgentProviderId,
  type AgentProviderStatus,
} from '@/lib/agent-repository'

interface ProviderConnectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  providers: AgentProviderStatus[]
  onRefresh: () => Promise<void>
  onSelectProvider: (id: AgentProviderId) => void
}

export function ProviderConnectDialog({
  open,
  onOpenChange,
  providers,
  onRefresh,
  onSelectProvider,
}: ProviderConnectDialogProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [busyId, setBusyId] = useState<AgentProviderId | null>(null)
  const [feedback, setFeedback] = useState<{
    providerId: AgentProviderId
    message: string
    authUrl?: string
    isError?: boolean
  } | null>(null)

  async function handleInstall(id: AgentProviderId) {
    setBusyId(id)
    setFeedback(null)
    try {
      await agentRepository.installProvider(id)
      await onRefresh()
      setFeedback({
        providerId: id,
        message: t('agent.installedSuccess'),
      })
    } catch (err) {
      setFeedback({
        providerId: id,
        message: err instanceof Error ? err.message : t('agent.installFailed'),
        isError: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  async function handleLogin(id: AgentProviderId) {
    setBusyId(id)
    setFeedback(null)
    try {
      const res = await agentRepository.loginProvider(id)
      if (res.authUrl) {
        window.open(res.authUrl, '_blank', 'noopener,noreferrer')
      }
      clearCachedModels(id)
      setFeedback({
        providerId: id,
        message: res.message,
        authUrl: res.authUrl,
        isError: !res.ok,
      })
      await onRefresh()
    } catch (err) {
      setFeedback({
        providerId: id,
        message: err instanceof Error ? err.message : t('agent.loginFailed'),
        isError: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  async function handleDisconnect(id: AgentProviderId) {
    setBusyId(id)
    setFeedback(null)
    try {
      await agentRepository.logoutProvider(id)
      clearCachedModels(id)
      await onRefresh()
      setFeedback({
        providerId: id,
        message: t('agent.disconnectedSuccess'),
      })
    } catch (err) {
      setFeedback({
        providerId: id,
        message: err instanceof Error ? err.message : t('agent.loginFailed'),
        isError: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('agent.connectTitle')}
      description={t('agent.connectDesc')}
      maxWidthClass="sm:max-w-2xl"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => void onRefresh()}
          >
            <RefreshCw className="size-3.5" />
            {t('agent.refreshStatus')}
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close')}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {providers.map((p) => {
          const isBusy = busyId === p.id
          const itemFeedback = feedback?.providerId === p.id ? feedback : null
          const ready = p.installed && p.authenticated

          return (
            <div
              key={p.id}
              className="bg-card space-y-2.5 rounded-xl border p-4 transition-colors"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-semibold">{p.name}</h4>
                    {ready ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-emerald-500/35 bg-emerald-500/12 text-xs text-emerald-700 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="size-3" />
                        {t('agent.statusReady')}
                      </Badge>
                    ) : p.installed ? (
                      <Badge
                        variant="outline"
                        className="border-amber-500/35 bg-amber-500/12 text-xs text-amber-800 dark:text-amber-300"
                      >
                        {t('agent.statusNeedsLogin')}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs">
                        {t('agent.statusNotInstalled')}
                      </Badge>
                    )}
                    {p.isolatedProfile && (
                      <Badge variant="secondary" className="text-xs">
                        {t('agent.isolatedBadge')}
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {isEn ? p.taglineEn : p.taglinePt}
                  </p>
                  {p.account ? (
                    <div className="bg-surface/70 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs">
                      <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="font-medium">{p.account.label}</span>
                      <span className="text-muted-foreground">· {p.account.method}</span>
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-xs opacity-80">
                      {isEn ? p.accountHintEn : p.accountHintPt}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!p.installed && p.canInstall && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5 text-xs"
                      disabled={Boolean(busyId)}
                      onClick={() => void handleInstall(p.id)}
                    >
                      {isBusy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Download className="size-3.5" />
                      )}
                      {isBusy ? t('agent.installing') : t('agent.installBtn')}
                    </Button>
                  )}

                  {p.installed && !p.authenticated && (
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      disabled={Boolean(busyId)}
                      onClick={() => void handleLogin(p.id)}
                    >
                      {isBusy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <LogIn className="size-3.5" />
                      )}
                      {t('agent.loginBtn')}
                    </Button>
                  )}

                  {ready && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => {
                          onSelectProvider(p.id)
                          onOpenChange(false)
                        }}
                      >
                        {t('agent.useProvider')}
                      </Button>
                      {p.canDisconnect && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive h-8 gap-1 px-2 text-xs"
                          disabled={Boolean(busyId)}
                          onClick={() => void handleDisconnect(p.id)}
                          title={t('agent.disconnectBtn')}
                        >
                          <LogOut className="size-3.5" />
                          {t('agent.disconnectBtn')}
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {itemFeedback && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    itemFeedback.isError
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-border bg-surface/70 text-foreground/90'
                  }`}
                >
                  <span>{itemFeedback.message}</span>
                  {itemFeedback.authUrl && (
                    <a
                      href={itemFeedback.authUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary inline-flex items-center gap-1 font-medium underline"
                    >
                      {t('agent.openAuthLink')}
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </AppDialog>
  )
}
