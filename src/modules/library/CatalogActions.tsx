import { useState } from 'react'
import { Layers, Trash2 } from 'lucide-react'
import { AppConfirmDialog, Button } from '@/components'
import type { CharacterProfile } from '@/types/book'
import type { UpdateCatalog } from '@/lib/catalog-repository'
import { useI18n } from '@/i18n'

export function CatalogActions({
  entry,
  collectionId,
  update,
  removed,
}: {
  entry: CharacterProfile
  collectionId?: string
  update: UpdateCatalog
  removed?: () => void
}) {
  const { locale, t } = useI18n()
  const en = locale === 'en'
  // Capture the exact card and revision the author saw before opening the dialog.
  const [pending, ask] = useState<{ entry: CharacterProfile; share: boolean }>()
  const [error, warn] = useState('')
  const share = en ? 'Move to collection' : 'Mover para a coleção'
  const shared = pending?.entry.scope === 'collection'
  const remove = t('common.delete')
  async function confirm() {
    if (!pending) return
    const { entry, share } = pending
    const key = { id: entry.id, expectedRevision: entry.catalogRevision }
    warn('')
    try {
      if (share && collectionId) await update({ action: 'share', collectionId, ...key })
      else if (!share) {
        await update({ action: 'delete', scope: entry.scope ?? 'book', ...key })
        removed?.()
      }
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <>
      {collectionId && entry.scope !== 'collection' && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={share + ' · ' + entry.name}
          onClick={() => ask({ entry, share: true })}
        >
          <Layers />
          {share}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-destructive size-8"
        title={remove}
        aria-label={remove + ' · ' + entry.name}
        onClick={() => ask({ entry, share: false })}
      >
        <Trash2 />
      </Button>
      {error && (
        <p role="alert" className="basis-full text-xs text-destructive">
          {error}
        </p>
      )}
      {pending && (
        <AppConfirmDialog
          open
          destructive={!pending.share}
          onOpenChange={(v) => {
            if (!v) ask(undefined)
          }}
          confirmLabel={pending.share ? share : remove}
          onConfirm={confirm}
          title={
            pending.share
              ? share + '?'
              : shared
                ? en
                  ? 'Delete from the entire collection?'
                  : 'Excluir de toda a coleção?'
                : en
                  ? 'Delete this entry?'
                  : 'Excluir esta ficha?'
          }
          description={
            pending.share
              ? en
                ? 'All volumes will share this entry and future edits. Its reference images will be copied. Chapter links stay with the original book.'
                : 'Todos os volumes usarão a mesma ficha e acompanharão as edições. As imagens de referência serão copiadas. O capítulo de apresentação continuará vinculado ao livro de origem.'
              : shared
                ? en
                  ? 'All volumes will lose this shared entry. Check references in scenes and illustrations first.'
                  : 'Todos os volumes perderão esta ficha compartilhada. Confira antes os vínculos com cenas e ilustrações.'
                : en
                  ? 'This removes the local entry. A shared entry with the same ID will become visible again.'
                  : 'A ficha local será excluída. Se houver uma ficha da coleção com o mesmo ID, ela voltará a aparecer.'
          }
        >
          <p className="font-medium break-words">{pending.entry.name}</p>
        </AppConfirmDialog>
      )}
    </>
  )
}
