import { splitMarkdownParagraphs } from '@/lib/markdown-utils'
import type { PassageMark } from '@/types/book'

export type MarkAnchorStatus = 'chapter' | 'exact' | 'fuzzy' | 'unanchored'

export interface MarkAnchorResolution {
  status: MarkAnchorStatus
  chapterId?: string
  paragraphIndex?: number
  movedFromChapter?: boolean
}

function normalizeWhitespace(value: string): string {
  return value
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/i)
    .filter((w) => w.length >= 3)
}

/**
 * Captures lightweight stand-off anchors (prefix, suffix, paragraphIndex)
 * when a passage mark is created, keeping the source Markdown 100% clean.
 */
export function captureMarkAnchor(
  content: string,
  quote: string,
): { prefix?: string; suffix?: string; paragraphIndex?: number } {
  const cleanQuote = quote.trim()
  if (!cleanQuote || !content) return {}

  const paragraphs = splitMarkdownParagraphs(content)
  const lowerQuote = normalizeWhitespace(cleanQuote).toLowerCase()

  for (let i = 0; i < paragraphs.length; i += 1) {
    const raw = paragraphs[i]
    const norm = normalizeWhitespace(raw)
    const idx = norm.toLowerCase().indexOf(lowerQuote)
    if (idx !== -1) {
      const prefix = norm.slice(Math.max(0, idx - 36), idx).trim()
      const suffix = norm.slice(idx + lowerQuote.length, idx + lowerQuote.length + 36).trim()
      return {
        ...(prefix ? { prefix } : {}),
        ...(suffix ? { suffix } : {}),
        paragraphIndex: i,
      }
    }
  }

  return {}
}

/**
 * Resolves a PassageMark against the current chapter Markdown in 3 cascading tiers:
 * 1. Chapter-level note (empty quote) -> 'chapter'
 * 2. Exact match (whitespace/case normalized) -> 'exact'
 * 3. Resilient fuzzy match using token overlap + prefix/suffix proximity -> 'fuzzy'
 * 4. Otherwise -> 'unanchored' (explicit warning, never silent)
 */
function resolveInSingleChapter(mark: PassageMark, content: string): MarkAnchorResolution {
  const cleanQuote = (mark.quote || '').trim()
  if (!cleanQuote) {
    return { status: 'chapter' }
  }
  if (!content) {
    return { status: 'unanchored' }
  }

  const paragraphs = splitMarkdownParagraphs(content)
  const normQuote = normalizeWhitespace(cleanQuote).toLowerCase()

  // Tier 1: Exact match (prefer closest to saved paragraphIndex if repeated)
  let bestExactIdx: number | undefined
  let bestExactDist = Number.POSITIVE_INFINITY
  for (let i = 0; i < paragraphs.length; i += 1) {
    const norm = normalizeWhitespace(paragraphs[i]).toLowerCase()
    if (norm.includes(normQuote)) {
      const dist =
        mark.paragraphIndex !== undefined ? Math.abs(i - mark.paragraphIndex) : i
      if (dist < bestExactDist) {
        bestExactDist = dist
        bestExactIdx = i
      }
    }
  }
  if (bestExactIdx !== undefined) {
    return { status: 'exact', paragraphIndex: bestExactIdx }
  }

  // Tier 2: Resilient fuzzy match (token overlap + prefix/suffix bonus)
  const quoteTokens = tokenize(cleanQuote)
  if (quoteTokens.length === 0) {
    return { status: 'unanchored' }
  }
  const uniqueQuoteTokens = Array.from(new Set(quoteTokens))
  const normPrefix = mark.prefix ? normalizeWhitespace(mark.prefix).toLowerCase() : ''
  const normSuffix = mark.suffix ? normalizeWhitespace(mark.suffix).toLowerCase() : ''

  let bestScore = 0
  let bestFuzzyIdx: number | undefined

  for (let i = 0; i < paragraphs.length; i += 1) {
    const normPara = normalizeWhitespace(paragraphs[i]).toLowerCase()
    const paraTokenSet = new Set(tokenize(normPara))
    if (paraTokenSet.size === 0) continue

    let hits = 0
    for (const tok of uniqueQuoteTokens) {
      if (paraTokenSet.has(tok)) hits += 1
    }
    let score = hits / uniqueQuoteTokens.length

    if (normPrefix && normPrefix.length >= 6 && normPara.includes(normPrefix)) {
      score += 0.2
    }
    if (normSuffix && normSuffix.length >= 6 && normPara.includes(normSuffix)) {
      score += 0.2
    }
    if (mark.paragraphIndex !== undefined && Math.abs(i - mark.paragraphIndex) <= 1) {
      score += 0.08
    }

    if (score > bestScore) {
      bestScore = score
      bestFuzzyIdx = i
    }
  }

  if (bestFuzzyIdx !== undefined && bestScore >= 0.55) {
    return { status: 'fuzzy', paragraphIndex: bestFuzzyIdx }
  }

  // Tier 3: Explicitly unanchored
  return { status: 'unanchored' }
}

/**
 * Resolves a PassageMark against its chapter Markdown, falling back across
 * all chapters if the passage was moved or the chapter was split/renamed.
 */
export function resolveMarkAnchor(
  mark: PassageMark,
  content: string,
  allChaptersContent?: Record<string, string>,
): MarkAnchorResolution {
  const primary = resolveInSingleChapter(mark, content)
  if (primary.status !== 'unanchored' || !allChaptersContent) {
    return { ...primary, chapterId: mark.chapterId }
  }

  // Cross-chapter rescue: check if the passage now lives in another chapter
  for (const [otherChapterId, otherContent] of Object.entries(allChaptersContent)) {
    if (otherChapterId === mark.chapterId || !otherContent) continue
    const found = resolveInSingleChapter(mark, otherContent)
    if (found.status === 'exact' || found.status === 'fuzzy') {
      return {
        ...found,
        chapterId: otherChapterId,
        movedFromChapter: true,
      }
    }
  }

  return { status: 'unanchored', chapterId: mark.chapterId }
}
