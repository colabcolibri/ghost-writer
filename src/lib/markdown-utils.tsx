import { highlightPattern, highlightStyle } from '@ghost/docs'
import { FootnoteReference } from '@ghost/ui/base'
import { Fragment, type CSSProperties, type ReactNode } from 'react'
import {
  type TextAlign,
  type ParsedImageBlock,
  type IllustrationSize,
  isSafeExternalHref,
  inlinePattern,
} from './editorial/markdown'
export * from './editorial/markdown'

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

function renderInlineTokens(text: string, keyPrefix: string, depth = 0): ReactNode {
  if (depth > 4) return text
  const tokenRe = new RegExp(inlinePattern().source + '|' + highlightPattern.source, 'g')
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let idx = 0

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const key = `${keyPrefix}-${idx++}`
    if (match.groups?.highlight) {
      const style = highlightStyle(match.groups.highlightColor)
      nodes.push(
        <mark key={key} style={style} data-color={style.backgroundColor}>
          {renderInlineTokens(match.groups.highlight, `${key}-mark`, depth + 1)}
        </mark>,
      )
    } else if (match[8]) {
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
        <em key={key}>{renderInlineTokens(match[7].slice(1, -1), `${key}-i`, depth + 1)}</em>,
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
