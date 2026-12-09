import type { EditorialBlock } from '@/lib/markdown-utils'

const CONTINUATION_LABEL_HEIGHT_PX = 24
const MIN_ROWS_BEFORE_BREAK = 2

export function getElementOuterHeight(el: HTMLElement): number {
  const style = window.getComputedStyle(el)
  const mt = parseFloat(style.marginTop) || 0
  const mb = parseFloat(style.marginBottom) || 0
  return el.getBoundingClientRect().height + mt + mb
}

/**
 * Shared DOM-measured paginator for EditorialBlocks.
 * Automatically splits oversized Markdown tables across multiple pages,
 * repeating headers on each continuation page with `continued` / `continuesNext` flags.
 */
export function paginateMeasuredBlocks(params: {
  blocks: EditorialBlock[]
  elements: HTMLElement[]
  maxBodyHeight: number
  paragraphGap: number
}): EditorialBlock[][] {
  const { blocks, elements, maxBodyHeight, paragraphGap } = params
  if (elements.length === 0 || maxBodyHeight <= 0) {
    return [blocks]
  }

  const pages: EditorialBlock[][] = []
  let currentPage: EditorialBlock[] = []
  let usedHeight = 0

  const flushPage = () => {
    if (currentPage.length > 0) {
      pages.push(currentPage)
      currentPage = []
      usedHeight = 0
    }
  }

  for (let i = 0; i < elements.length && i < blocks.length; i += 1) {
    const el = elements[i]
    const block = blocks[i]

    if (el.dataset.fullPage === '1') {
      flushPage()
      pages.push([block])
      continue
    }

    const elHeight = getElementOuterHeight(el)
    const gapBefore = currentPage.length > 0 ? paragraphGap : 0

    // Smart multi-page splitting for Markdown tables that don't fit on the current page
    if (block.type === 'table' && block.rows.length > 0 && usedHeight + gapBefore + elHeight > maxBodyHeight) {
      const theadEl = el.querySelector('thead') as HTMLElement | null
      const rowEls = Array.from(el.querySelectorAll('tbody > tr')) as HTMLElement[]

      if (rowEls.length === block.rows.length && rowEls.length > 0) {
        const style = window.getComputedStyle(el)
        const verticalMargin = (parseFloat(style.marginTop) || 0) + (parseFloat(style.marginBottom) || 0)
        const theadHeight = theadEl ? theadEl.getBoundingClientRect().height : 32
        const rowHeights = rowEls.map((tr) => Math.max(20, tr.getBoundingClientRect().height))

        // Check if at least header + MIN_ROWS_BEFORE_BREAK fit in the remaining space of current page
        const minRowsCount = Math.min(MIN_ROWS_BEFORE_BREAK, rowHeights.length)
        const minFirstChunkHeight =
          verticalMargin +
          theadHeight +
          CONTINUATION_LABEL_HEIGHT_PX +
          rowHeights.slice(0, minRowsCount).reduce((sum, h) => sum + h, 0)

        if (currentPage.length > 0 && usedHeight + gapBefore + minFirstChunkHeight > maxBodyHeight) {
          flushPage()
        }

        let rowCursor = 0
        let chunkIndex = 0

        while (rowCursor < block.rows.length) {
          const isContinued = chunkIndex > 0
          const available =
            maxBodyHeight -
            usedHeight -
            (currentPage.length > 0 ? paragraphGap : 0)
          const overhead =
            verticalMargin +
            theadHeight +
            (isContinued ? CONTINUATION_LABEL_HEIGHT_PX : 0)

          let chunkHeight = overhead
          let endCursor = rowCursor

          while (endCursor < block.rows.length) {
            const nextRowH = rowHeights[endCursor]
            const remainingAfter = endCursor + 1 < block.rows.length
            const footerReserve = remainingAfter ? CONTINUATION_LABEL_HEIGHT_PX : 0

            if (endCursor > rowCursor && chunkHeight + nextRowH + footerReserve > available) {
              break
            }
            chunkHeight += nextRowH
            endCursor += 1
          }

          // Guarantee progress even if a single row is taller than available height
          if (endCursor === rowCursor) {
            endCursor = rowCursor + 1
            chunkHeight += rowHeights[rowCursor]
          }

          const continuesNext = endCursor < block.rows.length
          if (continuesNext) {
            chunkHeight += CONTINUATION_LABEL_HEIGHT_PX
          }

          currentPage.push({
            ...block,
            rows: block.rows.slice(rowCursor, endCursor),
            continued: isContinued,
            continuesNext,
          })
          usedHeight += (currentPage.length > 1 ? paragraphGap : 0) + chunkHeight

          rowCursor = endCursor
          chunkIndex += 1

          if (continuesNext) {
            flushPage()
          }
        }

        continue
      }
    }

    if (currentPage.length > 0 && usedHeight + gapBefore + elHeight > maxBodyHeight) {
      flushPage()
      currentPage.push(block)
      usedHeight = elHeight
    } else {
      currentPage.push(block)
      usedHeight += gapBefore + elHeight
    }
  }

  flushPage()
  return pages.length > 0 ? pages : [blocks]
}
