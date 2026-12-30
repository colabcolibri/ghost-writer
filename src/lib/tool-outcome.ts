import type { ChatToolActivity } from './conversation-events.ts'

// A provider's DONE event means the call ended. It need not include a result.
export function toolOutcome(tool: Pick<ChatToolActivity, 'status' | 'output'>) {
  const output = tool.output?.trim()
  if (!output) return 'unknown'
  if (
    /^(?:error: |erro: )?(?:acesso negado|access denied|forbidden)|"text"\s*:\s*"Acesso negado/i.test(
      output,
    )
  )
    return 'denied'
  if (/^(?:mcp error|error|erro|failed|falha)\b|["']isError["']\s*:\s*true|^\{\s*"error"\s*:/i.test(output))
    return 'error'
  return tool.status === 'done' ? 'confirmed' : 'unknown'
}
