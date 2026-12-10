export interface ParagraphSplitResult {
  beforeText: string
  afterText: string
  /** Remaining height consumed on the current page by `beforeText` */
  usedHeight: number
}

interface TextSegment {
  node: Text
  globalStart: number
  length: number
}

function collectTextSegments(el: HTMLElement): { segments: TextSegment[]; totalLen: number; fullText: string } {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const segments: TextSegment[] = []
  let totalLen = 0
  let fullText = ''

  let current = walker.nextNode()
  while (current) {
    const node = current as Text
    const len = node.data.length
    if (len > 0) {
      segments.push({ node, globalStart: totalLen, length: len })
      totalLen += len
      fullText += node.data
    }
    current = walker.nextNode()
  }

  return { segments, totalLen, fullText }
}

function resolveDomPoint(segments: TextSegment[], globalOffset: number): { node: Text; offset: number } | null {
  if (segments.length === 0) return null
  const clamped = Math.max(0, globalOffset)
  for (const seg of segments) {
    if (clamped <= seg.globalStart + seg.length) {
      return { node: seg.node, offset: clamped - seg.globalStart }
    }
  }
  const last = segments[segments.length - 1]
  return { node: last.node, offset: last.length }
}

function measureRange(
  segments: TextSegment[],
  startOffset: number,
  endOffset: number,
  elTop: number,
): { lineCount: number; bottomRelative: number } {
  const start = resolveDomPoint(segments, startOffset)
  const end = resolveDomPoint(segments, endOffset)
  if (!start || !end) return { lineCount: 0, bottomRelative: 0 }

  const range = document.createRange()
  range.setStart(start.node, start.offset)
  range.setEnd(end.node, end.offset)
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5)
  if (rects.length === 0) return { lineCount: 0, bottomRelative: 0 }

  const lineTops: number[] = []
  let maxBottom = 0
  for (const r of rects) {
    const relTop = Math.round((r.top - elTop) / 2) * 2
    if (!lineTops.some((t) => Math.abs(t - relTop) <= 3)) {
      lineTops.push(relTop)
    }
    maxBottom = Math.max(maxBottom, r.bottom - elTop)
  }

  return { lineCount: lineTops.length, bottomRelative: maxBottom }
}

function snapToWordBoundary(text: string, offset: number): number {
  let idx = Math.min(offset, text.length)
  while (idx > 0 && !/\s/.test(text[idx - 1]) && idx < text.length && !/\s/.test(text[idx])) {
    idx -= 1
  }
  while (idx > 0 && /\s/.test(text[idx - 1])) {
    idx -= 1
  }
  return idx
}

/**
 * Splits `markdownText` at a rendered plain-text character offset, preserving
 * inline emphasis markers (`***`, `**`, `*`, `` ` ``) across the page boundary.
 */
export function splitMarkdownAtRenderedOffset(
  markdownText: string,
  targetRenderedOffset: number,
): { before: string; after: string } {
  let rendered = 0
  let i = 0
  const openMarkers: string[] = []

  const toggleMarker = (marker: string) => {
    const idx = openMarkers.lastIndexOf(marker)
    if (idx >= 0) {
      openMarkers.splice(idx, 1)
    } else {
      openMarkers.push(marker)
    }
  }

  while (i < markdownText.length && rendered < targetRenderedOffset) {
    // Markdown link [label](url) -> counts only label characters
    if (markdownText[i] === '[') {
      const closeBracket = markdownText.indexOf(']', i + 1)
      if (closeBracket > i && markdownText[closeBracket + 1] === '(') {
        const closeParen = markdownText.indexOf(')', closeBracket + 2)
        if (closeParen > closeBracket) {
          const labelLen = closeBracket - (i + 1)
          if (rendered + labelLen <= targetRenderedOffset) {
            rendered += labelLen
            i = closeParen + 1
            continue
          }
          // Split right before the link so we never tear a link apart
          break
        }
      }
    }

    if (markdownText.startsWith('***', i) || markdownText.startsWith('___', i)) {
      toggleMarker(markdownText.slice(i, i + 3))
      i += 3
      continue
    }
    if (markdownText.startsWith('**', i) || markdownText.startsWith('__', i)) {
      toggleMarker(markdownText.slice(i, i + 2))
      i += 2
      continue
    }
    if (markdownText[i] === '*' || markdownText[i] === '_' || markdownText[i] === '`') {
      toggleMarker(markdownText[i])
      i += 1
      continue
    }

    rendered += 1
    i += 1
  }

  let before = markdownText.slice(0, i).trimEnd()
  let after = markdownText.slice(i).trimStart()

  if (openMarkers.length > 0 && before && after) {
    const closing = [...openMarkers].reverse().join('')
    const opening = openMarkers.join('')
    before = `${before}${closing}`
    after = `${opening}${after}`
  }

  return { before, after }
}

/**
 * Measures a rendered `<p>` element in the DOM and splits its Markdown text across
 * the current page boundary while enforcing orphan and widow line minimums.
 */
export function splitParagraphElementForPage(params: {
  el: HTMLElement
  markdownText: string
  availableHeight: number
  minOrphanLines?: number
  minWidowLines?: number
}): ParagraphSplitResult | null {
  const {
    el,
    markdownText,
    availableHeight,
    minOrphanLines = 2,
    minWidowLines = 2,
  } = params

  if (availableHeight <= 24 || !markdownText.trim()) return null

  const { segments, totalLen, fullText } = collectTextSegments(el)
  if (totalLen < 20) return null

  const elTop = el.getBoundingClientRect().top
  const totalMetrics = measureRange(segments, 0, totalLen, elTop)
  if (totalMetrics.lineCount < minOrphanLines + minWidowLines) return null

  // Binary search the maximum character offset whose bottom fits within availableHeight
  let lo = 1
  let hi = totalLen
  let best = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const m = measureRange(segments, 0, mid, elTop)
    if (m.bottomRelative <= availableHeight) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  if (best <= 0) return null

  // Try snapping at word boundary; if widow constraint fails, step back by ~1 line
  let candidate = snapToWordBoundary(fullText, best)
  for (let attempt = 0; attempt < 3 && candidate > 0; attempt += 1) {
    const beforeMetrics = measureRange(segments, 0, candidate, elTop)
    const afterMetrics = measureRange(segments, candidate, totalLen, elTop)

    if (beforeMetrics.lineCount < minOrphanLines) {
      return null
    }
    if (afterMetrics.lineCount >= minWidowLines) {
      const { before, after } = splitMarkdownAtRenderedOffset(markdownText, candidate)
      if (!before || !after) return null
      return {
        beforeText: before,
        afterText: after,
        usedHeight: Math.ceil(beforeMetrics.bottomRelative),
      }
    }

    // Pull 1 line back onto the next page to satisfy minWidowLines
    const targetLines = beforeMetrics.lineCount - 1
    if (targetLines < minOrphanLines) return null
    let backLo = 1
    let backHi = candidate - 1
    let prevLineEnd = 0
    while (backLo <= backHi) {
      const mid = (backLo + backHi) >> 1
      const m = measureRange(segments, 0, mid, elTop)
      if (m.lineCount <= targetLines) {
        prevLineEnd = mid
        backLo = mid + 1
      } else {
        backHi = mid - 1
      }
    }
    candidate = snapToWordBoundary(fullText, prevLineEnd)
  }

  return null
}
