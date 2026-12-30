import { useEffect, useState } from 'react'
import {
  AppDialog,
  AppReferencePicker,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import {
  ENTITY_KIND_OPTIONS,
  formatProfileTextField,
  getBookKindModule,
  resolveEntityKind,
} from '@/lib/book-kind-modules'
import { createId } from '@ghost/ui/base'
import type {
  BookAsset,
  BookChapter,
  BookKind,
  CharacterProfile,
  EntityKind,
} from '@/types/book'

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
  bookKind?: BookKind
  chapters?: BookChapter[]
  onSave: (saved: CharacterProfile, isEdit: boolean) => Promise<void>
}

export function CharacterEditorDialog({
  open,
  onOpenChange,
  character,
  availableRefs,
  defaultColorIndex,
  bookKind = 'fiction',
  chapters = [],
  onSave,
}: CharacterEditorDialogProps) {
  const { t, locale } = useI18n()
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{if(open)setError('')},[open])
  const isEn = locale === 'en'
  const moduleSpec = getBookKindModule(bookKind)
  const isNonFiction = !moduleSpec.usesNarrativeDossier
  const [tab, setTab] = useState<'identity' | 'story' | 'voice'>('identity')

  const [entityKind, setEntityKind] = useState<EntityKind>(moduleSpec.defaultEntityKind)
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [aliases, setAliases] = useState('')
  const [excludeContexts, setExcludeContexts] = useState('')
  const [color, setColor] = useState(CHARACTER_COLORS[0])
  const [summary, setSummary] = useState('')

  // Fiction fields
  const [backstory, setBackstory] = useState('')
  const [motivations, setMotivations] = useState('')
  const [arc, setArc] = useState('')
  const [relationships, setRelationships] = useState('')
  const [traits, setTraits] = useState('')
  const [physicalTraits, setPhysicalTraits] = useState('')
  const [quotes, setQuotes] = useState('')
  const [voiceNotes, setVoiceNotes] = useState('')

  // Non-fiction fields
  const [definition, setDefinition] = useState('')
  const [applicationSteps, setApplicationSteps] = useState('')
  const [commonPitfalls, setCommonPitfalls] = useState('')
  const [introducedInChapterId, setIntroducedInChapterId] = useState('')

  const [visualStyle, setVisualStyle] = useState('')
  const [notes, setNotes] = useState('')
  const [avatarImage, setAvatarImage] = useState('')
  const [refImages, setRefImages] = useState<string[]>([])

  useEffect(() => {
    if (!open) return
    setTab('identity')
    if (character) {
      setEntityKind(resolveEntityKind(character, bookKind))
      setName(formatProfileTextField(character.name))
      setRole(formatProfileTextField(character.role))
      setAliases((character.aliases || []).join(', '))
      setExcludeContexts((character.excludeContexts || []).join(', '))
      setColor(character.color)
      setSummary(formatProfileTextField(character.summary))
      setBackstory(formatProfileTextField(character.backstory))
      setMotivations(formatProfileTextField(character.motivations))
      setArc(formatProfileTextField(character.arc))
      setRelationships(formatProfileTextField(character.relationships))
      setTraits(formatProfileTextField(character.traits))
      setPhysicalTraits(formatProfileTextField(character.physicalTraits))
      setQuotes(formatProfileTextField(character.quotes))
      setVoiceNotes(formatProfileTextField(character.voiceNotes))
      setDefinition(formatProfileTextField(character.definition))
      setApplicationSteps(formatProfileTextField(character.applicationSteps))
      setCommonPitfalls(formatProfileTextField(character.commonPitfalls))
      setIntroducedInChapterId(character.introducedInChapterId || '')
      setVisualStyle(formatProfileTextField(character.visualStyle))
      setNotes(formatProfileTextField(character.notes))
      setAvatarImage(character.avatarImage || '')
      setRefImages(character.referenceImages || [])
    } else {
      setEntityKind(moduleSpec.defaultEntityKind)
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
      setPhysicalTraits('')
      setQuotes('')
      setVoiceNotes('')
      setDefinition('')
      setApplicationSteps('')
      setCommonPitfalls('')
      setIntroducedInChapterId('')
      setVisualStyle('')
      setNotes('')
      setAvatarImage('')
      setRefImages([])
    }
  }, [open, character, defaultColorIndex, bookKind, moduleSpec.defaultEntityKind])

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
        id: createId(isNonFiction ? 'item' : 'char'),
        caseSensitive: true,
      }),
      entityKind,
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
      physicalTraits: physicalTraits.trim(),
      quotes: quotes.trim(),
      voiceNotes: voiceNotes.trim(),
      definition: definition.trim() || undefined,
      applicationSteps: applicationSteps.trim() || undefined,
      commonPitfalls: commonPitfalls.trim() || undefined,
      introducedInChapterId: introducedInChapterId || undefined,
      visualStyle: visualStyle.trim(),
      notes: notes.trim(),
      avatarImage: avatarImage || undefined,
      referenceImages: refImages,
    }

    setSaving(true)
    try{
      await onSave(payload, Boolean(character))
      onOpenChange(false)
    } catch(e) {setError(e instanceof Error?e.message:String(e))}
    finally{setSaving(false)}
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        isNonFiction
          ? character
            ? isEn
              ? 'Edit Concept / Practice / Case'
              : 'Editar Conceito / Prática / Caso'
            : isEn
              ? 'New Concept / Practice / Case'
              : 'Novo Conceito / Prática / Caso'
          : character
            ? t('inspector.editCharTitle')
            : t('inspector.newCharTitle')
      }
      description={
        isNonFiction
          ? isEn
            ? 'Define this item for conceptual tracking, logical progression checks, and text occurrences.'
            : 'Cadastre este item para acompanhar cobertura conceitual, pré-requisitos e aparições no texto.'
          : t('inspector.charDossierDesc')
      }
      maxWidthClass="sm:max-w-3xl"
      footer={
        <>
          {error && <p className="text-destructive mr-auto text-xs" role="alert">{error}</p>}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="char-form" disabled={saving || !name.trim()}>
            {character
              ? t('common.saveChanges')
              : isNonFiction
                ? isEn
                  ? 'Create item'
                  : 'Criar item'
                : t('inspector.createChar')}
          </Button>
        </>
      }
    >
      <form id="char-form" onSubmit={handleSubmit} className="space-y-4">
        {character?.scope==='collection' && <p className="rounded-lg bg-muted p-3 text-sm">{isEn?'Shared entry. Changes apply to the entire collection.':'Ficha compartilhada. As alterações valem para toda a coleção.'}</p>}
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className={`grid w-full ${isNonFiction ? 'grid-cols-2' : 'grid-cols-3'}`}>
            <TabsTrigger value="identity" className="text-xs">
              {isNonFiction
                ? isEn
                  ? 'Identity & Terms'
                  : 'Identidade & Termos'
                : t('inspector.charTabIdentity')}
            </TabsTrigger>
            <TabsTrigger value="story" className="text-xs">
              {isNonFiction
                ? isEn
                  ? 'Definition, Practice & References'
                  : 'Definição, Prática & Referências'
                : t('inspector.charTabStory')}
            </TabsTrigger>
            {!isNonFiction && (
              <TabsTrigger value="voice" className="text-xs">
                {t('inspector.charTabVoiceVisual')}
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="identity" className="mt-4 space-y-4">
            {isNonFiction && (
              <div className="space-y-1.5">
                <Label className="text-xs">{isEn ? 'Item type' : 'Tipo do item'}</Label>
                <div className="grid grid-cols-3 gap-2">
                  {moduleSpec.allowedEntityKinds.map((kindId) => {
                    const opt = ENTITY_KIND_OPTIONS[kindId]
                    const active = entityKind === kindId
                    return (
                      <button
                        key={kindId}
                        type="button"
                        onClick={() => setEntityKind(kindId)}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'border-primary bg-primary/10 text-foreground'
                            : 'bg-card text-muted-foreground hover:bg-accent/50'
                        }`}
                      >
                        {isEn ? opt.labelEn : opt.labelPt}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="char-name">
                  {isNonFiction ? (isEn ? 'Name / Term' : 'Nome / Termo') : t('inspector.charNameLabel')}
                </Label>
                <Input
                  id="char-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isNonFiction ? 'Ex: Escuta Empática, Chacal, Autoempatia' : 'Ex: Eco'}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="char-role">
                  {isNonFiction
                    ? isEn
                      ? 'Category / Role in book'
                      : 'Categoria / Papel na obra'
                    : t('inspector.charRoleLabel')}
                </Label>
                <Input
                  id="char-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder={isNonFiction ? 'Ex: Pilar do método / Caso clínico' : 'Ex: O Guardião'}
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
                  placeholder={t('labels.eGGuardianTheGuardian')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="char-exclude">{t('inspector.charExcludeLabel')}</Label>
                <Input
                  id="char-exclude"
                  value={excludeContexts}
                  onChange={(e) => setExcludeContexts(e.target.value)}
                  placeholder={t('labels.eGNileRiverEcho')}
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
            {isNonFiction ? (
              <div className="space-y-4">
                {chapters.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      {isEn
                        ? 'Introduced in chapter (for prerequisite checks)'
                        : 'Capítulo em que é apresentado (para checagem de pré-requisitos)'}
                    </Label>
                    <Select
                      value={introducedInChapterId || '__none__'}
                      onValueChange={(v) => setIntroducedInChapterId(!v || v === '__none__' ? '' : v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">
                          {isEn ? 'Not pinned (auto-detect)' : 'Não fixado (detecção automática)'}
                        </SelectItem>
                        {chapters.map((ch) => (
                          <SelectItem key={ch.id} value={ch.id}>
                            {ch.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="nf-definition">
                      {isEn ? 'Core definition / Principle' : 'Definição / Princípio central'}
                    </Label>
                    <Textarea
                      id="nf-definition"
                      value={definition}
                      onChange={(e) => setDefinition(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Clear, canonical explanation used as reference across the book...'
                          : 'Explicação clara e canônica usada como referência ao longo da obra...'
                      }
                      rows={3}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="nf-steps">
                      {isEn ? 'Practice / How to apply' : 'Aplicação prática / Passo a passo'}
                    </Label>
                    <Textarea
                      id="nf-steps"
                      value={applicationSteps}
                      onChange={(e) => setApplicationSteps(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Exercises, steps, or real-world context...'
                          : 'Exercícios, roteiro prático ou contexto de aplicação...'
                      }
                      rows={4}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="nf-pitfalls">
                      {isEn ? 'Common pitfalls / Distinctions' : 'Erros comuns / O que não confundir'}
                    </Label>
                    <Textarea
                      id="nf-pitfalls"
                      value={commonPitfalls}
                      onChange={(e) => setCommonPitfalls(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Misconceptions to avoid across chapters...'
                          : 'Confusões frequentes que a obra evita...'
                      }
                      rows={4}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nf-notes">{t('inspector.charNotesLabel')}</Label>
                  <Textarea
                    id="nf-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                  />
                </div>

                {availableRefs.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>{t('inspector.charRefsLabel')}</Label>
                    <AppReferencePicker
                      references={availableRefs}
                      selectedNames={refImages}
                      onChange={setRefImages}
                    />
                  </div>
                )}
              </div>
            ) : (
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
            )}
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
                <Label htmlFor="char-physical">{t('inspector.charPhysicalLabel')}</Label>
                <Textarea
                  id="char-physical"
                  value={physicalTraits}
                  onChange={(e) => setPhysicalTraits(e.target.value)}
                  placeholder={t('inspector.charPhysicalPh')}
                  rows={3}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="char-quotes">{t('inspector.charQuotesLabel')}</Label>
                <Textarea
                  id="char-quotes"
                  value={quotes}
                  onChange={(e) => setQuotes(e.target.value)}
                  placeholder={t('inspector.charQuotesPh')}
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
                <div className="space-y-1.5">
                  <Label>{t('inspector.charAvatarLabel')}</Label>
                  <p className="text-muted-foreground text-xs">
                    {t('inspector.charAvatarHint')}
                  </p>
                  <AppReferencePicker
                    references={availableRefs}
                    selectedNames={avatarImage ? [avatarImage] : []}
                    onChange={(names) => setAvatarImage(names[0] || '')}
                    maxSelect={1}
                    buttonLabel={t('inspector.charAvatarLabel')}
                  />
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
