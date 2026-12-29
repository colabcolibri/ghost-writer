import { readFileSync } from 'node:fs'
import type { jsPDF } from 'jspdf'
import type { BookFontFamilyId } from '../../src/types/book.ts'

type Style = 'normal' | 'italic' | 'bold'
type Run = { text: string; style: Style; width: number }
type Word = { runs: Run[]; width: number }
export type TextLine = {
  words: Word[]
  width: number
  indent: number
  space: number
  size: number
  last: boolean
}
const fontFiles = { normal: 'Regular', italic: 'Italic', bold: 'Bold' } as const
const fonts = new Map<string, string>()

export function typesetter(pdf: jsPDF, family: BookFontFamilyId, measure: number) {
  const familyId = { newsreader: 1, 'eb-garamond': 2, lora: 3, merriweather: 4, inter: 5 }[family]
  const name = (file: string) => 'GWPrint' + familyId + '-' + file
  for (const [style, file] of Object.entries(fontFiles)) {
    const path = new URL('../fonts/' + family + '/' + file + '.ttf', import.meta.url)
    if (!fonts.has(path.href)) fonts.set(path.href, readFileSync(path).toString('base64'))
    pdf.addFileToVFS(file + '.ttf', fonts.get(path.href)!)
    pdf.addFont(file + '.ttf', name(file), style)
  }
  function font(size: number, style: Style = 'normal') {
    pdf.setFont(name(fontFiles[style]), style).setFontSize(size)
  }
  const checked = new Set<string>()
  function width(text: string, size: number, style: Style = 'normal') {
    font(size, style)
    const face = pdf.getFont().metadata as unknown as { characterToGlyph: (code: number) => number }
    for (const glyph of text) {
      const key = style + glyph
      if (checked.has(key)) continue
      if (glyph.length > 1 || !face.characterToGlyph(glyph.charCodeAt(0)))
        throw Error(
          'Caractere fora da fonte de impressão “' + glyph + '”. Substitua-o antes de gerar o PDF.',
        )
      checked.add(key)
    }
    return pdf.getTextWidth(text)
  }
  function wrap(raw: string, size: number, base: Style = 'normal', indent = 0) {
    const space = width(' ', size, base)
    const lines: TextLine[] = []
    const line = (): TextLine => ({
      words: [],
      width: 0,
      indent: lines.length ? 0 : indent,
      space,
      size,
      last: false,
    })
    let current = line()
    function flush() {
      if (!current.words.length) return
      lines.push(current)
      current = line()
    }
    let word: Word = { runs: [], width: 0 }
    function push() {
      if (!word.runs.length) return
      if (current.width + current.indent + space + word.width > measure) flush()
      if (current.words.length) current.width += space
      current.words.push(word)
      current.width += word.width
      word = { runs: [], width: 0 }
    }
    function span(text: string, style: Style) {
      for (const token of text.split(/(\s+)/u)) {
        if (!token) continue
        if (/^\s/u.test(token)) {
          push()
          continue
        }
        const w = width(token, size, style)
        if (word.width + w <= measure - current.indent) {
          word.runs.push({ text: token, width: w, style })
          word.width += w
          continue
        }
        // Split a single overlong token by glyph, without losing any of its characters.
        for (const glyph of token) {
          const charWidth = width(glyph, size, style)
          if (word.width + charWidth > measure - current.indent) {
            push()
            flush()
          }
          word.runs.push({ text: glyph, width: charWidth, style })
          word.width += charWidth
        }
      }
    }
    const text = raw.normalize('NFC')
    let start = 0
    for (const match of text.matchAll(/\*\*([^*]+)\*\*|\*([^*]+)\*/g)) {
      span(text.slice(start, match.index), base)
      span(match[1] ?? match[2], match[1] ? 'bold' : 'italic')
      start = match.index + match[0].length
    }
    span(text.slice(start), base)
    push()
    flush()
    if (lines.length) lines[lines.length - 1].last = true
    return lines
  }
  function draw(line: TextLine, x: number, y: number, align: string) {
    const rest = measure - line.width - line.indent
    const extra = rest / (line.words.length - 1)
    const justify =
      align === 'justify' && !line.last && line.words.length >= 3 && extra <= line.size * 0.25
    const spacing = line.space + (justify ? extra : 0)
    let cursor = x + line.indent + (align === 'center' ? rest / 2 : 0)
    for (const word of line.words) {
      for (const run of word.runs) {
        font(line.size, run.style)
        pdf.text(run.text, cursor, y)
        cursor += run.width
      }
      cursor += spacing
    }
  }
  return { wrap, draw, font, width }
}
