export interface PaginatedPage {
  pageNumber: number
  paragraphs: string[]
}

function estimateParagraphWeight(paragraph: string): number {
  const trimmed = paragraph.trim()
  if (!trimmed) return 0
  if (/^!\[[^\]]*\]\([^)]+\)$/.test(trimmed)) return 680
  if (trimmed === '---') return 120
  if (trimmed.startsWith('# ')) return 200
  if (trimmed.startsWith('## ')) return 160
  if (trimmed.startsWith('### ')) return 140
  return trimmed.length + 85
}

/**
 * Splits a chapter's paragraphs into discrete book pages based on an estimated
 * A5 editorial page budget, keeping paragraphs intact whenever possible.
 */
export function paginateParagraphs(
  paragraphs: string[],
  pageBudget = 1550,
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
