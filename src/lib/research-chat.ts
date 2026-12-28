import { toolOutcome } from './tool-outcome.ts'
import type { ChatMessage } from './agent-chat-store.ts'

export function researchIntent(request: string) {
  if (
    /(?:não|nao|nunca|sem|do not|don't|never)\s+(?:quero\s+)?(?:salv|guard|registr|arquiv|persist|save|store|record)/i.test(
      request,
    )
  )
    return 'private'
  return /^(?:por favor[,]?\s*)?(?:pesquis[ae]|investigue|research|look up|find sources|busque fontes)\b/i.test(
    request.trim(),
  )
    ? 'request'
    : 'other'
}

export function researchEvent(message: ChatMessage) {
  let read = false,
    web = false
  for (const tool of message.tools ?? []) {
    const outcome = toolOutcome(tool)
    if (outcome === 'denied' || outcome === 'error') continue
    const label = [tool.name, tool.detail, tool.input?.slice(0, 200)].join(' ')
    if (/gw_record_research/.test(label)) return 'record'
    if (/gw_research\b/.test(label)) read = true
    if (
      /web[ _-]?search|search[ _-]?web|google[ _-]?search|web[ _-]?fetch|browse[ _-]?web/i.test(
        tool.name,
      )
    )
      web = true
  }
  return web ? 'web' : read ? 'read' : undefined
}

export function chatResearchInput(message: ChatMessage, question: string) {
  const content = message.content.trim()
  const summary = content.slice(0, 6000)
  const sources = [
    ...new Set(
      summary.match(/https?:\/\/[^\s<>"\])]+/gi)?.map((url) => url.replace(/[.,;:]+$/, '')) ?? [],
    ),
  ]
    .filter((url) => url.length <= 2048 && URL.canParse(url))
    .slice(0, 20)
    .map((url) => ({ url, title: url.slice(0, 500) }))
  return {
    question: (question.trim() || content).slice(0, 500),
    summary,
    sources,
    gaps:
      content.length > 6000
        ? ['Trecho parcial · consulte a conversa original para ler a resposta completa.']
        : [],
    chapterIds: message.researchChapter ? [message.researchChapter] : [],
  }
}
