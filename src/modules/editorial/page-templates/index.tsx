import { DEFAULT_PAGE_TEMPLATE_ID } from '@/lib/editorial/page-model'
import type { PageTemplateId } from '@/types/book'
import { EditorialPageEngine } from './EditorialPageEngine'
import { cadernoPraticoSpec } from './templates/cadernoPratico'
import { editorialClassicoSpec } from './templates/editorialClassico'
import { ensaioAcademicoSpec } from './templates/ensaioAcademico'
import { literarioEleganteSpec } from './templates/literarioElegante'
import { modernoNaoFiccaoSpec } from './templates/modernoNaoFiccao'
import { pocketRomanceSpec } from './templates/pocketRomance'
import type { PageTemplateDefinition, PageTemplateProps, PageTemplateSpec } from './types'

export { DEFAULT_PAGE_TEMPLATE_ID }

function createPageTemplate(spec: PageTemplateSpec): PageTemplateDefinition {
  const Component = (props: PageTemplateProps) => <EditorialPageEngine {...props} spec={spec} />
  Component.displayName = `EditorialTemplate(${spec.id})`
  return {
    ...spec,
    Component,
  }
}

/**
 * Central registry of all editorial page templates (3 fiction + 3 nonfiction).
 * Adding a new template only requires creating a `PageTemplateSpec` in `./templates/`
 * and adding it here (plus its ID in `PageTemplateId`).
 */
export const PAGE_TEMPLATES: Record<PageTemplateId, PageTemplateDefinition> = {
  // Ficção
  'editorial-classico': createPageTemplate(editorialClassicoSpec),
  'literario-elegante': createPageTemplate(literarioEleganteSpec),
  'pocket-romance': createPageTemplate(pocketRomanceSpec),
  // Não-Ficção
  'moderno-nao-ficcao': createPageTemplate(modernoNaoFiccaoSpec),
  'caderno-pratico': createPageTemplate(cadernoPraticoSpec),
  'ensaio-academico': createPageTemplate(ensaioAcademicoSpec),
}

export const PAGE_TEMPLATE_LIST: PageTemplateDefinition[] = Object.values(PAGE_TEMPLATES)

export function getPageTemplateSpec(templateId?: PageTemplateId): PageTemplateSpec {
  if (templateId && PAGE_TEMPLATES[templateId]) {
    return PAGE_TEMPLATES[templateId]
  }
  return PAGE_TEMPLATES[DEFAULT_PAGE_TEMPLATE_ID]
}

interface BookPageRendererProps extends PageTemplateProps {
  templateId?: PageTemplateId
}

export function BookPageRenderer({
  templateId = DEFAULT_PAGE_TEMPLATE_ID,
  ...props
}: BookPageRendererProps) {
  const definition = PAGE_TEMPLATES[templateId] || PAGE_TEMPLATES[DEFAULT_PAGE_TEMPLATE_ID]
  const TemplateComponent = definition.Component
  return <TemplateComponent {...props} />
}

export type {
  PageChromeContext,
  PageTemplateCategory,
  PageTemplateDefinition,
  PageTemplateGeometry,
  PageTemplateProps,
  PageTemplateSpec,
  PageTemplateStyles,
  PreviewLayoutMode,
} from './types'
