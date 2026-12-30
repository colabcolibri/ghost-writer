import {Connections} from '@/modules/mcp/Connections'
import { useEffect, useState } from 'react'
import { Activity, KeyRound, ScanSearch, Plug } from 'lucide-react'
import {
  ByokSettingsPanel,
  EngineSettingsDialog,
  ObservabilityPanel,
  type UiByokModelProfile,
  type UiByokProvider,
  type UiByokProviderPreset,
} from '@ghost/ui/base'
import { clearCachedModels } from '@/lib/agent-chat-store'
import {
  agentRepository,
  type AgentProviderId,
  type AgentProviderStatus,
  type AgentModelOption,
} from '@/lib/agent-repository'
import { useI18n } from '@/i18n'
import { DecisionSettings } from './DecisionSettings'
interface Props {
  bookId?:string
  onOpenChange: (open: boolean) => void
  providers: AgentProviderStatus[]
  providerId: AgentProviderId
  model: string
  models: AgentModelOption[]
  userName: string
  userRole: string
  onSelectProvider: (id: AgentProviderId) => void
  onSelectModel: (id: string) => void
  onRefresh: () => Promise<void>
  onProfile: (profile: { userName: string; userRole: string }) => void
}
export function CoauthorSettings(props: Props) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const { providers, providerId, model, models, userName, userRole } = props
  const [byokProviders, setByokProviders] = useState<UiByokProvider[]>([])
  const [byokModels, setByokModels] = useState<UiByokModelProfile[]>([])
  const [byokPresets, setByokPresets] = useState<UiByokProviderPreset[]>([])

  useEffect(() => {
    let cancelled = false
    void agentRepository
      .getByokConfig()
      .then((res) => {
        if (cancelled) return
        setByokProviders(res.byokProviders)
        setByokModels(res.byokModels)
        setByokPresets(res.byokPresets)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <EngineSettingsDialog
      open
      onOpenChange={props.onOpenChange}
      appName="Ghost Writer"
      isolatedProfileLabel={isEn ? 'Isolated GW profile' : 'Perfil isolado GW'}
      providers={providers}
      activeProviderId={providerId}
      selectedModel={model !== 'auto' ? model : undefined}
      models={models}
      userName={userName}
      userRole={userRole}
      onSelectProvider={(id) => props.onSelectProvider(id as AgentProviderId)}
      onSelectModel={(nextModel) => props.onSelectModel(nextModel || 'auto')}
      onInstallProvider={async (id) => {
        await agentRepository.installProvider(id as AgentProviderId)
      }}
      onLoginProvider={async (id) => {
        const res = await agentRepository.loginProvider(id as AgentProviderId)
        clearCachedModels(id as AgentProviderId)
        return res
      }}
      onDisconnectProvider={async (id) => {
        await agentRepository.logoutProvider(id as AgentProviderId)
        clearCachedModels(id as AgentProviderId)
      }}
      onRefresh={props.onRefresh}
      onSaveUserProfile={async (profile) => {
        await agentRepository.savePrefs(profile)
        props.onProfile(profile)
      }}
      extraTabs={[
        {
          id: 'decision',
          label: t('desk.triage'),
          icon: <ScanSearch className="size-3.5" />,
          content: (
            <DecisionSettings
              providers={providers}
              activeStudioProviderId={providerId}
              byokModels={byokModels}
              byokProviders={byokProviders}
            />
          ),
        },
        {
          id: 'byok',
          label: isEn ? 'API Keys (BYOK)' : 'Chaves API (BYOK)',
          icon: <KeyRound className="size-3.5" />,
          content: (
            <ByokSettingsPanel
              providers={providers}
              activeStudioProviderId={providerId}
              byokProviders={byokProviders}
              byokModels={byokModels}
              byokPresets={byokPresets}
              fetchModels={(prov, refresh) =>
                agentRepository.listModels(prov as AgentProviderId, refresh)
              }
              onSaveByokProvider={async (input) => {
                const res = await agentRepository.saveByokProvider(input)
                setByokProviders(res.providers)
              }}
              onTestByokProvider={(id) => agentRepository.testByokProvider(id)}
              onDeleteByokProvider={async (id) => {
                const res = await agentRepository.deleteByokProvider(id)
                setByokProviders(res.providers)
              }}
              onSaveByokModel={async (input) => {
                const res = await agentRepository.saveByokModel(input)
                setByokModels(res.models)
              }}
              onTestByokModel={(id) => agentRepository.testByokModel(id)}
              onDeleteByokModel={async (id) => {
                const res = await agentRepository.deleteByokModel(id)
                setByokModels(res.models)
              }}
            />
          ),
        },
        {
          id: 'external-mcp',
          label: isEn ? 'MCP connections' : 'Conexões MCP',
          icon: <Plug className="size-3.5" />,
          content: <Connections bookId={props.bookId} />,
        },
        {
          id: 'observability',
          label: isEn ? 'Usage & Logs' : 'Consumo & Logs',
          icon: <Activity className="size-3.5" />,
          content: <ObservabilityPanel loadUsage={(p) => agentRepository.getUsage(p)} />,
        },
      ]}
    />
  )
}
