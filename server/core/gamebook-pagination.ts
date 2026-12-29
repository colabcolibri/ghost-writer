import { createPageFlow } from '@ghost/docs'

export type Row = { height: number; gap: number; newPage?: boolean; keep?: boolean }
export const maxPages = 5000

export function paginate<T extends Row>(rows: T[], capacity: number) {
  // jsPDF rounds coordinates to a thousandth of a point.
  const flow = createPageFlow<{ row: T; top: number }>(() => capacity + 0.001)
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (row.newPage) flow.flush()
    if (!(row.height > 0 && row.height <= flow.limit))
      throw Error('Linha maior que a área de impressão.')

    // Reserve each decision group once. An oversized group starts on a fresh page
    // and is then allowed to split, even if every line asks to stay with the next.
    if (row.keep && !rows[i - 1]?.keep) {
      let height = row.height
      for (let j = i + 1; j < rows.length && rows[j - 1].keep && !rows[j].newPage; j++)
        height += rows[j].gap + rows[j].height
      flow.reserve(height, row.gap)
    }
    const item = { row, top: 0 }
    item.top = flow.place(item, row.height, row.gap)
    if (flow.pages.length >= maxPages) throw Error('A edição ultrapassa 5.000 páginas.')
  }
  flow.flush()
  return flow.pages
}
