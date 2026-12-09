import { useEffect, useState } from 'react'
import {
  AppDialog,
  AppReferencePicker,
  Button,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { createId } from '@/lib/utils'
import type { BookAsset, CharacterProfile } from '@/types/book'

const CHARACTER_COLORS = [
  '#8c3b2b',
  '#2f6690',
  '#2d6a4f',
  '#7b4b94',
  '#b5651d',
  '#a4133c',
  '#4a5759',
]

interface CharacterEditorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  character: CharacterProfile | null
  availableRefs: BookAsset[]
  defaultColorIndex: number
  onSave: (saved: CharacterProfile, isEdit: boolean) => Promise<void>
}

export function CharacterEditorDialog({
  open,
  onOpenChange,
  character,
  availableRefs,
  defaultColorIndex,
  onSave,
}: CharacterEditorDialogProps) {
  const { t } = useI18n()
  const [tab, setTab] = useState<'identity' | 'story' | 'voice'>('identity')

  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [aliases, setAliases] = useState('')
  const [excludeContexts, setExcludeContexts] = useState('')
  const [color, setColor] = useState(CHARACTER_COLORS[0])
  const [summary, setSummary] = useState('')

  const [backstory, setBackstory] = useState('')
  const [motivations, setMotivations] = useState('')
  const [arc, setArc] = useState('')
  const [relationships, setRelationships] = useState('')

  const [traits, setTraits] = useState('')
  const [voiceNotes, setVoiceNotes] = useState('')
  const [visualStyle, setVisualStyle] = useState('')
  const [notes, setNotes] = useState('')
  const [avatarImage, setAvatarImage] = useState('')
  const [refImages, setRefImages] = useState<string[]>([])

  useEffect(() => {
    if (!open) return
    setTab('identity')
    if (character) {
      setName(character.name)
      setRole(character.role)
      setAliases(character.aliases.join(', '))
      setExcludeContexts((character.excludeContexts || []).join(', '))
      setColor(character.color)
      setSummary(character.summary)
      setBackstory(character.backstory || '')
      setMotivations(character.motivations || '')
      setArc(character.arc || '')
      setRelationships(character.relationships || '')
      setTraits(character.traits || '')
      setVoiceNotes(character.voiceNotes || '')
      setVisualStyle(character.visualStyle || '')
      setNotes(character.notes || '')
      setAvatarImage(character.avatarImage || '')
      setRefImages(character.referenceImages || [])
    } else {
      setName('')
      setRole('')
      setAliases('')
      setExcludeContexts('')
      setColor(CHARACTER_COLORS[defaultColorIndex % CHARACTER_COLORS.length])
      setSummary('')
      setBackstory('')
      setMotivations('')
      setArc('')
      setRelationships('')
      setTraits('')
      setVoiceNotes('')
      setVisualStyle('')
      setNotes('')
      setAvatarImage('')
      setRefImages([])
    }
  }, [open, character, defaultColorIndex])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return

    const parsedAliases = aliases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const parsedExclude = excludeContexts
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const payload: CharacterProfile = {
      ...(character || {
        id: createId('char'),
        caseSensitive: true,
      }),
      name: name.trim(),
      role: role.trim(),
      aliases: parsedAliases,
      excludeContexts: parsedExclude,
      color,
      summary: summary.trim(),
      backstory: backstory.trim(),
      motivations: motivations.trim(),
      arc: arc.trim(),
      relationships: relationships.trim(),
      traits: traits.trim(),
      voiceNotes: voiceNotes.trim(),
      visualStyle: visualStyle.trim(),
      notes: notes.trim(),
      avatarImage: avatarImage || undefined,
      referenceImages: refImages,
    }

    await onSave(payload, Boolean(character))
    onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={character ? t('inspector.editCharTitle') : t('inspector.newCharTitle')}
      description={t('inspector.charDossierDesc')}
      maxWidthClass="sm:max-w-3xl"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="char-form" disabled={!name.trim()}>
            {character ? t('common.saveChanges') : t('inspector.createChar')}
          </Button>
        </>
      }
    >
      <form id="char-form" onSubmit={handleSubmit} className="space-y-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="identity" className="text-xs">
              {t('inspector.charTabIdentity')}
            </TabsTrigger>
            <TabsTrigger value="story" className="text-xs">
              {t('inspector.charTabStory')}
            </TabsTrigger>
            <TabsTrigger value="voice" className="text-xs">
              {t('inspector.charTabVoiceVisual')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="identity" className="mt-4 space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="char-name">{t('inspector.charNameLabel')}</Label>
                <Input
                  id="char-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Eco"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="char-role">{t('inspector.charRoleLabel')}</Label>
                <Input
                  id="char-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Ex: O Guardião"
                />
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="char-aliases">{t('inspector.charAliasesLabel')}</Label>
                <Input
                  id="char-aliases"
                  value={aliases}
                  onChange={(e) => setAliases(e.target.value)}
                  placeholder="Ex: Guardião, O Guardião"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="char-exclude">{t('inspector.charExcludeLabel')}</Label>
                <Input
                  id="char-exclude"
                  value={excludeContexts}
                  onChange={(e) => setExcludeContexts(e.target.value)}
                  placeholder="Ex: rio Nilo, Eco do Vale"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t('inspector.charColorLabel')}</Label>
              <div className="flex flex-wrap items-center gap-2.5">
                {CHARACTER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className="size-6 cursor-pointer rounded-full border-2 transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c,
                      borderColor: color === c ? 'currentColor' : 'transparent',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="char-summary">{t('inspector.charSummaryLabel')}</Label>
              <Textarea
                id="char-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t('inspector.charSummaryPh')}
                rows={4}
              />
            </div>
          </TabsContent>

          <TabsContent value="story" className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="char-backstory">{t('inspector.charBackstoryLabel')}</Label>
                <Textarea
                  id="char-backstory"
                  value={backstory}
                  onChange={(e) => setBackstory(e.target.value)}
                  placeholder={t('inspector.charBackstoryPh')}
                  rows={5}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-motivations">{t('inspector.charMotivationsLabel')}</Label>
                <Textarea
                  id="char-motivations"
                  value={motivations}
                  onChange={(e) => setMotivations(e.target.value)}
                  placeholder={t('inspector.charMotivationsPh')}
                  rows={5}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-arc">{t('inspector.charArcLabel')}</Label>
                <Textarea
                  id="char-arc"
                  value={arc}
                  onChange={(e) => setArc(e.target.value)}
                  placeholder={t('inspector.charArcPh')}
                  rows={4}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-relationships">{t('inspector.charRelationshipsLabel')}</Label>
                <Textarea
                  id="char-relationships"
                  value={relationships}
                  onChange={(e) => setRelationships(e.target.value)}
                  placeholder={t('inspector.charRelationshipsPh')}
                  rows={4}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="voice" className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="char-traits">{t('inspector.charTraitsLabel')}</Label>
                <Textarea
                  id="char-traits"
                  value={traits}
                  onChange={(e) => setTraits(e.target.value)}
                  placeholder={t('inspector.charTraitsPh')}
                  rows={3}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-voice">{t('inspector.charVoiceLabel')}</Label>
                <Textarea
                  id="char-voice"
                  value={voiceNotes}
                  onChange={(e) => setVoiceNotes(e.target.value)}
                  placeholder={t('inspector.charVoicePh')}
                  rows={3}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-visual">{t('inspector.charVisualLabel')}</Label>
                <Textarea
                  id="char-visual"
                  value={visualStyle}
                  onChange={(e) => setVisualStyle(e.target.value)}
                  placeholder={t('inspector.charVisualPh')}
                  rows={3}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-notes">{t('inspector.charNotesLabel')}</Label>
                <Textarea
                  id="char-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('inspector.charNotesPh')}
                  rows={3}
                />
              </div>
            </div>

            {availableRefs.length > 0 && (
              <div className="space-y-4 border-t pt-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Label>{t('inspector.charAvatarLabel')}</Label>
                      <p className="text-muted-foreground text-xs">
                        {t('inspector.charAvatarHint')}
                      </p>
                    </div>
                    {avatarImage && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => setAvatarImage('')}
                      >
                        {t('inspector.charAvatarClear')}
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableRefs.map((ref) => {
                      const selected = avatarImage === ref.name
                      return (
                        <button
                          key={ref.name}
                          type="button"
                          onClick={() => setAvatarImage(selected ? '' : ref.name)}
                          className={`group relative overflow-hidden rounded-lg border transition-all cursor-pointer ${
                            selected
                              ? 'border-primary ring-2 ring-primary/30'
                              : 'border-border hover:border-primary/50'
                          }`}
                          title={ref.name}
                        >
                          <img
                            src={ref.url}
                            alt={ref.name}
                            className="aspect-[3/4] h-16 w-12 object-cover"
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 border-t pt-3">
                  <Label>{t('inspector.charRefsLabel')}</Label>
                  <AppReferencePicker
                    references={availableRefs}
                    selectedNames={refImages}
                    onChange={setRefImages}
                  />
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </form>
    </AppDialog>
  )
}
