export interface PaginatedPage {
  pageNumber: number
  paragraphs: string[]
}

function estimateParagraphWeight(paragraph: string): number {
  const trimmed = paragraph.trim()
  if (!trimmed) return 0
  if (/^!\[[^\]]*\]\([^)]+\)$/.test(trimmed)) return 640
  if (trimmed === '---') return 90
  if (trimmed.startsWith('# ')) return 160
  if (trimmed.startsWith('## ')) return 130
  if (trimmed.startsWith('### ')) return 110
  return trimmed.length + 55
}

/**
 * Splits a chapter's paragraphs into discrete A5 book pages (14.8cm x 21cm)
 * so every page fills naturally down to the footer without overflowing.
 */
export function paginateParagraphs(
  paragraphs: string[],
  pageBudget = 1780,
): PaginatedPage[] {
  if (paragraphs.length === 0) {
    return [{ pageNumber: 1, paragraphs: [] }]
  }

  const pages: PaginatedPage[] = []
  let current: string[] = []
  let used = 0

  for (const paragraph of paragraphs) {
    const weight = estimateParagraphWeight(paragraph)

    if (current.length > 0 && used + weight > pageBudget) {
      pages.push({ pageNumber: pages.length + 1, paragraphs: current })
      current = [paragraph]
      used = weight
    } else {
      current.push(paragraph)
      used += weight
    }
  }

  if (current.length > 0) {
    pages.push({ pageNumber: pages.length + 1, paragraphs: current })
  }

  return pages
}
