import type { ReactNode } from 'react'
import { knowledgeRepository } from '@/lib/knowledge-repository'
import type { LibraryTarget } from '@/lib/library-target'
import type { KnowledgeSection, MaterialItem, MaterialTree } from '@/types/book'
import { MaterialTreeView } from './MaterialTreeView'
import { MaterialToggle } from './MaterialAccess'

export function KnowledgeTrees<T extends MaterialItem>({
  target,
  section,
  trees,
  items,
  volume,
  future,
  busy,
  filtering,
  update,
  children,
}: {
  target: LibraryTarget
  section: KnowledgeSection
  trees: MaterialTree[]
  items: T[]
  volume?: string
  future: boolean
  busy: boolean
  filtering: boolean
  update: (action: () => Promise<unknown>) => Promise<void>
  children: (item: T, move: ReactNode, toggle: ReactNode) => ReactNode
}) {
  const collection = typeof target !== 'string'
  const toggle = (file: MaterialItem) => (
    <MaterialToggle
      file={file}
      future={future}
      global={collection && !volume && !future}
      disabled={busy}
      update={(active) =>
        void update(() =>
          knowledgeRepository.setAccess(target, file, active, volume, future, section),
        )
      }
    />
  )
  return (
    <div className="space-y-3">
      {trees.map((tree) => (
        <MaterialTreeView
          key={tree.scope}
          tree={tree}
          files={items}
          editable={tree.scope === 'book' || collection}
          busy={busy}
          filtering={filtering}
          change={(action) =>
            void update(() => knowledgeRepository.layout(target, tree.scope, action, section))
          }
          toggle={toggle}
        >
          {(file, move) => children(file, move, toggle(file))}
        </MaterialTreeView>
      ))}
    </div>
  )
}
