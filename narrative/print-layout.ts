import { withNotes } from './footnotes.ts'
import { proseBlocks, proseImageName } from './prose.ts'
import type { TextAlign } from '../src/lib/editorial/markdown.ts'

// Blank source lines separate paragraphs. They are never additional printable lines.
export function printParagraphs(text: string) {
  return text
    .normalize('NFC')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[ \t]+/g, ' '))
    .filter(Boolean)
}

export type PrintedBlock = {
  text: string
  align?: TextAlign
  heading?: boolean
  quote?: boolean
  card?: boolean
  image?: string
  code?: boolean
  body?: boolean
}

// Tables are linearized for the narrow print column, with the header followed by each row.
export function printBlocks(text: string, arrival?: string, en = false) {
  const result: PrintedBlock[] = []
  function append(raw: string, card = false) {
    for (const block of proseBlocks(withNotes(raw))) {
      function lines(value: string, options: Omit<PrintedBlock, 'text'> = {}) {
        for (const text of printParagraphs(value)) result.push({ text, card, ...options })
      }
      switch (block.type) {
        case 'heading':
          lines(block.text, { heading: true, align: block.align })
          break
        case 'paragraph':
          lines(block.text, { body: true, align: block.align })
          break
        case 'blockquote':
          for (const line of block.lines) lines(line, { quote: true, align: block.align })
          break
        case 'list':
          block.items.forEach((item, i) =>
            lines((block.ordered ? (block.start ?? 1) + i + '. ' : '– ') + item),
          )
          break
        case 'table':
          lines(block.headers.join('  /  '), { heading: true })
          for (const row of block.rows) lines(row.join('  /  '))
          break
        case 'code':
          lines(block.text, { code: true })
          break
        case 'divider':
          lines('—', { align: 'center' })
          break
        case 'callout':
          for (const value of block.lines) lines(value, { card: true })
          break
        case 'image':
        case 'image-beside': {
          const name = proseImageName(block.image.rawSrc)
          if (!name) throw Error('Use uma imagem do livro em assets/.')
          result.push({ image: name, text: block.image.caption, align: 'center', card })
          if (block.type === 'image-beside')
            for (const value of block.paragraphs) lines(value, { body: true })
        }
      }
    }
  }
  if (arrival) {
    result.push({ text: en ? 'For reflection' : 'Para refletir', heading: true, card: true })
    append(arrival, true)
  }
  append(text)
  return result
}
