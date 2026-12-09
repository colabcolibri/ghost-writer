import type { PageTemplateSpec } from '../types'

/**
 * Template "Ensaio · Referência Editorial" (Não-Ficção):
 * Inspirado em editoras universitárias e obras de referência (filosofia, psicologia, história, sociologia).
 * Tipografia integralmente serifada e sóbria, fio duplo sob h1, citações acadêmicas recuadas e símbolo §.
 */
export const ensaioAcademicoSpec: PageTemplateSpec = {
  id: 'ensaio-academico',
  category: 'nonfiction',
  name: 'Ensaio · Referência Editorial',
  tagline: 'Ensaios, psicologia e obras de referência',
  description:
    'Sobriedade serifada de editora universitária, fio duplo sob o título, citações recuadas e cabeçalho corrente em verso/reto.',
  geometry: {
    pagePaddingClass: 'px-[1.4cm] pt-[0.5cm] pb-[0.5cm]',
    measureWidthClass: 'w-[12.0cm]',
    tocFirstPageHeaderReservePx: 114,
    tocNextPageHeaderReservePx: 66,
  },
  styles: {
    h1: 'mt-1 mb-3 border-b-[3px] border-double border-foreground/30 pb-2 text-[22px] font-semibold tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-left',
    h2: 'mt-3 mb-1.5 text-[14.5px] font-semibold tracking-[0.1em] uppercase text-foreground/90 text-balance hyphens-none',
    h2DefaultAlign: 'text-left',
    h3: 'mt-2 mb-1 text-[15.5px] font-medium italic text-foreground/90 text-balance hyphens-none',
    h3DefaultAlign: 'text-left',
    h4: 'mt-2 mb-1 text-[13.5px] font-semibold text-foreground/85 text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote:
      'mx-4 my-3 space-y-1.5 border-l border-foreground/30 pl-3.5 text-[0.94em] leading-relaxed text-foreground/85',
    renderDivider: () => (
      <div className="text-muted-foreground/75 py-2 text-center font-serif text-sm">§</div>
    ),
    tocHeaderWrapperClass: 'mb-5 border-b-[3px] border-double border-foreground/25 pt-2 pb-3 text-left',
    tocBookTitleClass: 'text-muted-foreground text-[11px] tracking-[0.16em] uppercase',
    tocTitleClass: 'mt-1.5 text-2xl font-semibold tracking-tight text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 border-b border-foreground/20 pt-2 pb-2 text-left',
    tocGroupHeaderClass:
      'text-foreground/80 mb-1.5 border-b border-foreground/15 pb-1 font-serif text-[12px] font-semibold tracking-[0.12em] uppercase',
    tocItemClass: 'flex w-full items-baseline justify-between gap-2 py-0.5 text-[15px] leading-snug',
  },
  renderHeader: ({ bookTitle, chapterTitle, pageIndex, isEvenPage, isToc }) => {
    const hideOnOpening = pageIndex === 0 && !isToc
    return (
      <header
        className={`text-muted-foreground/80 mb-5 flex shrink-0 items-center pb-1 font-serif text-[10px] tracking-[0.16em] uppercase ${
          isEvenPage ? 'justify-start' : 'justify-end'
        } ${hideOnOpening ? 'invisible' : ''}`}
      >
        <span className="max-w-full truncate">{isEvenPage ? bookTitle : chapterTitle}</span>
      </header>
    )
  },
  renderFooter: ({ pageNumber, isEvenPage }) => (
    <footer
      className={`text-muted-foreground/85 mt-5 flex shrink-0 border-t border-border/60 pt-1.5 font-serif text-[11px] tabular-nums ${
        isEvenPage ? 'justify-start' : 'justify-end'
      }`}
    >
      <span>{pageNumber}</span>
    </footer>
  ),
}
