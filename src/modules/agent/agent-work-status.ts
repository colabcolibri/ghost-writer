import type { ChatMessage, ChatToolActivity } from '@/lib/agent-chat-store'
import type { AgentSubtaskRecord } from '@/lib/agent-repository'

export type AgentWorkStatus = 'idle' | 'running' | 'pending' | 'done' | 'error'
export type SubtaskDisplayStatus = 'running' | 'pending' | 'done' | 'error' | 'cancelled'

export interface ThreadWorkStatusSummary {
  status: AgentWorkStatus
  runningSubtasks: number
  pendingSubtasks: number
  totalSubtasks: number
}

export function computeSubtaskDisplayStatus(task: AgentSubtaskRecord): SubtaskDisplayStatus {
  if (task.status === 'running') return 'running'
  if (task.status === 'error') return 'error'
  if (task.status === 'cancelled') return 'cancelled'
  if (!task.deliveredToParent) return 'pending'
  return 'done'
}

export function computeThreadWorkStatus(params: {
  isStreaming?: boolean
  messages: ChatMessage[]
  subtasks: AgentSubtaskRecord[]
}): ThreadWorkStatusSummary {
  const { isStreaming = false, messages, subtasks } = params
  const runningSubtasks = subtasks.filter((st) => st.status === 'running').length
  const pendingSubtasks = subtasks.filter(
    (st) => st.status === 'done' && !st.deliveredToParent,
  ).length

  if (isStreaming || runningSubtasks > 0) {
    return {
      status: 'running',
      runningSubtasks,
      pendingSubtasks,
      totalSubtasks: subtasks.length,
    }
  }

  if (pendingSubtasks > 0) {
    return {
      status: 'pending',
      runningSubtasks,
      pendingSubtasks,
      totalSubtasks: subtasks.length,
    }
  }

  if (messages.length === 0) {
    return {
      status: 'idle',
      runningSubtasks: 0,
      pendingSubtasks: 0,
      totalSubtasks: subtasks.length,
    }
  }

  const last = messages[messages.length - 1]
  if (last.role === 'user') {
    return {
      status: 'pending',
      runningSubtasks: 0,
      pendingSubtasks: 0,
      totalSubtasks: subtasks.length,
    }
  }

  if (last.error || (last.recovery && last.recovery !== 'reconnecting')) {
    return {
      status: 'error',
      runningSubtasks: 0,
      pendingSubtasks: 0,
      totalSubtasks: subtasks.length,
    }
  }

  if (last.streaming) {
    return {
      status: 'running',
      runningSubtasks: 0,
      pendingSubtasks: 0,
      totalSubtasks: subtasks.length,
    }
  }

  const hasUnfinishedTool = (last.tools || []).some((t) => t.status === 'running')
  if (hasUnfinishedTool && !last.content.trim()) {
    return {
      status: 'pending',
      runningSubtasks: 0,
      pendingSubtasks: 0,
      totalSubtasks: subtasks.length,
    }
  }

  return {
    status: 'done',
    runningSubtasks: 0,
    pendingSubtasks: 0,
    totalSubtasks: subtasks.length,
  }
}

const SUBAGENT_TOOL_NAMES = new Set([
  'spawn_subtask',
  'invoke_subagent',
  'task',
  'agent',
  'spawn_agent',
  'run_subagent',
  'subagent',
])

const ASYNC_LAUNCH_SUBAGENT_NAMES = new Set(['invoke_subagent', 'spawn_agent'])

export function isSubagentToolName(rawName: string): boolean {
  const clean = rawName
    .trim()
    .replace(/^mcp__[^_]+__/, '')
    .replace(/^gw_/, '')
    .toLowerCase()
  return SUBAGENT_TOOL_NAMES.has(clean)
}

export function isAsyncLaunchSubagentToolName(rawName: string): boolean {
  const clean = rawName
    .trim()
    .replace(/^mcp__[^_]+__/, '')
    .toLowerCase()
  return ASYNC_LAUNCH_SUBAGENT_NAMES.has(clean)
}

function tryParseJson(raw?: string): Record<string, unknown> | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{')) return null
  try {
    const parsed = JSON.parse(trimmed) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

export function extractSubagentInputMeta(tool: ChatToolActivity): {
  role?: string
  typeName?: string
  title?: string
} {
  const obj = tryParseJson(tool.input)
  if (!obj) return {}
  const pick = (keys: string[]) => {
    for (const k of keys) {
      const v = obj[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
    return undefined
  }
  return {
    role: pick(['Role', 'role', 'name', 'Name']),
    typeName: pick(['TypeName', 'typeName', 'subagent_type', 'subagentType']),
    title: pick(['title', 'Title', 'description', 'Description']),
  }
}

export function findLinkedSubtask(
  tool: ChatToolActivity,
  subtasks: AgentSubtaskRecord[],
): AgentSubtaskRecord | undefined {
  if (subtasks.length === 0 || !isSubagentToolName(tool.name)) return undefined

  const outputObj = tryParseJson(tool.output)
  const outputId =
    (typeof outputObj?.taskId === 'string' && outputObj.taskId) ||
    (typeof outputObj?.id === 'string' && outputObj.id) ||
    (typeof outputObj?.conversationId === 'string' && outputObj.conversationId) ||
    (typeof outputObj?.conversation_id === 'string' && outputObj.conversation_id) ||
    undefined

  if (outputId) {
    const exact = subtasks.find((st) => st.id === outputId || st.externalId === outputId)
    if (exact) return exact
  }

  // Match native subagent records deterministically by stepId (e.g. native-<run>-step-269)
  if (tool.stepId) {
    const safeStep = tool.stepId.replace(/[^a-zA-Z0-9_-]/g, '_')
    const byStep = subtasks.find(
      (st) => st.source === 'native' && st.id.endsWith(`-${safeStep}`),
    )
    if (byStep) return byStep
  }

  // Fallback: regex search for subtask-... id in raw text output
  if (tool.output) {
    const m = tool.output.match(/subtask-[0-9]+-[a-z0-9]+/i)
    if (m) {
      const byRegex = subtasks.find((st) => st.id === m[0])
      if (byRegex) return byRegex
    }
  }

  // Fallback for native subagents: match by stepId or role/title
  const meta = extractSubagentInputMeta(tool)
  const wantedRole = meta.role || tool.detail
  if (wantedRole) {
    return subtasks.find(
      (st) =>
        st.role.toLowerCase() === wantedRole.toLowerCase() ||
        st.title.toLowerCase() === wantedRole.toLowerCase(),
    )
  }

  return undefined
}
