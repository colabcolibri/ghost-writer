export type Change = { kind: 'before' | 'after' | 'context' | 'gap'; text: string }

// Headers and line numbers belong to the transport. Keep only the manuscript.
export function changeLines(content: string, offset: number, continuation?: string): Change[] {
  const changes: Change[] = []
  let inHunk = offset > 0
  for (const line of ((continuation ?? '') + content).split('\n')) {
    if (line.startsWith('@@ ')) {
      if (changes.length) changes.push({ kind: 'gap', text: '…' })
      inHunk = true
      continue
    }
    if (!inHunk || !line || line.startsWith('\\')) continue
    const kind = line.startsWith('+') ? 'after' : line.startsWith('-') ? 'before' : 'context'
    const text = line.slice(1)
    const prev = changes.at(-1)
    if (prev?.kind === kind) prev.text += '\n' + text
    else changes.push({ kind, text })
  }
  return changes
}
