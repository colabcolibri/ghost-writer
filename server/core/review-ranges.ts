import type { ReviewRow } from '../../src/types/review.ts'

// A planning aid for long audits. One pass over adjacent units, with no automatic model calls.
export function reviewRanges(rows: Pick<ReviewRow, 'id' | 'words'>[]) {
  const ranges = []
  let words = rows.reduce((sum, row) => sum + row.words, 0)
  if (!words) return []
  let slots = Math.min(3, rows.length, Math.ceil(words / 12000))
  let start = 0
  let subtotal = 0
  for (const [index, row] of rows.entries()) {
    if (slots > 1 && subtotal > 0 && row.words > 0 && subtotal + row.words / 2 >= words / slots) {
      ranges.push({
        first: rows[start].id,
        last: rows[index - 1].id,
        offset: start,
        count: index - start,
        words: subtotal,
      })
      words -= subtotal
      start = index
      subtotal = 0
      slots--
    }
    subtotal += row.words
  }
  ranges.push({
    first: rows[start].id,
    last: rows.at(-1)!.id,
    offset: start,
    count: rows.length - start,
    words: subtotal,
  })
  return ranges
}
