import { FootnoteReference } from '@ghost/ui/base'
import { Fragment, type CSSProperties, type ReactNode } from 'react'

export type IllustrationMode = 'inline' | 'left' | 'right' | 'opening' | 'full-page'
export type IllustrationSize = 'sm' | 'md' | 'lg'
export type TextAlign = 'left' | 'center' | 'right'

export interface ParsedImageBlock {
  caption: string
  mode: IllustrationMode
  size: IllustrationSize
  /** Optional explicit CSS dimension token (e.g. "45%", "4.2cm", "280px") */
  customSize?: string
  rawSrc: string
}

export type EditorialBlock =
  | { type: 'divider' }
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string; align?: TextAlign }
  | { type: 'blockquote'; lines: string[]; align?: TextAlign }
  | { type: 'callout'; tone: 'info' | 'tip' | 'warning' | 'danger'; lines: string[] }
  | { type: 'list'; items: string[]; ordered?: boolean; start?: number }
  | {
      type: 'table'
      headers: string[]
      alignments: TextAlign[]
      rows: string[][]
      continued?: boolean
      continuesNext?: boolean
    }
  | { type: 'image'; image: ParsedImageBlock }
  | { type: 'image-beside'; image: ParsedImageBlock; paragraphs: string[] }
  | {
      type: 'paragraph'
      text: string
      align?: TextAlign
      continued?: boolean
      continuesNext?: boolean
    }

export const TEXT_ALIGN_CLASS: Record<TextAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

export const EDITORIAL_IMAGE_HEIGHT_CLASS: Record<IllustrationSize, string> = {
  sm: 'max-h-40',
  md: 'max-h-60',
  lg: 'max-h-80',
}

export const EDITORIAL_BESIDE_WIDTH_CLASS: Record<IllustrationSize, string> = {
  sm: 'w-[3.4cm]',
  md: 'w-[4.5cm]',
  lg: 'w-[5.5cm]',
}

export const WEB_IMAGE_HEIGHT_CLASS: Record<IllustrationSize, string> = {
  sm: 'max-h-[32vh] sm:max-h-[36vh]',
  md: 'max-h-[48vh] sm:max-h-[55vh]',
  lg: 'max-h-[60vh] sm:max-h-[68vh]',
}

export const WEB_BESIDE_WIDTH_CLASS: Record<IllustrationSize, string> = {
  sm: 'sm:w-44',
  md: 'sm:w-60',
  lg: 'sm:w-72',
}

export function normalizeCustomImageSize(raw: string): string | null {
  const match = raw.trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)(%|cm|px)$/)
  if (!match) return null
  const num = Number(match[1].replace(',', '.'))
  if (!Number.isFinite(num) || num <= 0) return null
  const unit = match[2]
  if (unit === '%') {
    const clamped = Math.min(100, Math.max(10, num))
    return `${clamped}%`
  }
  if (unit === 'cm') {
    const clamped = Math.min(15.5, Math.max(1.5, num))
    return `${clamped}cm`
  }
  const clamped = Math.min(600, Math.max(60, Math.round(num)))
  return `${clamped}px`
}

export function resolveImageSizePresentation(
  image: Pick<ParsedImageBlock, 'mode' | 'size' | 'customSize'>,
  target: 'editorial' | 'web',
): { className: string; style?: CSSProperties } {
  const isBeside = image.mode === 'left' || image.mode === 'right'
  if (image.customSize) {
    if (isBeside) {
      return { className: '', style: { width: image.customSize } }
    }
    if (image.customSize.endsWith('%')) {
      return { className: '', style: { width: image.customSize } }
    }
    return { className: '', style: { maxHeight: image.customSize } }
  }
  if (isBeside) {
    return {
      className:
        target === 'editorial'
          ? EDITORIAL_BESIDE_WIDTH_CLASS[image.size]
          : WEB_BESIDE_WIDTH_CLASS[image.size],
    }
  }
  return {
    className:
      target === 'editorial'
        ? EDITORIAL_IMAGE_HEIGHT_CLASS[image.size]
        : WEB_IMAGE_HEIGHT_CLASS[image.size],
  }
}

export function splitMarkdownParagraphs(content: string): string[] {
  return content.split(/\n{2,}/).filter((p) => p.trim().length > 0)
}

export function stripMarkdownFormatting(text: string): string {
  return text
    .replace(/\\-/g, '-')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\*\*\*((?:[^*]|\*(?!\*\*))+)\*\*\*/g, '$1')
    .replace(/\*\*((?:[^*]|\*(?!\*(?!\*)))+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}

export function parseImageBlock(paragraph: string): ParsedImageBlock | null {
  const match = paragraph.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
  if (!match) return null

  const rawAlt = match[1].trim()
  const rawSrc = match[2].trim()
  const [captionPart, optionsPart] = rawAlt.split('|').map((s) => s.trim())

  const tokens = (optionsPart || '')
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)

  let mode: IllustrationMode = 'inline'
  let explicitSize: IllustrationSize | null = null
  let customSize: string | undefined

  for (const token of tokens) {
    if (token === 'abertura' || token === 'opening') {
      mode = 'opening'
    } else if (token === 'pagina-inteira' || token === 'full-page') {
      mode = 'full-page'
    } else if (token === 'esquerda' || token === 'left') {
      mode = 'left'
    } else if (token === 'direita' || token === 'right') {
      mode = 'right'
    } else if (token === 'pequena' || token === 'pequeno' || token === 'sm') {
      explicitSize = 'sm'
      customSize = undefined
    } else if (token === 'media' || token === 'medio' || token === 'md') {
      explicitSize = 'md'
      customSize = undefined
    } else if (token === 'grande' || token === 'lg') {
      explicitSize = 'lg'
      customSize = undefined
    } else {
      const normalized = normalizeCustomImageSize(token)
      if (normalized) customSize = normalized
    }
  }

  const size: IllustrationSize = explicitSize ?? (mode === 'opening' ? 'lg' : 'md')

  return {
    caption: captionPart || '',
    mode,
    size,
    ...(customSize ? { customSize } : {}),
    rawSrc,
  }
}

export function formatImageMarkdown(
  fileName: string,
  caption: string,
  mode: IllustrationMode,
  size: IllustrationSize | string = 'md',
): string {
  const cleanCaption = caption.replace(/[|\[\]]/g, '').trim()
  const options: string[] = []

  if (mode === 'opening') options.push('abertura')
  else if (mode === 'full-page') options.push('pagina-inteira')
  else if (mode === 'left') options.push('esquerda')
  else if (mode === 'right') options.push('direita')

  if (mode !== 'full-page') {
    const custom = normalizeCustomImageSize(size)
    if (custom) {
      options.push(custom)
    } else {
      const defaultSize: IllustrationSize = mode === 'opening' ? 'lg' : 'md'
      if (size !== defaultSize) {
        options.push(size === 'sm' ? 'pequena' : size === 'lg' ? 'grande' : 'media')
      }
    }
  }

  const suffix = options.length > 0 ? `|${options.join(',')}` : ''
  const alt = `${cleanCaption}${suffix}`
  return `![${alt}](assets/${fileName})`
}

function extractTextAlign(raw: string): { align?: TextAlign; content: string } {
  const match = raw.match(/^\[(left|center|right|esquerda|centralizado|direita)\]\s*/i)
  if (!match) return { content: raw }

  const token = match[1].toLowerCase()
  const align: TextAlign =
    token === 'center' || token === 'centralizado'
      ? 'center'
      : token === 'right' || token === 'direita'
        ? 'right'
        : 'left'

  return { align, content: raw.slice(match[0].length).trim() }
}

function splitTableRowCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  const cells: string[] = []
  let current = ''
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|'
      i += 1
    } else if (trimmed[i] === '|') {
      cells.push(current.trim())
      current = ''
    } else {
      current += trimmed[i]
    }
  }
  cells.push(current.trim())
  return cells
}

function parseTableSeparatorAlignments(line: string): TextAlign[] | null {
  const cells = splitTableRowCells(line)
  if (cells.length === 0) return null
  const alignments: TextAlign[] = []
  for (const cell of cells) {
    const clean = cell.replace(/\s+/g, '')
    if (!/^:?-{3,}:?$/.test(clean)) return null
    if (clean.startsWith(':') && clean.endsWith(':')) alignments.push('center')
    else if (clean.endsWith(':')) alignments.push('right')
    else alignments.push('left')
  }
  return alignments
}

export function parseMarkdownTable(
  raw: string,
): { headers: string[]; alignments: TextAlign[]; rows: string[][] } | null {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return null
  if (!lines[0].includes('|') || !lines[1].includes('|')) return null

  const alignments = parseTableSeparatorAlignments(lines[1])
  if (!alignments) return null

  const headers = splitTableRowCells(lines[0])
  if (headers.length === 0) return null

  const colCount = Math.max(headers.length, alignments.length)
  const normalizedHeaders = Array.from({ length: colCount }, (_, i) => headers[i] || '')
  const normalizedAligns = Array.from({ length: colCount }, (_, i) => alignments[i] || 'left')

  const rows: string[][] = []
  for (let r = 2; r < lines.length; r += 1) {
    if (!lines[r].includes('|')) return null
    const rawCells = splitTableRowCells(lines[r])
    rows.push(Array.from({ length: colCount }, (_, i) => rawCells[i] || ''))
  }

  return {
    headers: normalizedHeaders,
    alignments: normalizedAligns,
    rows,
  }
}

function isSimpleProseParagraph(raw: string): boolean {
  const { content: t } = extractTextAlign(raw.trim())
  if (!t) return false
  if (t === '---' || t === '***') return false
  if (/^#{1,6}\s+/.test(t)) return false
  if (t.startsWith('> ') || t.startsWith('- ') || t.startsWith('* ')) return false
  if (parseImageBlock(t)) return false
  if (parseMarkdownTable(t)) return false
  return true
}

/**
 * Single source of truth for grouping raw markdown paragraphs into renderable
 * editorial blocks (including side-by-side image+text pairs, blockquotes, lists, and text alignment).
 */
export function groupEditorialBlocks(paragraphs: string[]): EditorialBlock[] {
  const blocks: EditorialBlock[] = []

  for (let i = 0; i < paragraphs.length; i++) {
    const rawTrimmed = paragraphs[i].trim()
    if (!rawTrimmed) continue

    const { align, content: trimmed } = extractTextAlign(rawTrimmed)
    if (!trimmed) continue

    if (trimmed === '---' || trimmed === '***') {
      blocks.push({ type: 'divider' })
      continue
    }

    const img = parseImageBlock(trimmed)
    if (img) {
      if ((img.mode === 'left' || img.mode === 'right') && i + 1 < paragraphs.length) {
        const wrapped: string[] = []
        let totalChars = 0
        let j = i + 1
        while (j < paragraphs.length && wrapped.length < 3) {
          const nextRaw = paragraphs[j].trim()
          if (!nextRaw) {
            j += 1
            continue
          }
          if (!isSimpleProseParagraph(nextRaw)) break
          wrapped.push(nextRaw)
          totalChars += nextRaw.length
          j += 1
          if (totalChars >= 480) break
        }
        if (wrapped.length > 0) {
          blocks.push({ type: 'image-beside', image: img, paragraphs: wrapped })
          i = j - 1
          continue
        }
      }
      blocks.push({ type: 'image', image: img })
      continue
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 4) as 1 | 2 | 3 | 4
      blocks.push({ type: 'heading', level, text: headingMatch[2], align })
      continue
    }

    const table = parseMarkdownTable(trimmed)
    if (table) {
      blocks.push({ type: 'table', ...table })
      continue
    }

    const calloutOpenMatch = trimmed.match(/^:::callout(?:\[(info|tip|warning|danger)\])?\s*(?:\n([\s\S]*))?$/)
    if (calloutOpenMatch) {
      const tone = (calloutOpenMatch[1] || 'info') as 'info' | 'tip' | 'warning' | 'danger'
      const bodyParts: string[] = []
      const firstBody = calloutOpenMatch[2] || ''
      if (/\n:::\s*$/.test(trimmed) || trimmed.trim().endsWith(':::')) {
        const cleaned = firstBody.replace(/\n?:::\s*$/, '').trim()
        if (cleaned) bodyParts.push(cleaned)
      } else {
        if (firstBody.trim()) bodyParts.push(firstBody.trim())
        let j = i + 1
        while (j < paragraphs.length) {
          const seg = paragraphs[j].trim()
          if (seg === ':::') {
            i = j
            break
          }
          if (seg.endsWith('\n:::') || seg.endsWith(':::')) {
            const cleaned = seg.replace(/\n?:::\s*$/, '').trim()
            if (cleaned) bodyParts.push(cleaned)
            i = j
            break
          }
          if (seg) bodyParts.push(seg)
          j += 1
        }
      }
      blocks.push({ type: 'callout', tone, lines: bodyParts.length > 0 ? bodyParts : [''] })
      continue
    }

    if (trimmed.startsWith('> ')) {
      const lines = trimmed
        .split('\n')
        .map((line) => line.replace(/^>\s?/, '').trim())
        .filter(Boolean)
      blocks.push({ type: 'blockquote', lines, align })
      continue
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const items = trimmed
        .split('\n')
        .map((line) => line.replace(/^[\*\-]\s+/, '').trim())
        .filter(Boolean)
      blocks.push({ type: 'list', items })
      continue
    }

    const orderedMatch = trimmed.match(/^(\d+)\.\s+/)
    if (orderedMatch) {
      const start = Number(orderedMatch[1]) || 1
      const items = trimmed
        .split('\n')
        .map((line) => line.replace(/^\d+\.\s+/, '').trim())
        .filter(Boolean)
      blocks.push({ type: 'list', items, ordered: true, start })
      continue
    }

    blocks.push({ type: 'paragraph', text: trimmed, align })
  }

  return blocks
}

const staticPublishedBookIds = new Set<string>()

export function markStaticPublishedBook(bookId: string): void {
  if (bookId) staticPublishedBookIds.add(bookId)
}

export function isStaticPublishedBook(bookId: string): boolean {
  return staticPublishedBookIds.has(bookId)
}

export function resolveBookAssetUrl(bookId: string, rawSrc: string): string {
  if (
    rawSrc.startsWith('http://') ||
    rawSrc.startsWith('https://') ||
    rawSrc.startsWith('data:') ||
    rawSrc.startsWith('/api/')
  ) {
    return rawSrc
  }
  const cleanName = rawSrc.replace(/^\.?\/?assets\//, '')
  if (isStaticPublishedBook(bookId)) {
    return `./published/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(cleanName)}`
  }
  return `/api/books/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(cleanName)}`
}

function isSafeExternalHref(href: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(href.trim())
}

function renderInlineTokens(text: string, keyPrefix: string, depth = 0): ReactNode {
  if (depth > 4) return text
  const tokenRe =
    /(`[^`\n]+`)|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*\*(?:[^*\n]|\*(?!\*\*))+\*\*\*)|(\*\*(?:[^*\n]|\*(?!\*(?!\*)))+\*\*)|(\*[^*\n]+\*)|\uE100(\d+)\uE101/g

  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let idx = 0

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const key = `${keyPrefix}-${idx++}`
    if (match[8]) {
      nodes.push(<FootnoteReference key={key} number={Number(match[8])} />)
    } else if (match[1]) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-black/[0.06] px-1 py-0.5 font-mono type-inline dark:bg-white/10"
        >
          {match[1].slice(1, -1)}
        </code>,
      )
    } else if (match[2]) {
      const label = match[3]
      const href = match[4]
      if (isSafeExternalHref(href)) {
        nodes.push(
          <a
            key={key}
            href={href.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-current/40 underline-offset-2 hover:opacity-80"
          >
            {renderInlineTokens(label, `${key}-a`, depth + 1)}
          </a>,
        )
      } else {
        // Internal links (e.g. gw://chapter/...) render cleanly as their label without leaking raw URIs
        nodes.push(
          <Fragment key={key}>{renderInlineTokens(label, `${key}-l`, depth + 1)}</Fragment>,
        )
      }
    } else if (match[5]) {
      nodes.push(
        <strong key={key} className="italic">
          {renderInlineTokens(match[5].slice(3, -3), `${key}-bi`, depth + 1)}
        </strong>,
      )
    } else if (match[6]) {
      nodes.push(
        <strong key={key}>
          {renderInlineTokens(match[6].slice(2, -2), `${key}-b`, depth + 1)}
        </strong>,
      )
    } else if (match[7]) {
      nodes.push(
        <em key={key}>
          {renderInlineTokens(match[7].slice(1, -1), `${key}-i`, depth + 1)}
        </em>,
      )
    }

    lastIndex = tokenRe.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes.length === 1 ? nodes[0] : nodes
}

export function renderInlineMarkdown(text: string): ReactNode {
  const cleaned = text.replace(/\\-/g, '-').replace(/<br\s*\/?>/gi, '\n')
  if (!cleaned.includes('\n')) {
    return renderInlineTokens(cleaned, 'line-0')
  }
  const lines = cleaned.split('\n')
  return lines.map((line, lineIdx) => (
    <Fragment key={lineIdx}>
      {lineIdx > 0 && <br />}
      {renderInlineTokens(line, `line-${lineIdx}`)}
    </Fragment>
  ))
}
