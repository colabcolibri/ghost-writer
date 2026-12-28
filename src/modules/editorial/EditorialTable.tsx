import { ScrollArea } from '@/components'
import { getEditorialStrings } from '@/lib/editorial-strings'
import { renderInlineMarkdown, TEXT_ALIGN_CLASS, type TextAlign } from '@/lib/markdown-utils'
import { cn } from '@ghost/ui/base'

interface EditorialTableProps {
  headers: string[]
  alignments: TextAlign[]
  rows: string[][]
  variant: 'print' | 'reader'
  continued?: boolean
  continuesNext?: boolean
  bookLanguage?: string
}

/**
 * Shared editorial table renderer for both A5 print/PDF preview and the Web Reader.
 * Supports column alignments, inline Markdown inside cells, and multi-page continuation labels.
 */
export function EditorialTable({
  headers,
  alignments,
  rows,
  variant,
  continued = false,
  continuesNext = false,
  bookLanguage,
}: EditorialTableProps) {
  const strings = getEditorialStrings(bookLanguage)

  if (variant === 'print') {
    return (
      <div className="my-4 w-full" style={{ textIndent: 0 }}>
        {continued && (
          <p className="text-muted-foreground mb-1 font-sans type-table-small italic tracking-wide">
            {strings.tableContinued}
          </p>
        )}
        <table className="w-full border-collapse text-left type-table-wide leading-snug">
          <thead style={{ display: 'table-header-group' }}>
            <tr className="border-y border-current/35 bg-black/[0.035]">
              {headers.map((header, colIdx) => (
                <th
                  key={colIdx}
                  className={cn(
                    'px-2.5 py-2 font-sans type-table font-semibold tracking-wide',
                    TEXT_ALIGN_CLASS[alignments[colIdx] || 'left'],
                  )}
                >
                  {renderInlineMarkdown(header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className="border-b border-current/15 align-top"
                style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
              >
                {headers.map((_, colIdx) => (
                  <td
                    key={colIdx}
                    className={cn(
                      'px-2.5 py-1.5',
                      TEXT_ALIGN_CLASS[alignments[colIdx] || 'left'],
                    )}
                  >
                    {renderInlineMarkdown(row[colIdx] || '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {continuesNext && (
          <p className="text-muted-foreground mt-1 text-right font-sans type-table-small italic tracking-wide">
            {strings.tableContinuesNext}
          </p>
        )}
      </div>
    )
  }

  return (
    <div
      className="my-6 w-full rounded-xl border border-current/15"
      style={{ textIndent: 0 }}
    >
      <ScrollArea orientation="horizontal" className="w-full">
      <table className="w-full border-collapse text-left type-note leading-relaxed">
        <thead>
          <tr className="border-b border-current/20 bg-current/[0.04]">
            {headers.map((header, colIdx) => (
              <th
                key={colIdx}
                className={cn(
                  'px-3.5 py-2.5 font-sans type-table-medium font-semibold tracking-wide',
                  TEXT_ALIGN_CLASS[alignments[colIdx] || 'left'],
                )}
              >
                {renderInlineMarkdown(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => (
            <tr
              key={rowIdx}
              className="border-b border-current/10 align-top last:border-b-0"
            >
              {headers.map((_, colIdx) => (
                <td
                  key={colIdx}
                  className={cn(
                    'px-3.5 py-2.5',
                    TEXT_ALIGN_CLASS[alignments[colIdx] || 'left'],
                  )}
                >
                  {renderInlineMarkdown(row[colIdx] || '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </ScrollArea>
    </div>
  )
}
