import type { PageTemplateSpec } from '../types'

/**
 * Template "Caderno Prático · Manual" (Não-Ficção):
 * Ideal para workbooks, livros de exercícios, apostilas, cursos e guias práticos com tabelas e fichas.
 * Subseções com barra lateral de destaque, caixas de reflexão/exercício com borda suave e cabeçalho limpo.
 */
export const cadernoPraticoSpec: PageTemplateSpec = {
  id: 'caderno-pratico',
  category: 'nonfiction',
  name: 'Caderno Prático · Manual',
  tagline: 'Workbooks, exercícios e guias aplicados',
  description:
    'Hierarquia didática com subtítulos em barra lateral, caixas emolduradas para reflexões/exercícios e rodapé prático.',
  geometry: {
    pagePaddingClass: 'px-[1.25cm] pt-[0.48cm] pb-[0.48cm]',
    measureWidthClass: 'w-[12.3cm]',
    tocFirstPageHeaderReservePx: 112,
    tocNextPageHeaderReservePx: 66,
  },
  styles: {
    h1: 'mt-1 mb-2.5 border-b border-foreground/25 pb-2 font-sans text-[20px] font-bold tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-left',
    h2: 'mt-3 mb-1.5 border-l-[3px] border-foreground/60 pl-2.5 font-sans text-[15px] font-semibold tracking-tight text-balance hyphens-none',
    h2DefaultAlign: 'text-left',
    h3: 'mt-2 mb-1 font-sans text-[13.5px] font-semibold text-foreground/90 text-balance hyphens-none',
    h3DefaultAlign: 'text-left',
    h4: 'mt-2.5 mb-1 inline-block rounded bg-foreground/[0.06] px-2 py-0.5 font-sans text-[11px] font-semibold tracking-[0.08em] uppercase text-foreground/85 text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote:
      'my-3 space-y-1.5 rounded-md border border-foreground/15 bg-foreground/[0.025] px-3.5 py-2.5 text-foreground/90',
    renderDivider: () => (
      <div className="py-2.5">
        <div className="border-border/80 border-t border-dashed" />
      </div>
    ),
    tocHeaderWrapperClass: 'mb-5 border-b-2 border-foreground/25 pt-2 pb-3 text-left',
    tocBookTitleClass:
      'text-muted-foreground font-sans text-[10px] font-semibold tracking-[0.14em] uppercase',
    tocTitleClass: 'mt-1 font-sans text-xl font-bold tracking-tight text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 border-b border-foreground/20 pt-2 pb-2 text-left',
    tocGroupHeaderClass:
      'text-foreground/85 mb-1.5 border-l-[3px] border-foreground/50 pl-2 font-sans text-[11px] font-bold tracking-[0.12em] uppercase',
    tocItemClass: 'flex w-full items-baseline justify-between gap-2 py-0.5 text-[14.5px] leading-snug',
  },
  renderHeader: ({ chapterTitle }) => (
    <header className="text-muted-foreground border-border mb-5 flex shrink-0 items-center justify-between border-b pb-1.5 font-sans text-[10px] font-medium tracking-[0.1em] uppercase">
      <span className="truncate">{chapterTitle}</span>
    </header>
  ),
  renderFooter: ({ bookTitle, pageNumber, isEvenPage }) => (
    <footer className="text-muted-foreground border-border/80 mt-5 flex shrink-0 items-center justify-between border-t pt-1.5 font-sans text-[10px]">
      {isEvenPage ? (
        <>
          <span className="rounded bg-foreground/[0.07] px-1.5 py-0.5 font-semibold text-foreground/85 tabular-nums">
            {pageNumber}
          </span>
          <span className="truncate tracking-wider uppercase opacity-65">{bookTitle}</span>
        </>
      ) : (
        <>
          <span className="truncate tracking-wider uppercase opacity-65">{bookTitle}</span>
          <span className="rounded bg-foreground/[0.07] px-1.5 py-0.5 font-semibold text-foreground/85 tabular-nums">
            {pageNumber}
          </span>
        </>
      )}
    </footer>
  ),
}
