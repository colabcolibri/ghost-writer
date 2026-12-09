export type AgentProviderId = 'agy' | 'claude' | 'gemini' | 'codex'

export interface AgentModelOption {
  id: string
  label: string
}

export interface AgentAccountInfo {
  label: string
  method: string
}

export interface AgentProviderStatus {
  id: AgentProviderId
  name: string
  taglinePt: string
  taglineEn: string
  accountHintPt: string
  accountHintEn: string
  installed: boolean
  source: 'managed' | 'system' | 'none'
  canInstall: boolean
  canDisconnect: boolean
  isolatedProfile: boolean
  authenticated: boolean
  account?: AgentAccountInfo
  binaryPath?: string
}

export interface AgentChatAttachment {
  id: string
  fileName: string
  name: string
  mimeType: string
  path: string
  url: string
  sizeBytes: number
}

export interface StudioContextPayload {
  threadId?: string
  bookId?: string
  bookTitle?: string
  bookKind?: 'fiction' | 'nonfiction'
  chapterId?: string
  chapterTitle?: string
  activeView?: string
  activeViewLabel?: string
  selectedText?: string
  locale?: 'pt-BR' | 'en'
}

export type AgentSubtaskStatus = 'running' | 'done' | 'error' | 'cancelled'

export interface AgentSubtaskStep {
  id: string
  name: string
  detail?: string
  status: 'running' | 'done'
  at: string
}

export type AgentSubtaskSource = 'gw' | 'native'

export interface AgentSubtaskRecord {
  id: string
  threadId: string
  bookId?: string
  source?: AgentSubtaskSource
  subagentType?: string
  externalId?: string
  parentRunId?: string
  title: string
  role: string
  prompt: string
  providerId: AgentProviderId
  model?: string
  status: AgentSubtaskStatus
  createdAt: string
  finishedAt?: string
  durationMs?: number
  steps: AgentSubtaskStep[]
  result?: string
  error?: string
  deliveredToParent?: boolean
}

export type AgentStreamEvent =
  | { type: 'session'; sessionId: string }
  | {
      type: 'tool'
      stepId?: string
      name: string
      detail?: string
      status?: 'running' | 'done'
      input?: string
      output?: string
      durationMs?: number
    }
  | { type: 'text'; delta: string }
  | { type: 'done'; sessionId?: string }
  | { type: 'error'; message: string }

export interface AgentTurnSpawnSpec {
  args: string[]
  env?: Record<string, string>
  cwd?: string
}

export interface AgentLoginResult {
  ok: boolean
  authUrl?: string
  message: string
}

export interface AgentProviderAdapter {
  readonly id: AgentProviderId
  readonly name: string
  readonly taglinePt: string
  readonly taglineEn: string
  readonly accountHintPt: string
  readonly accountHintEn: string
  readonly npmPackage?: string
  readonly binName: string
  readonly isolatedProfile: boolean
  checkAuth(binPath: string): Promise<boolean>
  getAccountInfo(binPath?: string): Promise<AgentAccountInfo | undefined>
  listModels(binPath?: string): Promise<AgentModelOption[]>
  startLogin(binPath: string, mcpUrl: string): Promise<AgentLoginResult>
  disconnect?(): Promise<void>
  buildTurnSpec(opts: {
    prompt: string
    sessionId?: string
    model?: string
    mcpUrl: string
    mcpConfigPath: string
    booksRoot: string
  }): AgentTurnSpawnSpec
  parseStreamLine(line: string): AgentStreamEvent[]
}
