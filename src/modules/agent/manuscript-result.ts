import { toolOutcome } from '../../lib/tool-outcome.ts'
import type { ChatToolActivity } from '../../lib/agent-chat-store.ts'

// Writer previews may be truncated. Only rely on the leading server receipt,
// never on a matching word in generated prose or a tool's completion status.
export function manuscriptResult(tools: ChatToolActivity[], en: boolean, active = false) {
  const events = new Set<string>()
  let pendingValidation = false
  for (const tool of tools) {
    const name = tool.name === 'gw_action' ? tool.detail : tool.name
    if (name !== 'gw_narrative_save' && name !== 'gw_narrative_propose') continue
    const receipt = tool.output?.match(
      /^\s*\{\s*"manuscriptStatus"\s*:\s*"(saved|proposed|validated)"/,
    )?.[1]
    const outcome = toolOutcome(tool)
    if (outcome === 'error' || outcome === 'denied') continue
    if (tool.status === 'done' && receipt) {
      events.add(receipt)
      pendingValidation = receipt === 'validated'
    } else if (
      tool.status === 'done' &&
      name === 'gw_narrative_propose' &&
      /"dryRun"\s*:\s*true/.test(tool.input ?? '') &&
      /^\s*\{\s*"revision"\s*:/.test(tool.output ?? '')
    ) {
      events.add('validated')
      pendingValidation = true
    } else if (tool.status === 'unconfirmed' || tool.status === 'done') events.add('unknown')
  }
  if (!events.size) return ''
  const labels = []
  if (events.has('saved')) labels.push(en ? 'Manuscript saved' : 'Manuscrito salvo')
  if (events.has('proposed'))
    labels.push(en ? 'Proposal sent for review' : 'Proposta enviada para revisão')
  if (pendingValidation) {
    labels.push(
      active
        ? en
          ? 'Edit checked. Waiting for submission or save.'
          : 'Edição validada. Aguardando envio para revisão ou gravação.'
        : en
          ? 'Simulation only. This edit has no confirmed proposal or save.'
          : 'Simulação concluída. Esta edição ficou sem confirmação de proposta ou gravação.',
    )
  }
  if (events.has('unknown'))
    labels.push(en ? 'Check the unconfirmed operation' : 'Confira a operação sem confirmação')
  return labels.join(' · ')
}

export function activityLabel(tools: ChatToolActivity[], en: boolean) {
  const last = tools.at(-1)
  if (!last) return
  const outcome = toolOutcome(last)
  if (outcome === 'error' || outcome === 'denied')
    return en
      ? 'Tool failed. Waiting for the coauthor…'
      : 'A ferramenta falhou. Aguardando o coautor…'
  if (last.status === 'running') return en ? 'Running a tool…' : 'Executando ferramenta…'
  return en ? 'Waiting for the coauthor’s next step…' : 'Aguardando o próximo passo do coautor…'
}
