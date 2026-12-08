import type { ReactNode } from 'react'
import { paginateParagraphs } from '@/lib/page-paginator'
import { cn } from '@/lib/utils'
import type { PageTemplateProps } from './types'

function renderInlineMarkdown(text: string): ReactNode {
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

function renderProseBlocks(paragraphs: string[], bookId: string) {
  return (
    <div className="space-y-4 font-serif text-[17px] leading-[1.75]">
      {paragraphs.map((paragraph, idx) => {
        const trimmed = paragraph.trim()
        const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
        if (imgMatch) {
          const alt = imgMatch[1]
          const rawSrc = imgMatch[2]
          const src = rawSrc.startsWith('http')
            ? rawSrc
            : `/api/books/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(rawSrc.replace(/^assets\//, ''))}`
          return (
            <figure key={idx} className="my-5 space-y-2 text-center">
              <img
                src={src}
                alt={alt}
                className="mx-auto max-h-80 rounded-md border object-contain"
              />
              {alt && (
                <figcaption className="text-muted-foreground text-xs italic">{alt}</figcaption>
              )}
            </figure>
          )
        }
        if (trimmed === '---') {
          return (
            <div
              key={idx}
              className="text-muted-foreground py-3 text-center text-sm tracking-[0.5em]"
            >
              * * *
            </div>
          )
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h1 key={idx} className="mt-2 mb-4 text-center text-2xl font-semibold">
              {renderInlineMarkdown(trimmed.slice(2))}
            </h1>
          )
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={idx} className="mt-3 mb-2 text-center text-lg font-medium italic">
              {renderInlineMarkdown(trimmed.slice(3))}
            </h2>
          )
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="mt-2 mb-1 text-center text-base font-medium">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h3>
          )
        }
        return (
          <p key={idx} className="indent-6 text-justify">
            {renderInlineMarkdown(trimmed)}
          </p>
        )
      })}
    </div>
  )
}

/**
 * Template Padrão ("Editorial Clássico"):
 * Cabeçalho corrente acima, corpo literário serifado no centro, número da página abaixo.
 * Suporta modo Paginado (páginas em sequência) e Contínuo (texto corrido).
 */
export function EditorialClassicTemplate({
  bookId,
  bookTitle,
  bookSubtitle,
  bookAuthor,
  parts,
  allChapters,
  chapter,
  paragraphs,
  layoutMode,
  onSelectChapter,
}: PageTemplateProps) {
  const isCover = chapter.kind === 'cover'
  const isToc = chapter.kind === 'toc'

  if (isCover || isToc || layoutMode === 'continuous') {
    return (
      <article className="book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex min-h-[24cm] w-full max-w-[17.5cm] flex-col justify-between rounded-sm border px-12 py-12 md:px-14 md:py-14">
        {!isCover ? (
          <header className="text-muted-foreground mb-8 flex items-center justify-between gap-4 border-b pb-3 text-xs tracking-widest uppercase">
            <span className="truncate">{bookTitle}</span>
            <span className="truncate">{chapter.title}</span>
          </header>
        ) : (
          <div />
        )}

        <div className="flex-1">
          {isCover ? (
            <div className="flex h-full flex-col items-center justify-center space-y-6 py-16 text-center font-serif">
              <p className="text-muted-foreground text-xs tracking-[0.25em] uppercase">
                {bookAuthor || 'Edição do Autor'}
              </p>
              <h1 className="text-4xl font-semibold tracking-tight">{bookTitle}</h1>
              {bookSubtitle && (
                <p className="text-muted-foreground max-w-md text-lg italic">{bookSubtitle}</p>
              )}
              <div className="bg-border my-4 h-px w-20" />
              <div className="text-muted-foreground max-w-md space-y-3 text-sm leading-relaxed">
                {paragraphs
                  .filter((p) => !p.trim().startsWith('#'))
                  .map((p, idx) => (
                    <p key={idx}>{renderInlineMarkdown(p.trim())}</p>
                  ))}
              </div>
            </div>
          ) : isToc ? (
            <div className="space-y-8 font-serif">
              <div className="text-center">
                <p className="text-muted-foreground text-xs tracking-[0.2em] uppercase">
                  {bookTitle}
                </p>
                <h1 className="mt-2 text-2xl font-semibold">Sumário</h1>
              </div>
              <div className="space-y-6">
                {[...parts]
                  .sort((a, b) => a.order - b.order)
                  .map((part) => {
                    const partChapters = allChapters
                      .filter((c) => c.partId === part.id && c.kind !== 'cover' && c.kind !== 'toc')
                      .sort((a, b) => a.order - b.order)
                    if (partChapters.length === 0) return null
                    return (
                      <div key={part.id} className="space-y-2">
                        <h2 className="text-muted-foreground border-b pb-1 font-sans text-xs font-semibold tracking-wider uppercase">
                          {part.title}
                        </h2>
                        <div className="space-y-1.5">
                          {partChapters.map((ch) => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => onSelectChapter(ch.id)}
                              className="hover:text-primary flex w-full items-baseline justify-between gap-2 text-left text-base cursor-pointer"
                            >
                              <span>{ch.title}</span>
                              <span className="border-border/70 flex-1 border-b border-dotted" />
                              <span className="text-muted-foreground text-xs">{ch.order}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
              </div>
            </div>
          ) : (
            renderProseBlocks(paragraphs, bookId)
          )}
        </div>

        {!isCover ? (
          <footer className="text-muted-foreground mt-10 border-t pt-4 text-center font-serif text-xs">
            — {chapter.order} —
          </footer>
        ) : (
          <div />
        )}
      </article>
    )
  }

  // Modo Paginado: páginas reais em sequência
  const pages = paginateParagraphs(paragraphs)

  return (
    <div className="space-y-8">
      {pages.map((page) => (
        <article
          key={page.pageNumber}
          className={cn(
            'book-page editorial-sheet bg-paper text-paper-foreground mx-auto flex h-[24cm] w-full max-w-[17.5cm] flex-col justify-between overflow-hidden rounded-sm border px-12 py-12 md:px-14 md:py-12',
          )}
        >
          <header className="text-muted-foreground mb-6 flex shrink-0 items-center justify-between gap-4 border-b pb-2.5 text-xs tracking-widest uppercase">
            <span className="truncate">{bookTitle}</span>
            <span className="truncate">{chapter.title}</span>
          </header>

          <div className="min-h-0 flex-1 overflow-hidden">
            {renderProseBlocks(page.paragraphs, bookId)}
          </div>

          <footer className="text-muted-foreground mt-6 shrink-0 border-t pt-3 text-center font-serif text-xs">
            — {page.pageNumber} —
          </footer>
        </article>
      ))}
    </div>
  )
}
