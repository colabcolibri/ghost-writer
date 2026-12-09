import fs from 'node:fs/promises'
import path from 'node:path'
import { getGwHomeDir } from './runtime-manager.ts'
import type { AgentProviderId } from './types.ts'

export interface PersistedAgentPrefs {
  providerId?: AgentProviderId
  modelByProvider: Partial<Record<AgentProviderId, string>>
}

const VALID_PROVIDERS = new Set<AgentProviderId>(['agy', 'claude', 'gemini', 'codex'])

function getPrefsFilePath(): string {
  return path.join(getGwHomeDir(), 'agent-prefs.json')
}

function sanitizePrefs(raw: unknown): PersistedAgentPrefs {
  if (!raw || typeof raw !== 'object') return { modelByProvider: {} }
  const obj = raw as Record<string, unknown>
  const providerId =
    typeof obj.providerId === 'string' && VALID_PROVIDERS.has(obj.providerId as AgentProviderId)
      ? (obj.providerId as AgentProviderId)
      : undefined

  const modelByProvider: Partial<Record<AgentProviderId, string>> = {}
  if (obj.modelByProvider && typeof obj.modelByProvider === 'object') {
    for (const [k, v] of Object.entries(obj.modelByProvider as Record<string, unknown>)) {
      if (VALID_PROVIDERS.has(k as AgentProviderId) && typeof v === 'string' && v.trim()) {
        modelByProvider[k as AgentProviderId] = v.trim()
      }
    }
  }

  return { providerId, modelByProvider }
}

export async function readPersistedAgentPrefs(): Promise<PersistedAgentPrefs> {
  try {
    const raw = await fs.readFile(getPrefsFilePath(), 'utf-8')
    return sanitizePrefs(JSON.parse(raw))
  } catch {
    return { modelByProvider: {} }
  }
}

export async function writePersistedAgentPrefs(patch: {
  providerId?: AgentProviderId
  modelForProvider?: { providerId: AgentProviderId; model: string }
}): Promise<PersistedAgentPrefs> {
  const current = await readPersistedAgentPrefs()
  const next: PersistedAgentPrefs = {
    providerId:
      patch.providerId && VALID_PROVIDERS.has(patch.providerId)
        ? patch.providerId
        : current.providerId,
    modelByProvider: {
      ...current.modelByProvider,
      ...(patch.modelForProvider &&
      VALID_PROVIDERS.has(patch.modelForProvider.providerId) &&
      patch.modelForProvider.model.trim()
        ? { [patch.modelForProvider.providerId]: patch.modelForProvider.model.trim() }
        : {}),
    },
  }

  const filePath = getPrefsFilePath()
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, `${JSON.stringify(next, null, 2)}\n`, 'utf-8')
  return next
}
