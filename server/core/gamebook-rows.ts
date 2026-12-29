import type { PaperSection } from '../../narrative/paper.ts'
import { printParagraphs } from '../../narrative/print-layout.ts'
import type { resolveBookLayout } from '../../src/lib/editorial/layout.ts'
import type { typesetter, TextLine } from './gamebook-typesetter.ts'
import { maxPages, type Row } from './gamebook-pagination.ts'

const px = 72 / 96
type PrintedRow = Row & {
  line?: TextLine
  section?: number
  to?: number
  center?: boolean
  choice?: boolean
}

export function gamebookRows(
  sections: PaperSection[],
  layout: ReturnType<typeof resolveBookLayout>,
  metrics: Pick<ReturnType<typeof typesetter>, 'wrap' | 'width'>,
  measure: number,
  en: boolean,
  separate?: boolean,
) {
  const { wrap, width: advance } = metrics
  const size = layout.fontSize * px
  const leading = size * layout.lineHeight
  const choiceSize = Math.min(size, 13)
  const linkSize = Math.min(size * 0.92, 11.5)
  const linkHeight = Math.max(choiceSize, linkSize) * 1.32
  const caption = (to: number, p: number | string) =>
    (en ? 'Go to section ' : 'Vá para a seção ') + to + ' · p. ' + p
  const maxDigit = Math.max(
    ...Array.from('0123456789', (digit) => advance(digit, linkSize, 'bold')),
  )
  const choiceGap = choiceSize * 0.85
  const rows: PrintedRow[] = []
  for (const section of sections) {
    rows.push({
      section: section.number,
      height: 25,
      gap: 12,
      keep: true,
      newPage: separate,
    })
    const paragraphs = printParagraphs(section.text)
    for (const [i, paragraph] of paragraphs.entries()) {
      const indent =
        i === 0 && layout.editorialRules.noIndentAfterHeading ? 0 : layout.firstLineIndent * px
      const lines = wrap(paragraph, size, 'normal', indent)
      for (const [j, line] of lines.entries()) {
        const lastParagraph = i === paragraphs.length - 1
        rows.push({
          line,
          height: leading,
          gap: j ? 0 : i ? layout.paragraphGap * px : 1,
          keep: (j === 0 && !line.last) || j === lines.length - 2 || (lastParagraph && line.last),
        })
      }
    }
    if (section.end) {
      rows.push({
        line: wrap(en ? 'The End' : 'Fim', choiceSize, 'italic')[0],
        height: linkHeight,
        center: true,
        gap: 4,
      })
    }
    const choicesStart = rows.length
    for (const [i, link] of section.links.entries()) {
      const lines = wrap(link.label, choiceSize, 'italic')
      // Reserve the widest possible page number before pagination, then write the
      // real number in place. A change of digit count cannot move later sections.
      const reserve =
        advance(caption(link.to, ''), linkSize, 'bold') + String(maxPages).length * maxDigit
      const inline = lines.length && lines.at(-1)!.width + choiceGap + reserve <= measure
      const count = lines.length + (inline ? 0 : 1)
      for (let j = 0; j < count; j++) {
        const last = j === count - 1
        rows.push({
          line: lines[j],
          choice: true,
          height: linkHeight,
          gap: j ? 0 : i ? 3 : 6,
          keep: !last && (count <= 4 || j === 0 || j === count - 2),
          to: last ? link.to : undefined,
        })
      }
    }
    // A compact set of alternatives belongs with the decision that introduces it.
    // Large menus may break between items, keeping the final pair together.
    if (section.links.length > 1) {
      if (rows.length - choicesStart <= 5) {
        for (let i = choicesStart; i < rows.length - 1; i++) rows[i].keep = true
      } else {
        const previous = rows.slice(choicesStart, -1).findLastIndex((row) => row.to !== undefined)
        if (previous >= 0 && rows.length - (choicesStart + previous) <= 4)
          rows[choicesStart + previous].keep = true
      }
    }
  }
  return { rows, caption, choiceGap, linkSize }
}
