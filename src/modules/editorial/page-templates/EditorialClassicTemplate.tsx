import { EditorialPageEngine } from './EditorialPageEngine'
import { editorialClassicoSpec } from './templates/editorialClassico'
import type { PageTemplateProps } from './types'

/**
 * Compatibility wrapper for the default "Editorial Clássico" template.
 */
export function EditorialClassicTemplate(props: PageTemplateProps) {
  return <EditorialPageEngine {...props} spec={editorialClassicoSpec} />
}
