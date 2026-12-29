import { pageFrame } from '../page-frame'
import type { PageTemplateSpec } from '../types'

/**
 * Template Padrão ("Editorial Clássico"):
 * Cabeçalho corrente acima, corpo literário serifado no centro, número da página abaixo.
 */
export const editorialClassicoSpec: PageTemplateSpec = {
  ...pageFrame('editorial-classico', {
    header: 'text-muted-foreground pb-1 type-running tracking-widest',
    footer: 'text-muted-foreground pt-1 font-serif type-running',
  }, 108, 68),
  category: 'fiction',
  name: 'Editorial Clássico (Padrão)',
  tagline: 'Equilibrado e atemporal',
  description:
    'Cabeçalho corrente centralizado com fio fino, títulos serifados centralizados e número entre travessões no rodapé.',
  styles: {
    h1: 'mt-1 mb-3 text-2xl font-semibold text-balance hyphens-none',
    h1DefaultAlign: 'text-center',
    h2: 'mt-2 mb-1.5 text-lg font-medium italic text-balance hyphens-none',
    h2DefaultAlign: 'text-center',
    h3: 'mt-1.5 mb-1 text-base font-medium text-balance hyphens-none',
    h3DefaultAlign: 'text-center',
    h4: 'mt-2 mb-1 text-sm font-semibold tracking-wide text-balance hyphens-none',
    h4DefaultAlign: 'text-left',
    blockquote: 'text-muted-foreground border-border my-3 space-y-1.5 border-l-2 pl-3.5 italic',
    renderDivider: () => (
      <div className="text-muted-foreground py-2 text-center text-sm tracking-[0.5em]">* * *</div>
    ),
    tocHeaderWrapperClass: 'mb-5 border-b pt-2 pb-3.5 text-center',
    tocBookTitleClass: 'text-muted-foreground text-xs tracking-widest uppercase',
    tocTitleClass: 'mt-2 text-2xl font-semibold text-balance hyphens-none',
    tocContinuedHeaderClass: 'mb-5 border-b pt-2 pb-2.5 text-center',
    tocGroupHeaderClass:
      'text-muted-foreground mb-1.5 border-b pb-1 font-sans text-xs font-semibold tracking-wider uppercase',
    tocItemClass: 'type-body leading-snug',
  },
}
