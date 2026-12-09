const NATIVE_SUBAGENT_TOOL_NAMES = new Set([
  'invoke_subagent',
  'task',
  'agent',
  'spawn_agent',
  'run_subagent',
  'subagent',
])

function stripToolPrefix(rawName: string): string {
  return rawName
    .trim()
    .replace(/^mcp__[^_]+__/, '')
    .toLowerCase()
}

export function isNativeSubagentTool(rawName: string): boolean {
  return NATIVE_SUBAGENT_TOOL_NAMES.has(stripToolPrefix(rawName))
}

function safeParseObject(raw?: string): Record<string, unknown> | null {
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

function pickString(obj: Record<string, unknown> | null, keys: string[]): string | undefined {
  if (!obj) return undefined
  for (const key of keys) {
    const val = obj[key]
    if (typeof val === 'string' && val.trim()) {
      return val.trim()
    }
  }
  return undefined
}

export interface NormalizedNativeSubagent {
  title: string
  role: string
  subagentType?: string
  prompt: string
  externalId?: string
  resultSummary?: string
}

export function normalizeNativeSubagentTool(params: {
  toolName: string
  detail?: string
  input?: string
  output?: string
}): NormalizedNativeSubagent {
  const inputObj = safeParseObject(params.input)
  const outputObj = safeParseObject(params.output)

  const subagentType = pickString(inputObj, [
    'TypeName',
    'typeName',
    'subagent_type',
    'subagentType',
    'agent_type',
    'type',
  ])

  const role =
    pickString(inputObj, ['Role', 'role', 'name', 'Name']) ||
    subagentType ||
    'Subagente'

  const rawPrompt =
    pickString(inputObj, ['Prompt', 'prompt', 'task', 'description', 'instruction', 'message']) ||
    ''

  const explicitTitle = pickString(inputObj, ['title', 'Title', 'description', 'Description'])
  const firstPromptLine = rawPrompt.split('\n')[0]?.trim() || ''
  const title =
    explicitTitle ||
    (role !== 'Subagente' ? role : undefined) ||
    (firstPromptLine ? firstPromptLine.slice(0, 72) : undefined) ||
    params.detail ||
    params.toolName

  const externalId =
    pickString(outputObj, ['conversationId', 'conversation_id', 'taskId', 'task_id', 'id']) ||
    undefined

  let resultSummary: string | undefined
  if (params.output && params.output.trim()) {
    const directText = pickString(outputObj, ['summary', 'result', 'response', 'message', 'output'])
    if (directText) {
      resultSummary = directText
    } else if (!outputObj) {
      resultSummary = params.output.trim().slice(0, 2000)
    }
  }

  return {
    title,
    role,
    subagentType,
    prompt: rawPrompt,
    externalId,
    resultSummary,
  }
}
