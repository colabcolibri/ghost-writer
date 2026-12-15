import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Eye,
  Feather,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppImageLightbox,
  AppSectionHeader,
  Badge,
  Button,
  Input,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import {
  ENTITY_KIND_OPTIONS,
  formatProfileTextField,
  getBookKindModule,
  resolveEntityKind,
} from '@/lib/book-kind-modules'
import { bookRepository } from '@/lib/book-repository'
import { buildCharacterMap } from '@/lib/character-detector'
import { cn } from '@ghost/ui'
import { CharacterAppearancesList } from '@/modules/characters/CharacterAppearancesList'
import { CharacterDossierDialog } from '@/modules/inspector/CharacterDossierDialog'
import { CharacterEditorDialog } from '@/modules/inspector/CharacterEditorDialog'
import type { BookAsset, BookBundle, CharacterProfile } from '@/types/book'

interface BookCharactersViewProps {
  bundle: BookBundle
  focusedCharacterId: string | null
  onFocusCharacter: (characterId: string | null) => void
  onUpdateCharacters: (characters: CharacterProfile[]) => Promise<void>
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

function CharacterAvatar({
  bookId,
  character,
  size = 'md',
  onClick,
}: {
  bookId: string
  character: CharacterProfile
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
}) {
  const firstRef = character.avatarImage || character.referenceImages?.[0]
  const sizeClass =
    size === 'lg' ? 'size-14 text-lg' : size === 'sm' ? 'size-8 text-xs' : 'size-10 text-sm'

  if (firstRef) {
    const src = `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(firstRef)}`
    const img = (
      <img
        src={src}
        alt={character.name}
        className={cn(sizeClass, 'shrink-0 rounded-full border object-cover')}
        style={{ borderColor: `${character.color}66` }}
      />
    )
    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          className="shrink-0 rounded-full transition-transform hover:scale-105 cursor-pointer"
          title={firstRef}
        >
          {img}
        </button>
      )
    }
    return img
  }

  return (
    <span
      className={cn(
        sizeClass,
        'flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-xs',
      )}
      style={{ backgroundColor: character.color }}
    >
      {character.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function DossierSectionCard({
  label,
  value,
  className,
}: {
  label: string
  value?: unknown
  className?: string
}) {
  const text = formatProfileTextField(value)
  if (!text) return null
  return (
    <div className={cn('bg-card space-y-2 rounded-xl border p-4', className)}>
      <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
        {label}
      </p>
      <p className="text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">{text}</p>
    </div>
  )
}

export function BookCharactersView({
  bundle,
  focusedCharacterId,
  onFocusCharacter,
  onUpdateCharacters,
  onJumpToLocation,
}: BookCharactersViewProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const bookId = bundle.meta.id
  const bookKind = resolveBookKind(bundle.meta)
  const kindLabels = getBookKindLabels(bookKind, t)
  const moduleSpec = getBookKindModule(bookKind)
  const isNonFiction = !moduleSpec.usesNarrativeDossier
  const characters = bundle.characters
  const ignoredMentions = bundle.tags.ignoredMentions || []

  const [query, setQuery] = useState('')
  const [detailTab, setDetailTab] = useState<'dossier' | 'voice' | 'visual' | 'appearances'>('dossier')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingCharacter, setEditingCharacter] = useState<CharacterProfile | null>(null)
  const [dossierOpen, setDossierOpen] = useState(false)
  const [confirmDeleteChar, setConfirmDeleteChar] = useState<CharacterProfile | null>(null)
  const [availableRefs, setAvailableRefs] = useState<BookAsset[]>([])
  const [lightbox, setLightbox] = useState<BookAsset | null>(null)

  useEffect(() => {
    void bookRepository
      .listReferences(bookId)
      .then(setAvailableRefs)
      .catch(() => {})
  }, [bookId])

  const characterMap = useMemo(
    () =>
      buildCharacterMap(
        bundle.meta.chapters,
        bundle.chaptersContent,
        characters,
        ignoredMentions,
      ),
    [bundle.meta.chapters, bundle.chaptersContent, characters, ignoredMentions],
  )

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return characterMap
    return characterMap.filter(({ character }) => {
      const haystack = [
        character.name,
        character.role,
        character.summary,
        ...(character.aliases || []),
        character.traits,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [characterMap, query])

  const selectedEntry = useMemo(() => {
    if (focusedCharacterId) {
      const found = characterMap.find((e) => e.character.id === focusedCharacterId)
      if (found) return found
    }
    return filteredEntries[0] || characterMap[0] || null
  }, [focusedCharacterId, characterMap, filteredEntries])

  const totalMentionsAll = useMemo(
    () => characterMap.reduce((sum, entry) => sum + entry.totalMentions, 0),
    [characterMap],
  )

  function openNewCharacter() {
    setEditingCharacter(null)
    setEditorOpen(true)
  }

  function openEditCharacter(char: CharacterProfile) {
    setEditingCharacter(char)
    setEditorOpen(true)
  }

  async function handleSaveCharacter(saved: CharacterProfile, isEdit: boolean) {
    if (isEdit) {
      await onUpdateCharacters(characters.map((c) => (c.id === saved.id ? saved : c)))
    } else {
      await onUpdateCharacters([...characters, saved])
      onFocusCharacter(saved.id)
    }
  }

  async function handleDeleteCharacter(char: CharacterProfile) {
    const next = characters.filter((c) => c.id !== char.id)
    await onUpdateCharacters(next)
    if (focusedCharacterId === char.id) {
      onFocusCharacter(next[0]?.id || null)
    }
    setConfirmDeleteChar(null)
  }

  const selected = selectedEntry?.character || null
  const selectedEntityKind = selected ? resolveEntityKind(selected, bookKind) : null
  const selectedEntityMeta = selectedEntityKind ? ENTITY_KIND_OPTIONS[selectedEntityKind] : null
  const introducedChapter = selected?.introducedInChapterId
    ? bundle.meta.chapters.find((c) => c.id === selected.introducedInChapterId)
    : undefined
  const hasDossierContent = Boolean(
    selected &&
      (isNonFiction
        ? selected.definition ||
          selected.applicationSteps ||
          selected.commonPitfalls ||
          selected.introducedInChapterId ||
          selected.notes
        : selected.backstory ||
          selected.motivations ||
          selected.arc ||
          selected.relationships ||
          selected.traits ||
          selected.physicalTraits ||
          selected.quotes ||
          selected.notes),
  )

  return (
    <div className="book-space cast-space flex h-full min-h-0 flex-col">
      <div className="border-border/60 bg-background shrink-0 border-b px-6 py-4">
        <AppSectionHeader
          title={kindLabels.castNav}
          subtitle={`${t('inspector.totalCharactersCount', { count: characters.length })} · ${totalMentionsAll} ${t('inspector.mentionsLabel')}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full min-w-0 sm:w-60">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('inspector.castSearchPh')}
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={openNewCharacter}>
                <Plus className="size-3.5" />
                {t('inspector.newCharacter')}
              </Button>
            </div>
          }
        />
      </div>

      {characters.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="bg-muted flex size-12 items-center justify-center rounded-full">
            <Users className="text-muted-foreground size-6" />
          </div>
          <div className="max-w-sm space-y-1">
            <p className="text-sm font-medium">{t('inspector.castEmptyTitle')}</p>
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t('inspector.castEmptyDesc')}
            </p>
          </div>
          <Button size="sm" onClick={openNewCharacter} className="gap-1.5">
            <Plus className="size-3.5" />
            {t('inspector.newCharacter')}
          </Button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left Roster */}
          <aside className="border-border/60 bg-muted/15 flex w-full shrink-0 flex-col border-b md:w-72 md:border-r md:border-b-0 lg:w-80">
            <ScrollArea className="max-h-48 min-h-0 flex-1 md:max-h-none">
              <div className="space-y-1 p-2.5">
                {filteredEntries.length === 0 ? (
                  <p className="text-muted-foreground px-3 py-6 text-center text-xs">
                    {t('inspector.castSearchEmpty', { query })}
                  </p>
                ) : (
                  filteredEntries.map(({ character, totalMentions }) => {
                    const isActive = selected?.id === character.id
                    return (
                      <button
                        key={character.id}
                        type="button"
                        onClick={() => onFocusCharacter(character.id)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer',
                          isActive
                            ? 'bg-accent text-accent-foreground shadow-xs'
                            : 'hover:bg-accent/50',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CharacterAvatar bookId={bookId} character={character} size="md" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-medium">{character.name}</p>
                              {isNonFiction && (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'px-1.5 py-0 text-[10px]',
                                    ENTITY_KIND_OPTIONS[resolveEntityKind(character, bookKind)]
                                      .badgeClass,
                                  )}
                                >
                                  {isEn
                                    ? ENTITY_KIND_OPTIONS[resolveEntityKind(character, bookKind)]
                                        .shortEn
                                    : ENTITY_KIND_OPTIONS[resolveEntityKind(character, bookKind)]
                                        .shortPt}
                                </Badge>
                              )}
                              {character.scope === 'collection' && (
                                <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                  {t('inspector.collectionBadge')}
                                </Badge>
                              )}
                            </div>
                            {character.role && (
                              <p className="text-muted-foreground truncate text-xs">
                                {character.role}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge
                          variant={isActive ? 'default' : 'secondary'}
                          className="shrink-0 tabular-nums text-xs"
                        >
                          {totalMentions}
                        </Badge>
                      </button>
                    )
                  })
                )}
              </div>
            </ScrollArea>
          </aside>

          {/* Right Detail Workspace */}
          {selectedEntry && selected && (
            <ScrollArea className="min-h-0 min-w-0 flex-1">
              <div className="mx-auto w-full min-w-0 max-w-4xl space-y-6 p-4 sm:p-6">
                {/* Identity Header */}
                <div className="bg-card space-y-4 rounded-2xl border p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                      <CharacterAvatar
                        bookId={bookId}
                        character={selected}
                        size="lg"
                        onClick={
                          selected.avatarImage || selected.referenceImages?.[0]
                            ? () => {
                                const fileName =
                                  selected.avatarImage || selected.referenceImages![0]
                                setLightbox({
                                  name: fileName,
                                  url: `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(fileName)}`,
                                })
                              }
                            : undefined
                        }
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-serif text-xl font-semibold tracking-tight">
                            {selected.name}
                          </h2>
                          {selected.scope === 'collection' && (
                            <Badge variant="outline" className="text-xs">
                              {t('inspector.collectionBadge')}
                            </Badge>
                          )}
                        </div>
                        <p className="text-muted-foreground text-sm">
                          {selected.role || t('inspector.characterFallbackRole')} ·{' '}
                          <span className="tabular-nums font-medium text-foreground/80">
                            {selectedEntry.totalMentions}
                          </span>{' '}
                          {t('inspector.mentionsLabel')}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => setDossierOpen(true)}
                      >
                        <Eye className="size-3.5" />
                        {t('inspector.viewFullDossier')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => openEditCharacter(selected)}
                      >
                        <Pencil className="size-3.5" />
                        {t('common.edit')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive size-8"
                        title={t('common.delete')}
                        onClick={() => setConfirmDeleteChar(selected)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {selected.summary && (
                    <p className="text-foreground/85 text-sm leading-relaxed">{selected.summary}</p>
                  )}

                  {selected.aliases && selected.aliases.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-muted-foreground text-xs font-medium">
                        {t('inspector.castAliasesLabel')}
                      </span>
                      {selected.aliases.map((alias) => (
                        <Badge key={alias} variant="secondary" className="text-xs font-normal">
                          {alias}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sub-tabs for clean organization */}
                <Tabs
                  value={detailTab}
                  onValueChange={(v) =>
                    setDetailTab(v as 'dossier' | 'voice' | 'visual' | 'appearances')
                  }
                  className="space-y-4"
                >
                  <TabsList className="h-auto min-h-9 w-full flex-wrap p-1 sm:w-auto">
                    <TabsTrigger value="dossier" className="min-h-7 gap-1.5 px-3 text-xs">
                      <BookOpen className="size-3.5 shrink-0" />
                      {isNonFiction
                        ? isEn
                          ? 'Definition & Practice'
                          : 'Definição & Guia'
                        : t('inspector.castTabDossier')}
                    </TabsTrigger>
                    {moduleSpec.usesNarrativeDossier && (
                      <TabsTrigger value="voice" className="min-h-7 gap-1.5 px-3 text-xs">
                        <Feather className="size-3.5 shrink-0" />
                        {t('inspector.castTabVoice')}
                      </TabsTrigger>
                    )}
                    <TabsTrigger value="visual" className="min-h-7 gap-1.5 px-3 text-xs">
                      <ImageIcon className="size-3.5 shrink-0" />
                      {t('inspector.castTabVisual')}
                    </TabsTrigger>
                    <TabsTrigger value="appearances" className="min-h-7 gap-1.5 px-3 text-xs">
                      <MapPin className="size-3.5 shrink-0" />
                      {t('inspector.castTabAppearances')} ({selectedEntry.totalMentions})
                    </TabsTrigger>
                  </TabsList>

                  {/* TAB 1: DOSSIÊ & HISTÓRIA (Ficção) OU DEFINIÇÃO & GUIA (Não-Ficção) */}
                  <TabsContent value="dossier" className="mt-0 space-y-4">
                    {!hasDossierContent ? (
                      <div className="bg-card flex flex-col items-center justify-center gap-2 rounded-xl border p-8 text-center">
                        <Sparkles className="text-muted-foreground size-5" />
                        <p className="text-sm font-medium">{t('inspector.castDossierEmptyTitle')}</p>
                        <p className="text-muted-foreground max-w-md text-xs">
                          {t('inspector.castDossierEmptyDesc')}
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2 gap-1.5 text-xs"
                          onClick={() => openEditCharacter(selected)}
                        >
                          <Pencil className="size-3.5" />
                          {t('inspector.castFillDossierBtn')}
                        </Button>
                      </div>
                    ) : isNonFiction ? (
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {selectedEntityMeta && (
                          <div className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 lg:col-span-2">
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                                {isEn ? 'Type:' : 'Tipo:'}
                              </span>
                              <Badge variant="outline" className={selectedEntityMeta.badgeClass}>
                                {isEn ? selectedEntityMeta.labelEn : selectedEntityMeta.labelPt}
                              </Badge>
                            </div>
                            {introducedChapter && (
                              <button
                                type="button"
                                onClick={() => onJumpToLocation(introducedChapter.id)}
                                className="text-primary hover:underline cursor-pointer text-xs font-medium"
                              >
                                {isEn ? 'Introduced in:' : 'Apresentado em:'}{' '}
                                {introducedChapter.title}
                              </button>
                            )}
                          </div>
                        )}
                        <DossierSectionCard
                          label={isEn ? 'Core definition / Principle' : 'Definição / Princípio central'}
                          value={selected.definition}
                          className="lg:col-span-2"
                        />
                        <DossierSectionCard
                          label={isEn ? 'Practice / How to apply' : 'Aplicação prática / Passo a passo'}
                          value={selected.applicationSteps}
                        />
                        <DossierSectionCard
                          label={isEn ? 'Common pitfalls' : 'Erros comuns / O que não confundir'}
                          value={selected.commonPitfalls}
                        />
                        <DossierSectionCard
                          label={t('inspector.charNotesLabel')}
                          value={selected.notes}
                          className="lg:col-span-2"
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <DossierSectionCard
                          label={t('inspector.charBackstoryLabel')}
                          value={selected.backstory}
                          className="lg:col-span-2"
                        />
                        <DossierSectionCard
                          label={t('inspector.charMotivationsLabel')}
                          value={selected.motivations}
                        />
                        <DossierSectionCard
                          label={t('inspector.charArcLabel')}
                          value={selected.arc}
                        />
                        <DossierSectionCard
                          label={t('inspector.charRelationshipsLabel')}
                          value={selected.relationships}
                        />
                        <DossierSectionCard
                          label={t('inspector.charPhysicalLabel')}
                          value={selected.physicalTraits}
                        />
                        <DossierSectionCard
                          label={t('inspector.charTraitsLabel')}
                          value={selected.traits}
                        />
                        <DossierSectionCard
                          label={t('inspector.charQuotesLabel')}
                          value={selected.quotes}
                        />
                        <DossierSectionCard
                          label={t('inspector.charNotesLabel')}
                          value={selected.notes}
                          className="lg:col-span-2"
                        />
                      </div>
                    )}
                  </TabsContent>

                  {/* TAB 2: VOZ & ESTILO */}
                  <TabsContent value="voice" className="mt-0 space-y-4">
                    {formatProfileTextField(selected.voiceNotes) ? (
                      <DossierSectionCard
                        label={t('inspector.charVoiceLabel')}
                        value={selected.voiceNotes}
                      />
                    ) : (
                      <div className="bg-card flex flex-col items-center justify-center gap-2 rounded-xl border p-8 text-center">
                        <Feather className="text-muted-foreground size-5" />
                        <p className="text-sm font-medium">{t('inspector.castVoiceEmptyTitle')}</p>
                        <p className="text-muted-foreground max-w-md text-xs">
                          {t('inspector.castVoiceEmptyDesc')}
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2 gap-1.5 text-xs"
                          onClick={() => openEditCharacter(selected)}
                        >
                          <Pencil className="size-3.5" />
                          {t('inspector.castDefineVoiceBtn')}
                        </Button>
                      </div>
                    )}

                    {selected.excludeContexts && selected.excludeContexts.length > 0 && (
                      <div className="bg-card rounded-xl border p-4">
                        <p className="text-muted-foreground mb-1 text-xs font-semibold tracking-wider uppercase">
                          {t('inspector.castIgnoredContextsLabel')}
                        </p>
                        <p className="text-sm text-foreground/80">
                          {selected.excludeContexts.join(', ')}
                        </p>
                      </div>
                    )}
                  </TabsContent>

                  {/* TAB 3: VISUAL & APARIÇÕES */}
                  <TabsContent value="visual" className="mt-0 space-y-4">
                    <div className="bg-card space-y-3 rounded-xl border p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                            {t('inspector.charAvatarLabel')}
                          </p>
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            {t('inspector.charAvatarHint')}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 text-xs"
                          onClick={() => openEditCharacter(selected)}
                        >
                          <Pencil className="size-3" />
                          {t('common.edit')}
                        </Button>
                      </div>
                      {selected.avatarImage ? (
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => {
                              const fileName = selected.avatarImage!
                              setLightbox({
                                name: fileName,
                                url: `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(fileName)}`,
                              })
                            }}
                            className="bg-muted/40 group overflow-hidden rounded-lg border transition-colors hover:border-primary cursor-pointer"
                            title={selected.avatarImage}
                          >
                            <img
                              src={`/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(selected.avatarImage)}`}
                              alt={selected.avatarImage}
                              className="aspect-[3/4] w-24 object-cover transition-transform group-hover:scale-[1.02]"
                            />
                          </button>
                          <div className="space-y-1">
                            <p className="text-sm font-medium">{selected.avatarImage}</p>
                            <p className="text-muted-foreground text-xs">3×4</p>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-muted/30 flex items-center gap-4 rounded-lg border border-dashed p-3">
                          <div className="bg-muted flex aspect-[3/4] w-16 shrink-0 items-center justify-center rounded-md border text-xs font-medium text-muted-foreground">
                            3×4
                          </div>
                          <p className="text-muted-foreground text-xs leading-relaxed">
                            {t('inspector.charAvatarEmptySlot')}
                          </p>
                        </div>
                      )}
                    </div>

                    {(selected.visualStyle ||
                      (selected.referenceImages && selected.referenceImages.length > 0)) && (
                      <div className="bg-card space-y-3 rounded-xl border p-4">
                        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                          {t('inspector.visualReference')}
                        </p>
                        {selected.visualStyle && (
                          <p className="text-foreground/90 text-sm leading-relaxed">
                            {selected.visualStyle}
                          </p>
                        )}
                        {selected.referenceImages && selected.referenceImages.length > 0 && (
                          <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                            {selected.referenceImages.map((fileName) => {
                              const refUrl = `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(fileName)}`
                              return (
                                <button
                                  key={fileName}
                                  type="button"
                                  onClick={() => setLightbox({ name: fileName, url: refUrl })}
                                  className="bg-muted/40 group overflow-hidden rounded-lg border text-left transition-colors hover:border-primary cursor-pointer"
                                  title={fileName}
                                >
                                  <img
                                    src={refUrl}
                                    alt={fileName}
                                    className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-[1.02]"
                                  />
                                  <p className="text-muted-foreground truncate px-2.5 py-1.5 text-xs">
                                    {fileName}
                                  </p>
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </TabsContent>

                  {/* TAB 4: APARIÇÕES NO TEXTO */}
                  <TabsContent value="appearances" className="mt-0 space-y-4">
                    <div className="bg-card space-y-4 rounded-xl border p-4">
                      <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                        {t('inspector.castAppearancesTitle')} ({selectedEntry.totalMentions})
                      </p>
                      <CharacterAppearancesList
                        entry={selectedEntry}
                        onJumpToLocation={onJumpToLocation}
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </ScrollArea>
          )}
        </div>
      )}

      <CharacterEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        character={editingCharacter}
        availableRefs={availableRefs}
        defaultColorIndex={characters.length}
        bookKind={bookKind}
        chapters={bundle.meta.chapters}
        onSave={handleSaveCharacter}
      />

      <CharacterDossierDialog
        open={dossierOpen}
        onOpenChange={setDossierOpen}
        bookId={bookId}
        character={selected}
        onEdit={(char) => {
          setDossierOpen(false)
          openEditCharacter(char)
        }}
      />

      <AppImageLightbox
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        title={lightbox?.name || t('inspector.castRefLightboxTitle')}
        description={t('inspector.castRefLightboxDesc')}
        imageUrl={lightbox?.url}
        alt={lightbox?.name}
      />

      <AppConfirmDialog
        open={Boolean(confirmDeleteChar)}
        onOpenChange={(open) => !open && setConfirmDeleteChar(null)}
        title={t('inspector.castDeleteTitle')}
        description={
          confirmDeleteChar
            ? t('inspector.castDeleteDesc', { name: confirmDeleteChar.name })
            : ''
        }
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          if (confirmDeleteChar) void handleDeleteCharacter(confirmDeleteChar)
        }}
      />
    </div>
  )
}
