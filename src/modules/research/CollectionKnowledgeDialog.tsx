import { useMemo, useState } from 'react'
import { AppDialog } from '@/components'
import { useI18n } from '@/i18n'
import type { CollectionSummary } from '@/lib/collection-repository'
import { KnowledgeWorkspace } from './KnowledgeWorkspace'

export default function CollectionKnowledgeDialog({
  collection,
  onClose,
}: {
  collection: CollectionSummary
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const [view, setView] = useState('materials')
  const target = useMemo(() => ({ collectionId: collection.id }), [collection.id])
  return (
    <AppDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={t('knowledge.tabLabel') + ' · ' + collection.title}
      description={
        locale === 'en'
          ? 'Choose which materials are available to each volume.'
          : 'Escolha quais materiais ficam disponíveis para cada volume.'
      }
      maxWidthClass="sm:max-w-4xl"
    >
      <KnowledgeWorkspace tomes={collection.tomes} target={target} view={view} change={setView} />
    </AppDialog>
  )
}
