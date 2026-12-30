import {
  groupEditorialBlocks,
  inlinePattern,
  isSafeExternalHref,
  splitMarkdownParagraphs,
  type EditorialBlock,
} from '../src/lib/editorial/markdown.ts'

export function proseBlocks(text: string): (EditorialBlock | { type: 'code'; text: string })[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/(?:^|\n)(```[^\n]*\n[\s\S]*?\n```)[ \t]*(?=\n|$)/g)
    .flatMap<EditorialBlock | { type: 'code'; text: string }>((part, i) =>
      i % 2
        ? [{ type: 'code', text: part.slice(part.indexOf('\n') + 1, -4) }]
        : groupEditorialBlocks(splitMarkdownParagraphs(part)),
    )
}

// Only assets from the book may become image requests, even in a pasted manuscript.
export function proseImageName(src: string) {
  const name = src.replace(/^\.?\/?assets\//, '')
  return /^[^/\\:\x00-\x1f]+\.(?:png|webp|jpe?g)$/i.test(name) ? name : undefined
}

type Span = { text: string; bold?: boolean; italic?: boolean; code?: boolean; href?: string }
export function proseSpans(raw: string, style: Omit<Span, 'text'> = {}, depth = 0): Span[] {
  if (depth > 4) return [{ ...style, text: raw }]
  const text = raw.replace(/\\-/g, '-').replace(/<br\s*\/?>/gi, '\n')
  const result: Span[] = []
  let pos = 0
  for (const m of text.matchAll(inlinePattern())) {
    if (m.index > pos) result.push({ ...style, text: text.slice(pos, m.index) })
    if (m[1]) result.push({ ...style, text: m[1].slice(1, -1), code: true })
    else if (m[2])
      result.push(
        ...proseSpans(
          m[3],
          { ...style, href: isSafeExternalHref(m[4]) ? m[4] : undefined },
          depth + 1,
        ),
      )
    else if (m[8]) result.push({ ...style, text: '[' + m[8] + ']' })
    else {
      const n = m[5] ? 3 : m[6] ? 2 : 1
      result.push(
        ...proseSpans(
          m[0].slice(n, -n),
          { ...style, bold: style.bold || n !== 1, italic: style.italic || n !== 2 },
          depth + 1,
        ),
      )
    }
    pos = m.index + m[0].length
  }
  if (pos < text.length) result.push({ ...style, text: text.slice(pos) })
  return result
}
