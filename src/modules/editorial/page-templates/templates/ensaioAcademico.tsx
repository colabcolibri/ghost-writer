import { pageFrame } from '../page-frame'
import type { PageTemplateSpec } from '../types'

/**
 * Template "Ensaio · Referência Editorial" (Não-Ficção):
 * Inspirado em editoras universitárias e obras de referência (filosofia, psicologia, história, sociologia).
 * Tipografia integralmente serifada e sóbria, fio duplo sob h1, citações acadêmicas recuadas e símbolo §.
 */
export const ensaioAcademicoSpec: PageTemplateSpec = {
  ...pageFrame('ensaio-academico', {
    header: 'text-muted-foreground/80 pb-1 font-serif type-folio tracking-[0.16em]',
    footer: 'text-muted-foreground/85 border-border/60 pt-1.5 font-serif type-running tabular-nums',
  }, 114, 66),
  category: 'nonfiction',
  name: 'Ensaio · Referência Editorial',
  tagline: 'Ensaios, psicologia e obras de referência',
  description:
    'Sobriedade serifada de editora universitária, fio duplo sob o título, citações recuadas e cabeçalho corrente em verso/reto.',
  styles: {
    h1: 'mt-1 mb-3 border-b-[3px] border-double border-foreground/30 pb-2 type-title-large font-semibold tracking-tight leading-snug text-balance hyphens-none',
    h1DefaultAlign: 'text-left',
    h2: 'mt-3 mb-1.5 type-small font-semibold tracking-[0.1em] uppercase text-foreground/90 text-balance hyphens-none',
    h2DefaultAlign: 'text-left',
    h3: 'mt-2 mb-1 type-body-large font-medium italic text-foreground/90 text-balance hyphens-none',
    h3DefaultAlign: 'text-left',
    h4: 'mt-2 mb-1 type-subhead font-semibold text-foreground/85 text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote:
      'mx-4 my-3 space-y-1.5 border-l border-foreground/30 pl-3.5 type-aside leading-relaxed text-foreground/85',
    renderDivider: () => (
      <div className="text-muted-foreground/75 py-2 text-center font-serif text-sm">§</div>
    ),
    tocHeaderWrapperClass: 'mb-5 border-b-[3px] border-double border-foreground/25 pt-2 pb-3 text-left',
    tocBookTitleClass: 'text-muted-foreground type-running tracking-[0.16em] uppercase',
    tocTitleClass: 'mt-1.5 text-2xl font-semibold tracking-tight text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 border-b border-foreground/20 pt-2 pb-2 text-left',
    tocGroupHeaderClass:
      'text-foreground/80 mb-1.5 border-b border-foreground/15 pb-1 font-serif type-caption font-semibold tracking-[0.12em] uppercase',
    tocItemClass: 'type-body leading-snug',
  },
}
