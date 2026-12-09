import type { PageTemplateSpec } from '../types'

/**
 * Template "Moderno / Não-Ficção":
 * Ideal para guias, ensaios, livros técnicos, psicologia e obras práticas com tabelas e listas.
 * Títulos alinhados à esquerda com hierarquia nítida, citações em destaque suave e rodapé espelhado (verso/reto).
 */
export const modernoNaoFiccaoSpec: PageTemplateSpec = {
  id: 'moderno-nao-ficcao',
  category: 'nonfiction',
  name: 'Moderno · Não-Ficção',
  tagline: 'Guias, ensaios e obras práticas',
  description:
    'Títulos alinhados à esquerda com fio de destaque, citações em bloco suave e cabeçalho/rodapé assimétricos em verso e reto.',
  geometry: {
    pagePaddingClass: 'px-[1.3cm] pt-[0.5cm] pb-[0.5cm]',
    measureWidthClass: 'w-[12.2cm]',
    tocFirstPageHeaderReservePx: 112,
    tocNextPageHeaderReservePx: 66,
  },
  styles: {
    h1: 'mt-1 mb-2 font-sans text-[21px] font-bold tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-left',
    renderH1Ornament: () => <div className="bg-foreground/70 mb-3 h-[2px] w-10 rounded-full" />,
    h2: 'mt-3 mb-1.5 font-sans text-[15.5px] font-semibold tracking-tight text-balance hyphens-none',
    h2DefaultAlign: 'text-left',
    h3: 'mt-2 mb-1 font-sans text-[14px] font-semibold text-foreground/90 text-balance hyphens-none',
    h3DefaultAlign: 'text-left',
    h4: 'mt-2.5 mb-1 font-sans text-[11.5px] font-semibold tracking-[0.12em] uppercase text-muted-foreground text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote:
      'my-3 space-y-1.5 rounded-r-sm border-l-[3px] border-foreground/40 bg-foreground/[0.035] px-3.5 py-2.5 text-foreground/90 italic',
    renderDivider: () => (
      <div className="flex items-center justify-center py-2.5">
        <span className="bg-border h-px w-14" />
      </div>
    ),
    tocHeaderWrapperClass: 'mb-5 border-b border-foreground/20 pt-2 pb-3.5 text-left',
    tocBookTitleClass:
      'text-muted-foreground font-sans text-[10.5px] font-semibold tracking-[0.16em] uppercase',
    tocTitleClass: 'mt-1.5 font-sans text-2xl font-bold tracking-tight text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 border-b border-foreground/20 pt-2 pb-2 text-left',
    tocGroupHeaderClass:
      'text-foreground/80 mb-1.5 border-b border-foreground/15 pb-1 font-sans text-[11px] font-bold tracking-[0.14em] uppercase',
    tocItemClass: 'flex w-full items-baseline justify-between gap-2 py-0.5 text-[14.5px] leading-snug',
  },
  renderHeader: ({ bookTitle, chapterTitle, isEvenPage }) => (
    <header className="text-muted-foreground border-border/70 mb-5 flex shrink-0 items-center justify-between gap-4 border-b pb-1.5 font-sans text-[10px] tracking-[0.12em] uppercase">
      {isEvenPage ? (
        <>
          <span className="truncate font-semibold text-foreground/75">{bookTitle}</span>
          <span className="truncate opacity-70">{chapterTitle}</span>
        </>
      ) : (
        <>
          <span className="truncate opacity-70">{bookTitle}</span>
          <span className="truncate font-semibold text-foreground/75">{chapterTitle}</span>
        </>
      )}
    </header>
  ),
  renderFooter: ({ bookTitle, pageNumber, isEvenPage }) => (
    <footer className="text-muted-foreground border-border/70 mt-5 flex shrink-0 items-center justify-between border-t pt-1.5 font-sans text-[10.5px]">
      {isEvenPage ? (
        <>
          <span className="font-semibold text-foreground/85 tabular-nums">{pageNumber}</span>
          <span className="truncate opacity-65">{bookTitle}</span>
        </>
      ) : (
        <>
          <span className="truncate opacity-65">{bookTitle}</span>
          <span className="font-semibold text-foreground/85 tabular-nums">{pageNumber}</span>
        </>
      )}
    </footer>
  ),
}
