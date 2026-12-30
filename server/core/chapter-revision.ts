import { createHash } from 'node:crypto'

export function chapterRevision(content: string) {
  return createHash('sha256').update(content).digest('hex')
}

// Offsets use JS string indices. Keep surrogate pairs on the same page.
export function chapterExcerpt(content: string, start = 0, limit = 6000) {
  const splitsPair = (index: number) => index > 0 && index < content.length &&
    /[\uD800-\uDBFF]/.test(content[index - 1]) && /[\uDC00-\uDFFF]/.test(content[index])
  if (start > content.length || splitsPair(start)) throw Error('Posição inválida. Use nextOffset da leitura anterior.')
  let end = Math.min(start + limit, content.length)
  if (splitsPair(end)) end += limit === 1 ? 1 : -1
  return { content: content.slice(start, end), offset: start, totalChars: content.length,
    nextOffset: end < content.length ? end : null }
}
