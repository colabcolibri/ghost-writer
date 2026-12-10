import type { EditorialBlock } from '@/lib/markdown-utils'
import { splitParagraphElementForPage } from '@/lib/editorial-paragraph-split'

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

function estimateMinBlockStartHeight(
  block: EditorialBlock,
  el: HTMLElement,
  maxBodyHeight: number,
  allowParagraphSplit = false,
): number {
  const fullHeight = getElementOuterHeight(el)
  const verticalMargin = getVerticalMargin(el)

  if (block.type === 'table' && block.rows.length > 0) {
    const theadEl = el.querySelector('thead') as HTMLElement | null
    const rowEls = Array.from(el.querySelectorAll('tbody > tr')) as HTMLElement[]
    if (rowEls.length > 0) {
      const theadHeight = theadEl ? theadEl.getBoundingClientRect().height : 32
      const firstRowHeight = Math.max(20, rowEls[0].getBoundingClientRect().height)
      const minRows = firstRowHeight >= 80 ? 1 : Math.min(MIN_TABLE_ROWS_BEFORE_BREAK, rowEls.length)
      const rowsHeight = rowEls
        .slice(0, minRows)
        .reduce((sum, tr) => sum + Math.max(20, tr.getBoundingClientRect().height), 0)
      const footerReserve = rowEls.length > minRows ? CONTINUATION_LABEL_HEIGHT_PX : 0
      return Math.min(fullHeight, verticalMargin + theadHeight + rowsHeight + footerReserve)
    }
  }

  if (block.type === 'list' && block.items.length > 1) {
    const firstLi = el.querySelector(':scope > li') as HTMLElement | null
    if (firstLi) {
      return Math.min(fullHeight, verticalMargin + Math.max(18, firstLi.getBoundingClientRect().height))
    }
  }

  if (block.type === 'blockquote' && block.lines.length > 1) {
    const firstP = el.querySelector(':scope > p') as HTMLElement | null
    if (firstP) {
      return Math.min(fullHeight, verticalMargin + Math.max(18, firstP.getBoundingClientRect().height))
    }
  }

  if (block.type === 'paragraph') {
    if (allowParagraphSplit && !block.text.includes('\n')) {
      const lineH = parseFloat(window.getComputedStyle(el).lineHeight) || 22
      return Math.min(fullHeight, verticalMargin + Math.ceil(lineH * 2.1))
    }
    if (block.text.includes('\n')) {
      return Math.min(fullHeight, Math.max(36, verticalMargin + 36))
    }
  }

  return Math.min(fullHeight, Math.max(40, Math.floor(maxBodyHeight * 0.55)))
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
  avoidOrphanHeadings?: boolean
  avoidOrphanDividers?: boolean
  allowParagraphSplit?: boolean
}): EditorialBlock[][] {
  const {
    blocks,
    elements,
    maxBodyHeight,
    paragraphGap,
    avoidOrphanHeadings = true,
    avoidOrphanDividers = true,
    allowParagraphSplit = false,
  } = params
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

    // 0a. Keep headings (including stacked headings) together with the start of the following block
    if (avoidOrphanHeadings && block.type === 'heading' && currentPage.length > 0) {
      let groupHeight = elHeight
      let lookAhead = i + 1
      while (
        lookAhead < blocks.length &&
        lookAhead < elements.length &&
        blocks[lookAhead].type === 'heading'
      ) {
        groupHeight += paragraphGap + getElementOuterHeight(elements[lookAhead])
        lookAhead += 1
      }
      if (lookAhead < blocks.length && lookAhead < elements.length) {
        const nextBlock = blocks[lookAhead]
        const nextEl = elements[lookAhead]
        if (nextEl.dataset.fullPage === '1') {
          flushPage()
        } else {
          const minFollowHeight = estimateMinBlockStartHeight(nextBlock, nextEl, maxBodyHeight, allowParagraphSplit)
          if (usedHeight + gapBefore + groupHeight + paragraphGap + minFollowHeight > maxBodyHeight) {
            flushPage()
          }
        }
      }
    }

    // 0b. Keep scene dividers (* * *) from sitting stranded alone at the bottom of a page
    if (
      avoidOrphanDividers &&
      block.type === 'divider' &&
      currentPage.length > 0 &&
      i + 1 < blocks.length &&
      i + 1 < elements.length
    ) {
      const nextBlock = blocks[i + 1]
      const nextEl = elements[i + 1]
      const minFollowHeight = estimateMinBlockStartHeight(nextBlock, nextEl, maxBodyHeight, allowParagraphSplit)
      if (usedHeight + gapBefore + elHeight + paragraphGap + minFollowHeight > maxBodyHeight) {
        flushPage()
      }
    }

    const effectiveGapBefore = currentPage.length > 0 ? paragraphGap : 0

    // 1. Smart multi-page splitting for Markdown tables
    if (
      block.type === 'table' &&
      block.rows.length > 0 &&
      usedHeight + effectiveGapBefore + elHeight > maxBodyHeight
    ) {
      const theadEl = el.querySelector('thead') as HTMLElement | null
      const rowEls = Array.from(el.querySelectorAll('tbody > tr')) as HTMLElement[]

      if (rowEls.length === block.rows.length && rowEls.length > 0) {
        const verticalMargin = getVerticalMargin(el)
        const theadHeight = theadEl ? theadEl.getBoundingClientRect().height : 32
        const rowHeights = rowEls.map((tr) => Math.max(20, tr.getBoundingClientRect().height))

        const firstRowHeight = rowHeights[0] || 0
        // Tall multi-line rows (e.g. comparison tables on A5) should start on the current page
        // even if only 1 row fits; only require 2 rows when rows are compact single-line rows.
        const minRowsCount =
          firstRowHeight >= 80 ? 1 : Math.min(MIN_TABLE_ROWS_BEFORE_BREAK, rowHeights.length)
        const hasMoreAfterMin = rowHeights.length > minRowsCount
        const minFirstChunkHeight =
          verticalMargin +
          theadHeight +
          (hasMoreAfterMin ? CONTINUATION_LABEL_HEIGHT_PX : 0) +
          rowHeights.slice(0, minRowsCount).reduce((sum, h) => sum + h, 0)

        if (currentPage.length > 0 && usedHeight + effectiveGapBefore + minFirstChunkHeight > maxBodyHeight) {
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

    // 5. Continuous prose flow across page breaks (opt-in via allowParagraphSplit)
    if (
      allowParagraphSplit &&
      block.type === 'paragraph' &&
      !block.text.includes('\n') &&
      currentPage.length > 0 &&
      usedHeight + effectiveGapBefore + elHeight > maxBodyHeight
    ) {
      const availableHeight = maxBodyHeight - usedHeight - effectiveGapBefore
      const splitResult = splitParagraphElementForPage({
        el,
        markdownText: block.text,
        availableHeight,
      })
      if (splitResult) {
        pushBlock({ ...block, text: splitResult.beforeText, continuesNext: true }, splitResult.usedHeight)
        flushPage()
        const remainingHeight = Math.max(24, elHeight - splitResult.usedHeight)
        currentPage.push({ ...block, text: splitResult.afterText, continued: true })
        usedHeight = remainingHeight
        continue
      }
    }

    if (currentPage.length > 0 && usedHeight + effectiveGapBefore + elHeight > maxBodyHeight) {
      flushPage()
      currentPage.push(block)
      usedHeight = elHeight
    } else {
      currentPage.push(block)
      usedHeight += effectiveGapBefore + elHeight
    }
  }

  flushPage()
  return pages.length > 0 ? pages : [blocks]
}
