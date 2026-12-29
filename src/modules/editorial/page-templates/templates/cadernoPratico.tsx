import { pageFrame } from '../page-frame'
import type { PageTemplateSpec } from '../types'

/**
 * Template "Caderno Prático · Manual" (Não-Ficção):
 * Ideal para workbooks, livros de exercícios, apostilas, cursos e guias práticos com tabelas e fichas.
 * Subseções com barra lateral de destaque, caixas de reflexão/exercício com borda suave e cabeçalho limpo.
 */
export const cadernoPraticoSpec: PageTemplateSpec = {
  ...pageFrame('caderno-pratico', {
    header: 'text-muted-foreground border-border pb-1.5 font-sans type-folio font-medium tracking-[0.1em]',
    footer: 'text-muted-foreground border-border/80 items-center pt-1.5 font-sans type-folio',
    number: 'rounded bg-foreground/[0.07] px-2 py-0.5 text-foreground/85 tabular-nums',
  }, 112, 66),
  category: 'nonfiction',
  name: 'Caderno Prático · Manual',
  tagline: 'Workbooks, exercícios e guias aplicados',
  description:
    'Hierarquia didática com subtítulos em barra lateral, caixas emolduradas para reflexões/exercícios e rodapé prático.',
  styles: {
    h1: 'mt-1 mb-2.5 border-b border-foreground/25 pb-2 font-sans type-title-small font-bold tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-left',
    h2: 'mt-3 mb-1.5 border-l-[3px] border-foreground/60 pl-2.5 font-sans type-body font-semibold tracking-tight text-balance hyphens-none',
    h2DefaultAlign: 'text-left',
    h3: 'mt-2 mb-1 font-sans type-subhead font-semibold text-foreground/90 text-balance hyphens-none',
    h3DefaultAlign: 'text-left',
    h4: 'mt-2.5 mb-1 inline-block rounded bg-foreground/[0.06] px-2 py-0.5 font-sans type-running font-semibold tracking-[0.08em] uppercase text-foreground/85 text-balance hyphens-none',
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
      'text-muted-foreground font-sans type-folio font-semibold tracking-[0.14em] uppercase',
    tocTitleClass: 'mt-1 font-sans text-xl font-bold tracking-tight text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 border-b border-foreground/20 pt-2 pb-2 text-left',
    tocGroupHeaderClass:
      'text-foreground/85 mb-1.5 border-l-[3px] border-foreground/50 pl-2 font-sans type-running font-bold tracking-[0.12em] uppercase',
    tocItemClass: 'type-small leading-snug',
  },
}
