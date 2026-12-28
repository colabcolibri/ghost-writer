import type { PageTemplateSpec } from '../types'

/**
 * Template "Literário / Edição Clássica":
 * Inspirado na tipografia tradicional de romances e edições literárias de luxo:
 * margens generosas, cabeçalho corrente sem fio que alterna livro/capítulo e some na abertura do capítulo,
 * ornamento discreto sob o título principal, citações recuadas sem borda pesada e fólio limpo no rodapé.
 */
export const literarioEleganteSpec: PageTemplateSpec = {
  id: 'literario-elegante',
  category: 'fiction',
  name: 'Literário · Edição Clássica',
  tagline: 'Romances, contos e memórias',
  description:
    'Margens generosas, cabeçalho sem fio alternado (omitido na abertura do capítulo), ornamento discreto e numeração limpa.',
  geometry: {
    pagePaddingClass: 'px-[1.5cm] pt-[0.55cm] pb-[0.55cm]',
    measureWidthClass: 'w-[11.8cm]',
    tocFirstPageHeaderReservePx: 116,
    tocNextPageHeaderReservePx: 68,
  },
  styles: {
    h1: 'mt-3 mb-2 type-display-large font-normal tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-center',
    renderH1Ornament: () => (
      <div className="text-muted-foreground/75 mb-4 text-center type-running tracking-[0.4em]">
        ✦
      </div>
    ),
    h2: 'mt-3 mb-1.5 type-heading font-medium tracking-[0.14em] uppercase text-foreground/85 text-balance hyphens-none',
    h2DefaultAlign: 'text-center',
    h3: 'mt-2 mb-1 type-body-large font-normal italic text-foreground/90 text-balance hyphens-none',
    h3DefaultAlign: 'text-center',
    h4: 'mt-2 mb-1 type-subhead font-medium italic text-foreground/85 text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote: 'text-foreground/85 mx-5 my-3 space-y-1.5 italic',
    renderDivider: () => (
      <div className="text-muted-foreground/80 py-2.5 text-center type-running tracking-[0.65em]">
        ✦ ✦ ✦
      </div>
    ),
    tocHeaderWrapperClass: 'mb-6 pt-3 pb-3 text-center',
    tocBookTitleClass: 'text-muted-foreground type-running italic tracking-wider',
    tocTitleClass: 'mt-1.5 text-2xl font-normal tracking-wide text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 pt-2 pb-2 text-center',
    tocGroupHeaderClass:
      'text-muted-foreground mb-2 pb-1 text-center font-serif type-caption italic tracking-[0.14em] uppercase',
    tocItemClass: 'type-body leading-snug',
  },
  renderHeader: ({ bookTitle, chapterTitle, pageIndex, isEvenPage, isToc }) => {
    const hideOnOpening = pageIndex === 0 && !isToc
    return (
      <header
        className={`text-muted-foreground/80 mb-5 flex shrink-0 items-center justify-center pb-1 font-serif type-running ${
          hideOnOpening ? 'invisible' : ''
        }`}
      >
        <span className={isEvenPage ? 'truncate italic tracking-wide' : 'truncate tracking-[0.14em] uppercase type-folio'}>
          {isEvenPage ? bookTitle : chapterTitle}
        </span>
      </header>
    )
  },
  renderFooter: ({ pageNumber }) => (
    <footer className="text-muted-foreground/85 mt-5 shrink-0 pt-1 text-center font-serif type-running-large tabular-nums">
      {pageNumber}
    </footer>
  ),
}
