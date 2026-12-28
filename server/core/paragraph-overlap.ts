import { chapterRevision } from './chapter-revision.ts'

// The cache retains fingerprints, never raw paragraphs. A repeated passage is a clue, not a verdict.
export function paragraphKeys(text: string) {
  const keys = new Set<string>()
  for (const match of text.matchAll(/[^\r\n]+(?:\r?\n(?![ \t]*\r?\n)[^\r\n]+)*/g)) {
    const paragraph = match[0].trim()
    if (paragraph.length < 100 || paragraph.length > 20000 || /^(#|\x60\x60\x60|\||!\[)/.test(paragraph))
      continue
    keys.add(chapterRevision(paragraph.normalize('NFC').replace(/\s+/gu, ' ').toLowerCase()))
    if (keys.size === 512) break
  }
  return Array.from(keys)
}

export function overlapIndex() {
  const earlier = new Map<string, string>()
  return (id: string, chapters: { keys?: string[] }[]) => {
    const current = new Set<string>()
    const matches = new Map<string, number>()
    for (const ch of chapters)
      for (const key of ch.keys ?? []) {
        if (current.has(key)) continue
        current.add(key)
        const first = earlier.get(key)
        if (first) matches.set(first, (matches.get(first) ?? 0) + 1)
      }
    for (const key of current) if (!earlier.has(key) && earlier.size < 50000) earlier.set(key, id)
    return Array.from(matches, ([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
  }
}
