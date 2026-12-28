import { useEffect, useState, type ComponentProps } from 'react'
import { ProviderModelPicker } from '@ghost/ui/base'
import { useI18n } from '@/i18n'
import { agentRepository, type AgentProviderId, type AgentPersistedPrefs } from '@/lib/agent-repository'

type Props = Pick<
  ComponentProps<typeof ProviderModelPicker>,
  'providers' | 'byokProviders' | 'byokModels' | 'activeStudioProviderId'
>
const fetchModels = (id: string, refresh?: boolean) =>
  agentRepository.listModels(id as AgentProviderId, refresh)
export function DecisionSettings(props: Props) {
  const { t } = useI18n()
  const [prefs, setPrefs] = useState<AgentPersistedPrefs>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    void agentRepository
      .getPrefs()
      .then((p) => {
        if (active) setPrefs(p)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [])
  const value = prefs?.roleOverrides?.decider
  return (
    <section className="space-y-4 rounded-xl border p-4 text-sm">
      <h3 className="font-semibold">{t('desk.triage')}</h3>
      <p className="text-muted-foreground">{t('desk.modelHint')}</p>
      <ProviderModelPicker
        {...props}
        capabilityFilter="decision"
        fetchModels={fetchModels}
        providerId={value?.providerId ?? ''}
        model={value?.model ?? ''}
        allowInherit
        inheritLabel={t('desk.autoModel')}
        disabled={!prefs || busy}
        onChange={async (next) => {
          setBusy(true)
          setFailed(false)
          try {
            setPrefs(
              await agentRepository.savePrefs({
                roleOverrides: { decider: next.providerId ? next : null },
              }),
            )
          } catch {
            setFailed(true)
          } finally {
            setBusy(false)
          }
        }}
      />
      {failed && <p role="alert">{t('desk.unavailable')}</p>}
    </section>
  )
}
