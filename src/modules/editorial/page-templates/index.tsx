import type { PageTemplateId } from '@/types/book'
import { EditorialClassicTemplate } from './EditorialClassicTemplate'
import type { PageTemplateDefinition, PageTemplateProps } from './types'

export const DEFAULT_PAGE_TEMPLATE_ID: PageTemplateId = 'editorial-classico'

export const PAGE_TEMPLATES: Record<PageTemplateId, PageTemplateDefinition> = {
  'editorial-classico': {
    id: 'editorial-classico',
    name: 'Editorial Clássico (Padrão)',
    description: 'Cabeçalho corrente acima, prosa serifada justificada e número centralizado abaixo.',
    Component: EditorialClassicTemplate,
  },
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

export type { PageTemplateDefinition, PageTemplateProps, PreviewLayoutMode } from './types'
