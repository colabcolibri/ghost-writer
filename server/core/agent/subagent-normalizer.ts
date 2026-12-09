const NATIVE_SUBAGENT_TOOL_NAMES = new Set([
  'invoke_subagent',
  'task',
  'agent',
  'spawn_agent',
  'run_subagent',
  'subagent',
])

const ASYNC_LAUNCH_SUBAGENT_TOOLS = new Set(['invoke_subagent', 'spawn_agent'])

function stripToolPrefix(rawName: string): string {
  return rawName
    .trim()
    .replace(/^mcp__[^_]+__/, '')
    .toLowerCase()
}

export function isNativeSubagentTool(rawName: string): boolean {
  return NATIVE_SUBAGENT_TOOL_NAMES.has(stripToolPrefix(rawName))
}

export function isAsyncLaunchSubagentTool(rawName: string): boolean {
  return ASYNC_LAUNCH_SUBAGENT_TOOLS.has(stripToolPrefix(rawName))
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

function unwrapNestedArgs(obj: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!obj) return null
  for (const key of ['args', 'arguments', 'input', 'params', 'parameters']) {
    const nested = obj[key]
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, unknown>
    }
    if (typeof nested === 'string') {
      const parsed = safeParseObject(nested)
      if (parsed) return parsed
    }
  }
  return obj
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
  isAsyncLaunch: boolean
}

/**
 * Determines whether a native subagent tool event represents actual completion (`done`)
 * or only an asynchronous background launch (`running`).
 */
export function resolveNativeSubagentPhase(params: {
  toolName: string
  toolStatus?: 'running' | 'done'
  output?: string
}): 'running' | 'done' {
  if (params.toolStatus !== 'done') return 'running'
  if (isAsyncLaunchSubagentTool(params.toolName)) {
    // Async launchers (e.g. agy's invoke_subagent) finish in ~0.5s when spawning the background
    // worker, NOT when the worker finishes generating images / results.
    const outputObj = safeParseObject(params.output)
    const hasFinalResult = Boolean(
      pickString(outputObj, ['summary', 'result', 'response', 'savedFiles', 'finalOutput']),
    )
    if (!hasFinalResult) return 'running'
  }

  const rawOut = (params.output || '').toLowerCase()
  if (
    rawOut &&
    /\b(launched|spawned|running in background|started in background)\b/.test(rawOut) &&
    !/\b(completed|finished|done|saved)\b/.test(rawOut)
  ) {
    return 'running'
  }

  return 'done'
}

export function normalizeNativeSubagentTool(params: {
  toolName: string
  detail?: string
  input?: string
  output?: string
}): NormalizedNativeSubagent {
  const inputObj = unwrapNestedArgs(safeParseObject(params.input))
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
    isAsyncLaunch: isAsyncLaunchSubagentTool(params.toolName),
  }
}
