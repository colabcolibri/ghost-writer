import type { PageTemplateSpec } from '../types'

/**
 * Template "Romance · Edição de Bolso" (Ficção):
 * Aconchegante e fluido para romances, fantasia, aventura e narrativa longa.
 * Margens otimizadas para leitura contínua, cabeçalho em itálico com micro-fio,
 * ornamento clássico sob o título do capítulo e fólio no canto externo (verso/reto).
 */
export const pocketRomanceSpec: PageTemplateSpec = {
  id: 'pocket-romance',
  category: 'fiction',
  name: 'Romance · Edição de Bolso',
  tagline: 'Fantasia, aventura e narrativa longa',
  description:
    'Mancha gráfica aconchegante, cabeçalho em itálico omitido na abertura, ornamento clássico sob o título e numeração externa.',
  geometry: {
    pagePaddingClass: 'px-[1.25cm] pt-[0.45cm] pb-[0.45cm]',
    measureWidthClass: 'w-[12.3cm]',
    tocFirstPageHeaderReservePx: 112,
    tocNextPageHeaderReservePx: 66,
  },
  styles: {
    h1: 'mt-2 mb-1.5 text-[23px] font-semibold tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-center',
    renderH1Ornament: () => (
      <div className="text-muted-foreground/70 mb-3.5 flex items-center justify-center gap-2 text-[10px]">
        <span className="bg-border h-px w-8" />
        <span>◆</span>
        <span className="bg-border h-px w-8" />
      </div>
    ),
    h2: 'mt-2.5 mb-1.5 text-[17px] font-normal italic text-foreground/90 text-balance hyphens-none',
    h2DefaultAlign: 'text-center',
    h3: 'mt-2 mb-1 text-[15px] font-medium text-foreground/85 text-balance hyphens-none',
    h3DefaultAlign: 'text-center',
    h4: 'mt-2 mb-1 text-[13.5px] font-semibold text-foreground/85 text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote:
      'text-foreground/85 border-border/80 mx-3 my-3 space-y-1.5 border-l pl-3.5 italic',
    renderDivider: () => (
      <div className="text-muted-foreground/75 py-2 text-center text-xs tracking-[0.7em]">
        · · ·
      </div>
    ),
    tocHeaderWrapperClass: 'mb-5 pt-2 pb-3 text-center',
    tocBookTitleClass: 'text-muted-foreground text-xs italic tracking-wide',
    tocTitleClass: 'mt-1.5 text-2xl font-semibold text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 pt-2 pb-2 text-center',
    tocGroupHeaderClass:
      'text-muted-foreground mb-1.5 border-b border-border/60 pb-1 text-center font-serif text-xs font-semibold italic tracking-wider',
    tocItemClass: 'flex w-full items-baseline justify-between gap-2 py-0.5 text-[15px] leading-snug',
  },
  renderHeader: ({ bookTitle, chapterTitle, pageIndex, isEvenPage, isToc }) => {
    const hideOnOpening = pageIndex === 0 && !isToc
    return (
      <header
        className={`text-muted-foreground/80 mb-5 flex shrink-0 flex-col items-center gap-1 font-serif text-[11px] italic ${
          hideOnOpening ? 'invisible' : ''
        }`}
      >
        <span className="max-w-full truncate">{isEvenPage ? bookTitle : chapterTitle}</span>
        <span className="bg-border/70 h-px w-10" />
      </header>
    )
  },
  renderFooter: ({ pageNumber, isEvenPage }) => (
    <footer
      className={`text-muted-foreground/85 mt-5 flex shrink-0 pt-1 font-serif text-[11px] tabular-nums ${
        isEvenPage ? 'justify-start' : 'justify-end'
      }`}
    >
      <span>{pageNumber}</span>
    </footer>
  ),
}
