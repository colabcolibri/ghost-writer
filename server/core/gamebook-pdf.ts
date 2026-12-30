import { resolveBookLayout } from '../../src/lib/editorial/layout.ts'
import { printTemplate, printBodyInsetMm } from '../../src/lib/editorial/page-model.ts'
import { jsPDF } from 'jspdf'
import { paperEdition, type EditionOptions } from '../../narrative/paper.ts'
import { mmToPdfPoints as mm } from '@ghost/docs'
import { gamebookRows } from './gamebook-rows.ts'
import { pdfPageFrame } from './pdf-page-frame.ts'
import type { Story } from '../../narrative/runtime.ts'
import type { BookLayoutConfig, PageTemplateId } from '../../src/types/book.ts'
import { maxPages, paginate, type Row } from './gamebook-pagination.ts'
import { typesetter, type TextLine } from './gamebook-typesetter.ts'

export function gamebookPdf(
  story: Story,
  title: string,
  author: string,
  options: EditionOptions,
  config?: Partial<BookLayoutConfig>,
  pageTemplate?: PageTemplateId,
  images: Record<string, string> = {},
) {
  const model = printTemplate(pageTemplate)
  const margin = mm(model.margin)
  const top = mm(printBodyInsetMm)
  const { sections, variants, unseen, untested } = paperEdition(story, options)
  const layout = resolveBookLayout(config)
  const en = story.lang === 'en'
  const pdf = new jsPDF({
    format: [mm(model.widthMm), mm(model.heightMm)],
    unit: 'pt',
    compress: true,
    putOnlyUsedFonts: true,
    precision: 3,
  })
  const width = pdf.internal.pageSize.getWidth(),
    height = pdf.internal.pageSize.getHeight()
  const measure = mm(model.textWidthMm)
  const metrics = typesetter(pdf, layout.fontFamily, measure)
  const { wrap, draw, font } = metrics
  const { rows, caption, choiceGap, linkSize } = gamebookRows(
    sections,
    layout,
    metrics,
    measure,
    en,
    options.separate,
    (name) => {
      if (!images[name]) throw Error('Imagem indisponível: ' + name)
      const { width: w, height: h } = pdf.getImageProperties(images[name])
      const scale = Math.min(measure / w, ((height - 2 * top) * 0.5) / h)
      return { width: w * scale, height: h * scale }
    },
  )
  const pages = paginate(rows, height - 2 * top)
  const spots = new Map<number, { page: number; y: number }>()
  pdf.setProperties({ title, author })
  pdf.setTextColor('#1c1917')
  pdf.setDrawColor('#b7ada1')
  pdf.setLineWidth(0.38)
  function centered(
    text: string,
    y: number,
    pt: number,
    style: 'bold' | 'italic' | 'normal' = 'normal',
  ) {
    font(pt, style)
    pdf.text(text, width / 2, y, { align: 'center' })
  }
  const cleanTitle = title.normalize('NFC').replace(/\s+/gu, ' ').trim()
  const cleanAuthor = author.normalize('NFC').replace(/\s+/gu, ' ').trim()
  const cover: (Row & { line: TextLine })[] = []
  function coverText(
    text: string,
    pt: number,
    gap: number,
    style: 'normal' | 'italic' | 'bold' = 'normal',
  ) {
    wrap(text, pt, style).forEach((line, i) =>
      cover.push({ line, height: pt * 1.35, gap: i ? 0 : gap }),
    )
  }
  coverText(en ? 'GAMEBOOK' : 'LIVRO-JOGO', 10, 0)
  coverText(cleanTitle, 26, 34, 'bold')
  coverText(cleanAuthor, 15, 12, 'italic')
  coverText(
    en
      ? 'Start at section 1. Follow each choice to the section and page shown. You may visit the same section again.'
      : 'Comece na seção 1. Ao escolher, procure o número da seção na página indicada. Você pode voltar a uma seção que já leu.',
    11.25,
    44,
  )
  const front = paginate(cover, height - 2 * top)
  if (front.length + pages.length > maxPages) throw Error('A edição ultrapassa 5.000 páginas.')
  for (const [i, page] of front.entries()) {
    if (i) pdf.addPage()
    const last = page.at(-1)!
    const start = (height - last.top - last.row.height) * 0.43
    for (const item of page)
      draw(item.row.line, margin, start + item.top + item.row.height * 0.77, 'center')
  }
  for (const [i, page] of pages.entries()) {
    for (const item of page)
      if (item.row.section)
        spots.set(item.row.section, { page: front.length + i + 1, y: top + item.top })
  }
  const drawFrame = pdfPageFrame(
    pdf,
    metrics,
    model,
    cleanTitle,
    layout.editorialRules.hideOpeningHeader,
  )
  for (const [pageIndex, page] of pages.entries()) {
    pdf.addPage()
    drawFrame(pageIndex)
    pdf.setTextColor('#1c1917')
    for (const { row, top: offset } of page) {
      const y = top + offset
      if (row.section) {
        centered(String(row.section), y + 18, 18, 'bold')
        continue
      }
      if (row.image) {
        const { name, width: w } = row.image
        pdf.addImage(images[name], margin + (measure - w) / 2, y, w, row.height, name)
        continue
      }
      if (row.card) {
        pdf.setFillColor('#f2efe9')
        pdf.rect(margin - 4, y, measure + 8, row.height, 'F')
        pdf.line(margin - 4, y, margin - 4, y + row.height)
      }
      if (row.divider && offset >= 6) pdf.line(margin, y - 5, margin + measure, y - 5)
      const baseline = y + row.height / 2 + (row.line?.size ?? linkSize) * 0.31
      if (row.line)
        draw(
          row.line,
          margin,
          baseline,
          row.center ? 'center' : row.choice ? 'left' : (row.align ?? layout.textAlign),
        )
      if (row.to) {
        const target = spots.get(row.to)!
        const x = margin + (row.line ? row.line.width + choiceGap : 0)
        font(linkSize, 'bold')
        pdf.text(caption(row.to, target.page), x, baseline)
        pdf.link(margin, y, measure, row.height, {
          pageNumber: target.page,
          top: Math.max(1, target.y - 8),
        })
      }
    }
  }
  const index = sections.map((s) => ({ ...s, page: spots.get(s.number)!.page }))
  return {
    pages: pdf.getNumberOfPages(),
    index,
    variants,
    unseen,
    untested,
    bytes: () => Buffer.from(pdf.output('arraybuffer')),
  }
}
