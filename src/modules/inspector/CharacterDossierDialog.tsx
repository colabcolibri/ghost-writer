import { characterImages, characterTarget, referenceAsset } from '@/lib/character-images'
import { useState } from 'react'
import { Layers, Pencil } from 'lucide-react'
import {
  AppDialog,
  AppImageLightbox,
  Badge,
  Button,
} from '@/components'
import { useI18n } from '@/i18n'
import { formatProfileTextField } from '@/lib/book-kind-modules'
import type { BookAsset, CharacterProfile } from '@/types/book'

interface CharacterDossierDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookId: string
  collectionId?: string
  character: CharacterProfile | null
  onEdit?: (character: CharacterProfile) => void
}

function DossierBlock({ label, value }: { label: string; value?: unknown }) {
  const text = formatProfileTextField(value)
  if (!text) return null
  return (
    <div className="bg-surface/50 space-y-1 rounded-xl border p-3.5">
      <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
        {label}
      </p>
      <p className="text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
        {text}
      </p>
    </div>
  )
}

export function CharacterDossierDialog({
  open,
  onOpenChange,
  bookId,
  collectionId,
  character,
  onEdit,
}: CharacterDossierDialogProps) {
  const { t } = useI18n()
  const [lightbox, setLightbox] = useState<BookAsset | null>(null)

  if (!character) return null

  const images = characterImages(character)
  const target = characterTarget(character, bookId, collectionId)
  const hasStory = Boolean(
    formatProfileTextField(character.backstory) ||
      formatProfileTextField(character.motivations) ||
      formatProfileTextField(character.arc) ||
      formatProfileTextField(character.relationships),
  )
  const hasVoiceVisual = Boolean(
    formatProfileTextField(character.traits) ||
      formatProfileTextField(character.physicalTraits) ||
      formatProfileTextField(character.quotes) ||
      formatProfileTextField(character.voiceNotes) ||
      formatProfileTextField(character.visualStyle) ||
      formatProfileTextField(character.notes) ||
      (images.length > 0),
  )

  return (
    <>
      <AppDialog
        open={open}
        onOpenChange={onOpenChange}
        title={character.name}
        description={character.role || t('inspector.charDossierDesc')}
        maxWidthClass="sm:max-w-3xl"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {onEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(character)
                  }}
                >
                  <Pencil className="size-3.5" />
                  {t('inspector.editDossierBtn')}
                </Button>
              )}
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.close')}
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          {/* Header summary */}
          <div className="bg-surface/60 space-y-2.5 rounded-xl border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="size-3.5 shrink-0 rounded-full"
                style={{ backgroundColor: character.color }}
              />
              {character.role && (
                <Badge variant="secondary" className="text-xs">
                  {character.role}
                </Badge>
              )}
              {character.scope === 'collection' && (
                <Badge variant="outline" className="gap-1 text-xs">
                  <Layers className="size-3" />
                  {t('inspector.collectionBadge')}
                </Badge>
              )}
              {(character.aliases || []).map((alias) => (
                <Badge key={alias} variant="outline" className="text-xs">
                  {alias}
                </Badge>
              ))}
            </div>

            {character.summary && (
              <p className="text-foreground/95 text-sm leading-relaxed">
                {character.summary}
              </p>
            )}
          </div>

          {!hasStory && !hasVoiceVisual && (
            <div className="bg-surface/30 rounded-xl border border-dashed p-5 text-center">
              <p className="text-muted-foreground text-xs leading-relaxed">
                {t('inspector.emptyDossierHint')}
              </p>
            </div>
          )}

          {hasStory && (
            <div className="space-y-2.5">
              <h4 className="font-serif text-base font-semibold">
                {t('inspector.charTabStory')}
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <DossierBlock
                  label={t('inspector.charBackstoryLabel')}
                  value={character.backstory}
                />
                <DossierBlock
                  label={t('inspector.charMotivationsLabel')}
                  value={character.motivations}
                />
                <DossierBlock
                  label={t('inspector.charArcLabel')}
                  value={character.arc}
                />
                <DossierBlock
                  label={t('inspector.charRelationshipsLabel')}
                  value={character.relationships}
                />
              </div>
            </div>
          )}

          {hasVoiceVisual && (
            <div className="space-y-2.5">
              <h4 className="font-serif text-base font-semibold">
                {t('inspector.charTabVoiceVisual')}
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <DossierBlock
                  label={t('inspector.charTraitsLabel')}
                  value={character.traits}
                />
                <DossierBlock
                  label={t('inspector.charPhysicalLabel')}
                  value={character.physicalTraits}
                />
                <DossierBlock
                  label={t('inspector.charQuotesLabel')}
                  value={character.quotes}
                />
                <DossierBlock
                  label={t('inspector.charVoiceLabel')}
                  value={character.voiceNotes}
                />
                <DossierBlock
                  label={t('inspector.charVisualLabel')}
                  value={character.visualStyle}
                />
                <DossierBlock
                  label={t('inspector.charNotesLabel')}
                  value={character.notes}
                />
              </div>

              {images.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                    {t('inspector.charRefsLabel')}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {images.map((fileName) => {
                      const url = referenceAsset(target, fileName).url
                      return (
                        <button
                          key={fileName}
                          type="button"
                          onClick={() => setLightbox({ name: fileName, url })}
                          className="bg-muted/40 hover:border-primary overflow-hidden rounded-xl border text-left transition-colors cursor-pointer"
                        >
                          <img
                            src={url}
                            alt={fileName}
                            className="h-28 w-full object-cover"
                          />
                          <p className="truncate px-2.5 py-1.5 text-xs">{fileName}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </AppDialog>

      <AppImageLightbox
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        title={lightbox?.name || character.name}
        description={t('inspector.charRefsLabel')}
        imageUrl={lightbox?.url}
        alt={lightbox?.name}
      />
    </>
  )
}
