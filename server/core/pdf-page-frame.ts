import { mmToPdfPoints as mm } from '@ghost/docs'
import type { jsPDF } from 'jspdf'
import { pageChrome, type printTemplate } from '../../src/lib/editorial/page-model.ts'
import type { typesetter } from './gamebook-typesetter.ts'

export function pdfPageFrame(
  pdf: jsPDF,
  { wrap, font, draw }: ReturnType<typeof typesetter>,
  model: ReturnType<typeof printTemplate>,
  title: string,
  hideOpeningHeader: boolean,
) {
  const width = pdf.internal.pageSize.getWidth()
  const height = pdf.internal.pageSize.getHeight()
  const margin = mm(model.margin)
  const anchors = { left: margin, center: width / 2, right: width - margin }
  // Gamebook pages can contain multiple sections, so both faces carry the work's title.
  const running = wrap(title.toUpperCase(), 9)[0]
  const italic = wrap(title, 9, 'italic')[0]
  return (pageIndex: number) => {
    const chrome = pageChrome(model.template, {
      pageIndex,
      pageNumber: pdf.getNumberOfPages(),
      bookTitle: title,
      chapterTitle: title,
      hideOpeningHeader,
    })
    pdf.setTextColor('#635c55')
    if (!chrome.hidden) {
      const label = chrome.italic ? italic : running
      const x = chrome.headerAlign === 'right' && label ? anchors.right - label.width : margin
      if (label) draw(label, x, mm(8.4), chrome.headerAlign)
      if (chrome.headerRule === 'short')
        pdf.line(width / 2 - 14, mm(10.6), width / 2 + 14, mm(10.6))
      if (chrome.headerRule === 'full') pdf.line(margin, mm(10.6), anchors.right, mm(10.6))
    }
    if (chrome.footerRule) pdf.line(margin, height - mm(10.6), anchors.right, height - mm(10.6))
    font(9.5, chrome.bold ? 'bold' : 'normal')
    pdf.text(chrome.folio, anchors[chrome.footerAlign], height - mm(6.1), {
      align: chrome.footerAlign,
    })
  }
}
