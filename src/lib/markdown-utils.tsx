import type { ReactNode } from 'react'

export type IllustrationMode = 'inline' | 'opening' | 'full-page'

export interface ParsedImageBlock {
  caption: string
  mode: IllustrationMode
  rawSrc: string
}

export function splitMarkdownParagraphs(content: string): string[] {
  return content.split(/\n{2,}/).filter((p) => p.trim().length > 0)
}

export function stripMarkdownFormatting(text: string): string {
  return text
    .replace(/\\-/g, '-')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim()
}

export function parseImageBlock(paragraph: string): ParsedImageBlock | null {
  const match = paragraph.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
  if (!match) return null

  const rawAlt = match[1].trim()
  const rawSrc = match[2].trim()
  const [captionPart, modePart] = rawAlt.split('|').map((s) => s.trim())

  let mode: IllustrationMode = 'inline'
  if (modePart === 'abertura' || modePart === 'opening') {
    mode = 'opening'
  } else if (modePart === 'pagina-inteira' || modePart === 'full-page') {
    mode = 'full-page'
  }

  return {
    caption: captionPart || '',
    mode,
    rawSrc,
  }
}

export function formatImageMarkdown(
  fileName: string,
  caption: string,
  mode: IllustrationMode,
): string {
  const cleanCaption = caption.replace(/[|\[\]]/g, '').trim()
  const suffix =
    mode === 'opening' ? '|abertura' : mode === 'full-page' ? '|pagina-inteira' : ''
  const alt = `${cleanCaption}${suffix}`
  return `![${alt}](assets/${fileName})`
}

export function resolveBookAssetUrl(bookId: string, rawSrc: string): string {
  if (rawSrc.startsWith('http://') || rawSrc.startsWith('https://') || rawSrc.startsWith('/api/')) {
    return rawSrc
  }
  const cleanName = rawSrc.replace(/^assets\//, '')
  return `/api/books/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(cleanName)}`
}

export function renderInlineMarkdown(text: string): ReactNode {
  const cleaned = text.replace(/\\-/g, '-')
  const tokens = cleaned.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('***') && token.endsWith('***')) {
      return (
        <strong key={idx} className="italic">
          {token.slice(3, -3)}
        </strong>
      )
    }
    if (token.startsWith('**') && token.endsWith('**')) {
      return <strong key={idx}>{token.slice(2, -2)}</strong>
    }
    if (token.startsWith('*') && token.endsWith('*')) {
      return <em key={idx}>{token.slice(1, -1)}</em>
    }
    return token
  })
}
