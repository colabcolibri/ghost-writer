import { characterImages, referenceAsset } from '@/lib/character-images'
import { useCharacterReferences } from '@/hooks/use-character-references'
import { useEffect, useState } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { AppImageLightbox, Button, Input } from '@/components'
import { useI18n } from '@/i18n'
import type { BookAsset, CharacterProfile } from '@/types/book'
import { catalogRequest, saveEntry, type UpdateCatalog } from '@/lib/catalog-repository'
import type { CollectionSummary } from '@/lib/collection-repository'
import { ConceptEditorDialog } from '../concepts/ConceptEditorDialog'
import { CharacterEditorDialog } from '../inspector/CharacterEditorDialog'
import { CatalogActions } from './CatalogActions'
import { useLiveSync } from '@/hooks/use-live-sync'

export function SharedCatalog({
  collection,
  refresh,
}: {
  collection: CollectionSummary
  refresh: () => void
}) {
  const { locale, t } = useI18n()
  const en = locale === 'en'
  const fiction = collection.bookKind !== 'nonfiction'
  const [entries, show] = useState<CharacterProfile[]>()
  const [query, filter] = useState('')
  const [error, warn] = useState('')
  const [editing, edit] = useState<CharacterProfile | null>()
  const [revision, reload] = useState(0)
  useLiveSync(['characters', 'history'], () => reload((v) => v + 1))
  const collectionId = collection.id
  const [lightbox, preview] = useState<BookAsset>()
  const { shared } = useCharacterReferences(undefined, fiction ? collectionId : undefined)
  useEffect(() => {
    let live = true
    catalogRequest({ collectionId })
      .then((data) => {
        if (live) {
          show(data)
          warn('')
        }
      })
      .catch((e) => {
        if (live) warn(e.message)
      })
    return () => {
      live = false
    }
  }, [collectionId, revision])
  const update: UpdateCatalog = async (op) => {
    const next = await catalogRequest({ collectionId }, op)
    show(next)
    filter('')
    refresh()
  }
  const matches = entries?.filter((item) =>
    [item.name, item.role, ...item.aliases]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const editor = {
    open: editing !== undefined,
    onOpenChange: (v: boolean) => {
      if (!v) edit(undefined)
    },
    chapters: [],
    defaultColorIndex: entries?.length ?? 0,
    onSave: (entry: CharacterProfile) => update(saveEntry({ ...entry, scope: 'collection' })),
  }
  return (
    <section className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        {en
          ? 'Shared entries are saved immediately. To share an existing entry, open it in the volume and choose Move to collection.'
          : 'As fichas compartilhadas são salvas imediatamente. Para compartilhar uma ficha existente, abra o volume e escolha Mover para a coleção.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Input
          type="search"
          className="min-w-32 flex-1"
          value={query}
          onChange={(e) => filter(e.target.value)}
          placeholder={en ? 'Find by name or alias' : 'Buscar por nome ou apelido'}
        />
        <Button size="sm" disabled={!entries} onClick={() => edit(null)}>
          <Plus />
          {fiction
            ? en
              ? 'New character'
              : 'Novo personagem'
            : en
              ? 'New concept'
              : 'Novo conceito'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {matches?.length === 0 && (
        <p>
          {query
            ? en
              ? 'No matches.'
              : 'Nenhum resultado.'
            : en
              ? 'No shared entries yet.'
              : 'Ainda não há fichas compartilhadas.'}
        </p>
      )}
      {matches?.map((c) => (
        <article key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
          <div className="min-w-0 flex-1 break-words">
            <p className="font-medium">{c.name}</p>
            {fiction && characterImages(c).length > 0 && (
              <div className="my-2 flex flex-wrap gap-2">
                {characterImages(c).map((name) => {
                  const image = referenceAsset({ collectionId }, name)
                  return (
                    <button
                      type="button"
                      key={name}
                      title={name}
                      className="cursor-zoom-in"
                      onClick={() => preview(image)}
                    >
                      <img
                        src={image.url}
                        alt={name}
                        loading="lazy"
                        className="size-14 rounded-lg border object-cover"
                      />
                    </button>
                  )
                })}
              </div>
            )}
            <p className="line-clamp-2 text-muted-foreground">
              {c.role || c.definition || c.summary}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            aria-label={t('common.edit') + ' · ' + c.name}
            onClick={() => edit(c)}
          >
            <Pencil />
            {t('common.edit')}
          </Button>
          <CatalogActions entry={c} update={update} />
        </article>
      ))}
      <AppImageLightbox
        open={!!lightbox}
        onClose={() => preview(undefined)}
        title={lightbox?.name || t('inspector.castRefLightboxTitle')}
        imageUrl={lightbox?.url}
        alt={lightbox?.name}
      />
      {editing !== undefined &&
        (fiction ? (
          <CharacterEditorDialog {...editor} character={editing} availableRefs={shared} />
        ) : (
          <ConceptEditorDialog {...editor} concept={editing} />
        ))}
    </section>
  )
}
