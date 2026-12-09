import type { EditorialBlock } from '@/lib/markdown-utils'

const CONTINUATION_LABEL_HEIGHT_PX = 24
const MIN_TABLE_ROWS_BEFORE_BREAK = 2

export function getElementOuterHeight(el: HTMLElement): number {
  const style = window.getComputedStyle(el)
  const mt = parseFloat(style.marginTop) || 0
  const mb = parseFloat(style.marginBottom) || 0
  return el.getBoundingClientRect().height + mt + mb
}

function getVerticalMargin(el: HTMLElement): number {
  const style = window.getComputedStyle(el)
  return (parseFloat(style.marginTop) || 0) + (parseFloat(style.marginBottom) || 0)
}

/**
 * Splits a multi-item block (list items, blockquote lines, or single-break paragraph lines)
 * across pages using real DOM item heights so large single-break blocks never leave giant
 * whitespace gaps or overflow past the bottom of an A5 page.
 */
function splitSequentialItems<T>(params: {
  items: T[]
  itemHeights: number[]
  itemGap: number
  verticalMargin: number
  currentPageLength: number
  usedHeight: number
  maxBodyHeight: number
  paragraphGap: number
  buildBlock: (slice: T[], startIndex: number) => EditorialBlock
  onPushBlock: (block: EditorialBlock, height: number) => void
  onFlushPage: () => void
}): void {
  const {
    items,
    itemHeights,
    itemGap,
    verticalMargin,
    maxBodyHeight,
    paragraphGap,
    buildBlock,
    onPushBlock,
    onFlushPage,
  } = params

  let { currentPageLength, usedHeight } = params
  const gapBeforeFirst = currentPageLength > 0 ? paragraphGap : 0

  // If not even the first item fits on the current page, start cleanly on the next page
  if (
    currentPageLength > 0 &&
    usedHeight + gapBeforeFirst + verticalMargin + itemHeights[0] > maxBodyHeight
  ) {
    onFlushPage()
    currentPageLength = 0
    usedHeight = 0
  }

  let cursor = 0
  while (cursor < items.length) {
    const gapBefore = currentPageLength > 0 ? paragraphGap : 0
    const available = maxBodyHeight - usedHeight - gapBefore

    let chunkHeight = verticalMargin
    let end = cursor

    while (end < items.length) {
      const nextH = itemHeights[end] + (end > cursor ? itemGap : 0)
      if (end > cursor && chunkHeight + nextH > available) {
        break
      }
      chunkHeight += nextH
      end += 1
    }

    // Always advance at least 1 item even if a single item is taller than a full page
    if (end === cursor) {
      end = cursor + 1
      chunkHeight = verticalMargin + itemHeights[cursor]
    }

    onPushBlock(buildBlock(items.slice(cursor, end), cursor), chunkHeight)
    currentPageLength += 1
    usedHeight += gapBefore + chunkHeight
    cursor = end

    if (cursor < items.length) {
      onFlushPage()
      currentPageLength = 0
      usedHeight = 0
    }
  }
}

/**
 * Shared DOM-measured paginator for EditorialBlocks.
 * Automatically splits oversized Markdown tables (with repeated headers + continuation labels),
 * lists (preserving ordered numbering), blockquotes, and multi-line single-break paragraphs
 * across A5 pages without clipping or leaving awkward empty gaps.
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

  const pushBlock = (block: EditorialBlock, height: number) => {
    const gap = currentPage.length > 0 ? paragraphGap : 0
    currentPage.push(block)
    usedHeight += gap + height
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

    // 1. Smart multi-page splitting for Markdown tables
    if (
      block.type === 'table' &&
      block.rows.length > 0 &&
      usedHeight + gapBefore + elHeight > maxBodyHeight
    ) {
      const theadEl = el.querySelector('thead') as HTMLElement | null
      const rowEls = Array.from(el.querySelectorAll('tbody > tr')) as HTMLElement[]

      if (rowEls.length === block.rows.length && rowEls.length > 0) {
        const verticalMargin = getVerticalMargin(el)
        const theadHeight = theadEl ? theadEl.getBoundingClientRect().height : 32
        const rowHeights = rowEls.map((tr) => Math.max(20, tr.getBoundingClientRect().height))

        const minRowsCount = Math.min(MIN_TABLE_ROWS_BEFORE_BREAK, rowHeights.length)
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
            maxBodyHeight - usedHeight - (currentPage.length > 0 ? paragraphGap : 0)
          const overhead =
            verticalMargin + theadHeight + (isContinued ? CONTINUATION_LABEL_HEIGHT_PX : 0)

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

          if (endCursor === rowCursor) {
            endCursor = rowCursor + 1
            chunkHeight += rowHeights[rowCursor]
          }

          const continuesNext = endCursor < block.rows.length
          if (continuesNext) {
            chunkHeight += CONTINUATION_LABEL_HEIGHT_PX
          }

          pushBlock(
            {
              ...block,
              rows: block.rows.slice(rowCursor, endCursor),
              continued: isContinued,
              continuesNext,
            },
            chunkHeight,
          )

          rowCursor = endCursor
          chunkIndex += 1

          if (continuesNext) {
            flushPage()
          }
        }

        continue
      }
    }

    // 2. Smart multi-page splitting for bulleted & numbered lists (`<ul>` / `<ol>`)
    if (
      block.type === 'list' &&
      block.items.length > 1 &&
      usedHeight + gapBefore + elHeight > maxBodyHeight
    ) {
      const liEls = Array.from(el.querySelectorAll(':scope > li')) as HTMLElement[]
      if (liEls.length === block.items.length) {
        const itemHeights = liEls.map((li) => Math.max(18, li.getBoundingClientRect().height))
        splitSequentialItems({
          items: block.items,
          itemHeights,
          itemGap: 4,
          verticalMargin: getVerticalMargin(el),
          currentPageLength: currentPage.length,
          usedHeight,
          maxBodyHeight,
          paragraphGap,
          buildBlock: (slice, startIdx) => ({
            ...block,
            items: slice,
            start: block.ordered ? (block.start || 1) + startIdx : undefined,
          }),
          onPushBlock: pushBlock,
          onFlushPage: flushPage,
        })
        continue
      }
    }

    // 3. Smart multi-page splitting for multi-line blockquotes (`>`)
    if (
      block.type === 'blockquote' &&
      block.lines.length > 1 &&
      usedHeight + gapBefore + elHeight > maxBodyHeight
    ) {
      const pEls = Array.from(el.querySelectorAll(':scope > p')) as HTMLElement[]
      if (pEls.length === block.lines.length) {
        const itemHeights = pEls.map((p) => Math.max(18, p.getBoundingClientRect().height))
        splitSequentialItems({
          items: block.lines,
          itemHeights,
          itemGap: 6,
          verticalMargin: getVerticalMargin(el),
          currentPageLength: currentPage.length,
          usedHeight,
          maxBodyHeight,
          paragraphGap,
          buildBlock: (slice) => ({ ...block, lines: slice }),
          onPushBlock: pushBlock,
          onFlushPage: flushPage,
        })
        continue
      }
    }

    // 4. Smart multi-page splitting for single-break multi-line paragraphs (`\n`)
    if (
      block.type === 'paragraph' &&
      block.text.includes('\n') &&
      usedHeight + gapBefore + elHeight > maxBodyHeight
    ) {
      const lines = block.text.split('\n')
      if (lines.length > 1) {
        const totalChars = Math.max(
          1,
          lines.reduce((sum, l) => sum + Math.max(12, l.length), 0),
        )
        const contentHeight = Math.max(18, el.getBoundingClientRect().height)
        const itemHeights = lines.map((l) =>
          Math.max(18, (Math.max(12, l.length) / totalChars) * contentHeight),
        )
        splitSequentialItems({
          items: lines,
          itemHeights,
          itemGap: 0,
          verticalMargin: getVerticalMargin(el),
          currentPageLength: currentPage.length,
          usedHeight,
          maxBodyHeight,
          paragraphGap,
          buildBlock: (slice) => ({ ...block, text: slice.join('\n') }),
          onPushBlock: pushBlock,
          onFlushPage: flushPage,
        })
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
