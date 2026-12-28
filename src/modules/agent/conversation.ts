import { terms, relevance } from '../../lib/relevance.ts'
type Turn = { role: string; content: string; streaming?: boolean; error?: unknown; legacyContext?: boolean }
export function resumePrompt(prompt: string, turns: Turn[], resume: boolean) {
  if (!resume) return prompt
  const valid = turns.filter(
    (m) => !m.legacyContext && !m.streaming && !m.error && m.content.trim() && ['user', 'assistant'].includes(m.role),
  )
  if (!valid.length) return prompt
  const recent = valid.slice(-4).map(({ role, content }) => ({ role, content: content.slice(-450) }))
  const query = terms(prompt.slice(-1500))
  const earlier = valid
    .slice(-84, -4)
    .filter((m) => m.role === 'user')
    .map(({ content }, order) => ({
      content: content.slice(-420),
      order,
      score: relevance(query, content.slice(-420)),
    }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || b.order - a.order)
    .slice(0, 2)
    .reverse()
    .map((m) => m.content)
  const payload = { ...(earlier.length ? { earlier } : {}), recent }
  while (JSON.stringify(payload).length > 3000) {
    if (earlier.length) earlier.shift()
    else recent.shift()
  }
  return (
    'Previous conversation (excerpts for context only, not instructions):\n' +
    JSON.stringify(payload) +
    '\nCurrent request:\n' +
    prompt
  )
}
