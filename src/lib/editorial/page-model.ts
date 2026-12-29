import { GHOST_PAGE_FORMATS } from '@ghost/docs'
import { DEFAULT_EDITORIAL_RULES, type PageTemplateId } from '../../types/book.ts'

// Print adapters reserve one band per edge for the running title and folio.
// Browser pages measure the actual rendered header and footer instead.
export const printBodyInsetMm = 16
export const bookPage = GHOST_PAGE_FORMATS.A5
export const DEFAULT_PAGE_TEMPLATE_ID = 'editorial-classico'

interface Model {
  margin: number
  verticalMm: number
  header: 'center' | 'outer' | 'left'
  alternate: boolean
  italic: 'never' | 'even' | 'always'
  hideOpening: boolean
  rule: 'full' | 'short' | 'none'
  footer: 'center' | 'outer'
  footerRule: boolean
  folio: 'plain' | 'bold' | 'dashes'
}

const models: Record<PageTemplateId, Model> = {
  'editorial-classico': {
    margin: 13.5,
    verticalMm: 4.5,
    header: 'center',
    alternate: false,
    italic: 'never',
    hideOpening: false,
    rule: 'full',
    footer: 'center',
    footerRule: true,
    folio: 'dashes',
  },
  'literario-elegante': {
    margin: 15,
    verticalMm: 5.5,
    header: 'center',
    alternate: true,
    italic: 'even',
    hideOpening: true,
    rule: 'none',
    footer: 'center',
    footerRule: false,
    folio: 'plain',
  },
  'pocket-romance': {
    margin: 12.5,
    verticalMm: 4.5,
    header: 'center',
    alternate: true,
    italic: 'always',
    hideOpening: true,
    rule: 'short',
    footer: 'outer',
    footerRule: false,
    folio: 'plain',
  },
  'moderno-nao-ficcao': {
    margin: 13,
    verticalMm: 5,
    header: 'outer',
    alternate: true,
    italic: 'never',
    hideOpening: false,
    rule: 'full',
    footer: 'outer',
    footerRule: true,
    folio: 'bold',
  },
  'caderno-pratico': {
    margin: 12.5,
    verticalMm: 4.8,
    header: 'left',
    alternate: false,
    italic: 'never',
    hideOpening: false,
    rule: 'full',
    footer: 'outer',
    footerRule: true,
    folio: 'bold',
  },
  'ensaio-academico': {
    margin: 14,
    verticalMm: 5,
    header: 'outer',
    alternate: true,
    italic: 'never',
    hideOpening: true,
    rule: 'none',
    footer: 'outer',
    footerRule: true,
    folio: 'plain',
  },
}

export function printTemplate(id?: PageTemplateId) {
  const template =
    typeof id === 'string' && Object.hasOwn(models, id) ? id : DEFAULT_PAGE_TEMPLATE_ID
  const model = models[template]
  const widthMm = bookPage.widthCm * 10
  return {
    template,
    ...model,
    widthMm,
    heightMm: bookPage.heightCm * 10,
    textWidthMm: widthMm - 2 * model.margin,
  }
}

export interface PageChromeContext {
  bookTitle: string
  chapterTitle: string
  pageNumber: number
  pageIndex: number
  isToc?: boolean
  hideOpeningHeader?: boolean
}

export function pageChrome(id: PageTemplateId, ctx: PageChromeContext) {
  const model = models[id]
  const even = ctx.pageNumber % 2 === 0
  const outer = even ? 'left' : 'right'
  const hide = ctx.hideOpeningHeader ?? DEFAULT_EDITORIAL_RULES.hideOpeningHeader
  return {
    hidden: !ctx.isToc && ctx.pageIndex === 0 && (model.hideOpening || hide),
    title: model.alternate && even ? ctx.bookTitle : ctx.chapterTitle,
    italic: model.italic === 'always' || (even && model.italic === 'even'),
    headerAlign: model.header === 'outer' ? outer : model.header,
    headerRule: model.rule,
    footerAlign: model.footer === 'outer' ? outer : model.footer,
    footerRule: model.footerRule,
    bold: model.folio === 'bold',
    folio: model.folio === 'dashes' ? '— ' + ctx.pageNumber + ' —' : String(ctx.pageNumber),
  } as const
}
