import { Fragment, useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'

interface ChatMarkdownProps {
  content: string
  onNavigateGwLink?: (href: string) => void
}

function isSafeUrl(raw: string): boolean {
  return /^https?:\/\//i.test(raw.trim())
}

function isGwLink(raw: string): boolean {
  return /^gw:\/\//i.test(raw.trim())
}

/**
 * Parses inline markdown tokens into safe React nodes:
 * inline code, links, bold+italic, bold, italic, strikethrough.
 */
function renderInline(
  text: string,
  onNavigateGwLink?: (href: string) => void,
  depth = 0,
): ReactNode[] {
  if (depth > 4) return [<Fragment key="max">{text}</Fragment>]
  const nodes: ReactNode[] = []
  const tokenRe =
    /(`[^`\n]+`)|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*\*(?:[^*\n]|\*(?!\*\*))+\*\*\*)|(\*\*(?:[^*\n]|\*(?!\*(?!\*)))+\*\*|__(?:[^_\n]|_(?!_(?!_)))+__)|(~~[^~\n]+~~)|(\*[^*\n]+\*|_[^_\n]+_)/g

  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={key++}>{text.slice(lastIndex, match.index)}</Fragment>)
    }

    if (match[1]) {
      nodes.push(
        <code
          key={key++}
          className="bg-muted text-foreground rounded px-1.5 py-0.5 font-mono text-xs"
        >
          {match[1].slice(1, -1)}
        </code>,
      )
    } else if (match[2]) {
      const label = match[3]
      const href = match[4]
      if (isGwLink(href)) {
        nodes.push(
          <button
            key={key++}
            type="button"
            onClick={() => onNavigateGwLink?.(href.trim())}
            className={`bg-primary/10 text-primary hover:bg-primary/20 inline rounded px-1.5 py-0.5 text-left underline decoration-primary/40 underline-offset-2 transition-colors cursor-pointer ${depth === 0 ? 'font-medium' : ''}`}
            title={href.trim()}
          >
            {renderInline(label, onNavigateGwLink, depth + 1)}
          </button>,
        )
      } else if (isSafeUrl(href)) {
        nodes.push(
          <a
            key={key++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4 hover:opacity-80"
          >
            {renderInline(label, onNavigateGwLink, depth + 1)}
          </a>,
        )
      } else {
        nodes.push(<Fragment key={key++}>{renderInline(label, onNavigateGwLink, depth + 1)}</Fragment>)
      }
    } else if (match[5]) {
      nodes.push(
        <strong key={key++} className="font-semibold italic">
          {renderInline(match[5].slice(3, -3), onNavigateGwLink, depth + 1)}
        </strong>,
      )
    } else if (match[6]) {
      nodes.push(
        <strong key={key++} className="font-semibold">
          {renderInline(match[6].slice(2, -2), onNavigateGwLink, depth + 1)}
        </strong>,
      )
    } else if (match[7]) {
      nodes.push(
        <del key={key++} className="text-muted-foreground line-through">
          {renderInline(match[7].slice(2, -2), onNavigateGwLink, depth + 1)}
        </del>,
      )
    } else if (match[8]) {
      nodes.push(
        <em key={key++} className="italic">
          {renderInline(match[8].slice(1, -1), onNavigateGwLink, depth + 1)}
        </em>,
      )
    }

    lastIndex = tokenRe.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={key++}>{text.slice(lastIndex)}</Fragment>)
  }

  return nodes
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="bg-surface/90 overflow-hidden rounded-lg border">
      <div className="border-b px-3 py-1 flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground font-mono">{lang || 'text'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          <span>{copied ? 'OK' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed.includes('|')) return false
  const cells = splitTableRow(trimmed)
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c))
}

export function ChatMarkdown({ content, onNavigateGwLink }: ChatMarkdownProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Fenced code block
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_-]*)/)
    if (fenceMatch) {
      const lang = fenceMatch[1] || ''
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1 // consume closing fence
      blocks.push(<CodeBlock key={key++} lang={lang} code={codeLines.join('\n')} />)
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="border-border my-2" />)
      i += 1
      continue
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const text = headingMatch[2]
      const cls =
        level === 1
          ? 'font-serif text-lg font-semibold leading-snug'
          : level === 2
            ? 'font-serif text-base font-semibold leading-snug'
            : 'text-sm font-semibold leading-snug'
      blocks.push(
        <div key={key++} className={cls}>
          {renderInline(text, onNavigateGwLink)}
        </div>,
      )
      i += 1
      continue
    }

    // GFM Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]))
        i += 1
      }
      blocks.push(
        <div key={key++} className="overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-surface/80 border-b">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-2.5 py-1.5 font-semibold">
                    {renderInline(h, onNavigateGwLink)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 align-top">
                      {renderInline(row[cIdx] || '', onNavigateGwLink)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      blocks.push(
        <blockquote
          key={key++}
          className="border-primary/40 text-muted-foreground border-l-2 pl-3 text-sm italic leading-relaxed"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql, onNavigateGwLink)}</p>
          ))}
        </blockquote>,
      )
      continue
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''))
        i += 1
      }
      blocks.push(
        <ul key={key++} className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, onNavigateGwLink)}</li>
          ))}
        </ul>,
      )
      continue
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''))
        i += 1
      }
      blocks.push(
        <ol key={key++} className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, onNavigateGwLink)}</li>
          ))}
        </ol>,
      )
      continue
    }

    // Paragraph (merge consecutive plain lines until blank or block start)
    const paraLines: string[] = [line]
    i += 1
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|```|>|[-*•]\s+|\d+[.)]\s+|(-{3,}|\*{3,}|_{3,})$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i])
      i += 1
    }
    blocks.push(
      <p key={key++} className="text-sm leading-relaxed">
        {paraLines.map((pl, idx) => (
          <Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, onNavigateGwLink)}
          </Fragment>
        ))}
      </p>,
    )
  }

  return <div className="space-y-2.5 break-words">{blocks}</div>
}
