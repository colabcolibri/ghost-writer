import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, Bookmark, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import {
  AppDialog,
  AppImageLightbox,
  Badge,
  Button,
  Input,
  Label,
  ScrollArea,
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
import { bookRepository } from '@/lib/book-repository'
import { searchBookContent } from '@/lib/book-search'
import { buildCharacterMap, findCharacterMentions } from '@/lib/character-detector'
import { captureMarkAnchor, resolveMarkAnchor } from '@/lib/mark-anchoring'
import { cn, createId } from '@/lib/utils'
import type {
  BookAsset,
  BookChapter,
  BookTagsData,
  CharacterProfile,
  PassageMark,
  TagCategory,
} from '@/types/book'

export type InspectorTab = 'characters' | 'marks' | 'search'

interface BookInspectorPanelProps {
  bookId: string
  chapters: BookChapter[]
  chaptersContent: Record<string, string>
  activeChapterId: string | null
  characters: CharacterProfile[]
  tags: BookTagsData
  focusedCharacterId: string | null
  activeTab: InspectorTab
  onTabChange: (tab: InspectorTab) => void
  onFocusCharacter: (characterId: string | null) => void
  onUpdateCharacters: (characters: CharacterProfile[]) => Promise<void>
  onUpdateTags: (tags: BookTagsData) => Promise<void>
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

const CHARACTER_COLORS = ['#2563eb', '#9333ea', '#059669', '#d97706', '#dc2626', '#db2777']

export function BookInspectorPanel({
  bookId,
  chapters,
  chaptersContent,
  activeChapterId,
  characters,
  tags,
  focusedCharacterId,
  activeTab,
  onTabChange,
  onFocusCharacter,
  onUpdateCharacters,
  onUpdateTags,
  onJumpToLocation,
}: BookInspectorPanelProps) {
  const { t } = useI18n()
  const [searchQuery, setSearchQuery] = useState('')
  const [charDialogOpen, setCharDialogOpen] = useState(false)
  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all')

  // Character form state
  const [editingCharId, setEditingCharId] = useState<string | null>(null)
  const [charName, setCharName] = useState('')
  const [charAliases, setCharAliases] = useState('')
  const [charExcludeContexts, setCharExcludeContexts] = useState('')
  const [charRole, setCharRole] = useState('')
  const [charColor, setCharColor] = useState(CHARACTER_COLORS[0])
  const [charSummary, setCharSummary] = useState('')
  const [charVisualStyle, setCharVisualStyle] = useState('')
  const [charRefImages, setCharRefImages] = useState<string[]>([])
  const [availableRefs, setAvailableRefs] = useState<BookAsset[]>([])
  const [refLightbox, setRefLightbox] = useState<BookAsset | null>(null)

  useEffect(() => {
    void bookRepository.listReferences(bookId).then(setAvailableRefs).catch(() => {})
  }, [bookId])

  // Tag category form state
  const [catName, setCatName] = useState('')
  const [catColor, setCatColor] = useState('#059669')
  const [catDescription, setCatDescription] = useState('')

  const ignoredMentions = tags.ignoredMentions || []
  const activeText = activeChapterId ? chaptersContent[activeChapterId] || '' : ''

  const activeMentionCounts = useMemo(() => {
    const mentions = findCharacterMentions(activeText, characters, {
      chapterId: activeChapterId || undefined,
      ignoredMentions,
    })
    const counts = new Map<string, number>()
    for (const m of mentions) {
      counts.set(m.characterId, (counts.get(m.characterId) || 0) + 1)
    }
    return counts
  }, [activeText, characters, activeChapterId, ignoredMentions])

  const characterMap = useMemo(
    () => buildCharacterMap(chapters, chaptersContent, characters, ignoredMentions),
    [chapters, chaptersContent, characters, ignoredMentions],
  )

  const searchResults = useMemo(
    () => searchBookContent(searchQuery, chapters, chaptersContent),
    [searchQuery, chapters, chaptersContent],
  )

  const categoriesById = useMemo(
    () => new Map(tags.categories.map((c) => [c.id, c])),
    [tags.categories],
  )
  const chaptersById = useMemo(
    () => new Map(chapters.map((c) => [c.id, c])),
    [chapters],
  )

  const filteredMarks = useMemo(() => {
    return tags.marks.filter((m) =>
      selectedCategoryFilter === 'all' ? true : m.categoryId === selectedCategoryFilter,
    )
  }, [tags.marks, selectedCategoryFilter])

  function openNewCharacterDialog() {
    setEditingCharId(null)
    setCharName('')
    setCharAliases('')
    setCharExcludeContexts('')
    setCharRole('')
    setCharColor(CHARACTER_COLORS[characters.length % CHARACTER_COLORS.length])
    setCharSummary('')
    setCharVisualStyle('')
    setCharRefImages([])
    setCharDialogOpen(true)
  }

  function openEditCharacterDialog(char: CharacterProfile) {
    setEditingCharId(char.id)
    setCharName(char.name)
    setCharAliases(char.aliases.join(', '))
    setCharExcludeContexts((char.excludeContexts || []).join(', '))
    setCharRole(char.role)
    setCharColor(char.color)
    setCharSummary(char.summary)
    setCharVisualStyle(char.visualStyle || '')
    setCharRefImages(char.referenceImages || [])
    setCharDialogOpen(true)
  }

  function toggleCharRefImage(fileName: string) {
    setCharRefImages((prev) =>
      prev.includes(fileName) ? prev.filter((n) => n !== fileName) : [...prev, fileName],
    )
  }

  async function handleSaveCharacter(event: React.FormEvent) {
    event.preventDefault()
    if (!charName.trim()) return
    const aliases = charAliases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const excludeContexts = charExcludeContexts
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    if (editingCharId) {
      const next = characters.map((c) =>
        c.id === editingCharId
          ? {
              ...c,
              name: charName.trim(),
              aliases,
              excludeContexts,
              role: charRole.trim(),
              color: charColor,
              summary: charSummary.trim(),
              visualStyle: charVisualStyle.trim(),
              referenceImages: charRefImages,
            }
          : c,
      )
      await onUpdateCharacters(next)
    } else {
      const newChar: CharacterProfile = {
        id: createId('char'),
        name: charName.trim(),
        aliases,
        excludeContexts,
        caseSensitive: true,
        role: charRole.trim(),
        color: charColor,
        summary: charSummary.trim(),
        visualStyle: charVisualStyle.trim(),
        referenceImages: charRefImages,
        traits: '',
        notes: '',
      }
      await onUpdateCharacters([...characters, newChar])
    }
    setCharDialogOpen(false)
  }

  async function handleSaveCategory(event: React.FormEvent) {
    event.preventDefault()
    if (!catName.trim()) return
    const nextCategory: TagCategory = {
      id: createId('cat'),
      name: catName.trim(),
      color: catColor,
      description: catDescription.trim(),
    }
    await onUpdateTags({
      ...tags,
      categories: [...tags.categories, nextCategory],
    })
    setCatName('')
    setCatDescription('')
    setCatDialogOpen(false)
  }

  const [editingMark, setEditingMark] = useState<PassageMark | null>(null)
  const [creatingNote, setCreatingNote] = useState(false)
  const [markCategoryId, setMarkCategoryId] = useState('')
  const [markQuote, setMarkQuote] = useState('')
  const [markNote, setMarkNote] = useState('')

  function openNewChapterNoteDialog() {
    setEditingMark(null)
    setCreatingNote(true)
    setMarkCategoryId(tags.categories[0]?.id ?? '')
    setMarkQuote('')
    setMarkNote('')
  }

  function openEditMarkDialog(mark: PassageMark) {
    setCreatingNote(false)
    setEditingMark(mark)
    setMarkCategoryId(mark.categoryId)
    setMarkQuote(mark.quote)
    setMarkNote(mark.note)
  }

  async function handleSaveMarkEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!markQuote.trim() && !markNote.trim()) return

    if (creatingNote) {
      const targetChapterId = activeChapterId || chapters[0]?.id
      if (!targetChapterId) return
      const cleanQuote = markQuote.trim()
      const anchor = cleanQuote
        ? captureMarkAnchor(chaptersContent[targetChapterId] || '', cleanQuote)
        : {}
      const newMark: PassageMark = {
        id: createId('mark'),
        chapterId: targetChapterId,
        categoryId: markCategoryId || tags.categories[0]?.id || '',
        quote: cleanQuote,
        note: markNote.trim(),
        ...anchor,
        createdAt: new Date().toISOString(),
      }
      await onUpdateTags({
        ...tags,
        marks: [newMark, ...tags.marks],
      })
      setCreatingNote(false)
      return
    }

    if (!editingMark) return
    const cleanQuote = markQuote.trim()
    const anchor = cleanQuote
      ? captureMarkAnchor(chaptersContent[editingMark.chapterId] || '', cleanQuote)
      : { prefix: undefined, suffix: undefined, paragraphIndex: undefined }
    await onUpdateTags({
      ...tags,
      marks: tags.marks.map((m) =>
        m.id === editingMark.id
          ? {
              ...m,
              categoryId: markCategoryId || m.categoryId,
              quote: cleanQuote,
              note: markNote.trim(),
              ...anchor,
            }
          : m,
      ),
    })
    setEditingMark(null)
  }

  async function handleDeleteMark(markId: string) {
    await onUpdateTags({
      ...tags,
      marks: tags.marks.filter((m) => m.id !== markId),
    })
  }

  const focusedEntry = focusedCharacterId
    ? characterMap.find((e) => e.character.id === focusedCharacterId)
    : null

  return (
    <div className="flex h-full flex-col">
      <Tabs
        value={focusedEntry ? 'characters' : activeTab}
        onValueChange={(v) => {
          onFocusCharacter(null)
          onTabChange(v as InspectorTab)
        }}
        className="flex h-full flex-col"
      >
        <div className="border-border/50 flex h-12 shrink-0 items-center border-b px-2">
          <TabsList className="h-8 w-full p-0.5">
            <TabsTrigger value="characters" className="h-7 flex-1 gap-1 px-1.5 text-xs" title={t('inspector.tabCastTitle')}>
              <Users className="size-3.5 shrink-0" />
              <span className="truncate">{t('inspector.tabCast')}</span>
            </TabsTrigger>
            <TabsTrigger value="marks" className="h-7 flex-1 gap-1 px-1.5 text-xs" title={t('inspector.tabNotesTitle')}>
              <Bookmark className="size-3.5 shrink-0" />
              <span className="truncate">{t('inspector.tabNotes')}</span>
            </TabsTrigger>
            <TabsTrigger value="search" className="h-7 flex-1 gap-1 px-1.5 text-xs" title={t('inspector.tabSearchTitle')}>
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{t('inspector.tabSearch')}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: PERSONAGENS */}
        <TabsContent value="characters" className="mt-0 flex min-h-0 flex-1 flex-col">
          {focusedEntry ? (
            <>
              <div className="border-border/50 flex items-center justify-between border-b px-3 py-2">
                <button
                  type="button"
                  onClick={() => onFocusCharacter(null)}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  {t('inspector.allCharacters')}
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => openEditCharacterDialog(focusedEntry.character)}
                >
                  <Pencil className="size-3" />
                  {t('common.edit')}
                </Button>
              </div>

              <ScrollArea className="min-h-0 flex-1 p-3.5">
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                      style={{ backgroundColor: focusedEntry.character.color }}
                    >
                      {focusedEntry.character.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold leading-none">
                        {focusedEntry.character.name}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {focusedEntry.character.role || t('inspector.characterFallbackRole')} · {focusedEntry.totalMentions}{' '}
                        {t('inspector.mentionsLabel')}
                      </p>
                    </div>
                  </div>

                  {focusedEntry.character.summary && (
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {focusedEntry.character.summary}
                    </p>
                  )}

                      {focusedEntry.character.excludeContexts &&
                        focusedEntry.character.excludeContexts.length > 0 && (
                          <div className="text-muted-foreground text-xs">
                            {t('inspector.ignoringContexts', {
                              list: focusedEntry.character.excludeContexts.join(', '),
                            })}
                          </div>
                        )}

                  {(focusedEntry.character.visualStyle ||
                    (focusedEntry.character.referenceImages &&
                      focusedEntry.character.referenceImages.length > 0)) && (
                    <div className="bg-card space-y-2 rounded-lg border p-2.5">
                      <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                        {t('inspector.visualReference')}
                      </p>
                      {focusedEntry.character.visualStyle && (
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {focusedEntry.character.visualStyle}
                        </p>
                      )}
                      {focusedEntry.character.referenceImages &&
                        focusedEntry.character.referenceImages.length > 0 && (
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            {focusedEntry.character.referenceImages.map((fileName) => {
                              const refUrl = `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(fileName)}`
                              return (
                                <button
                                  key={fileName}
                                  type="button"
                                  onClick={() => setRefLightbox({ name: fileName, url: refUrl })}
                                  className="bg-muted/40 overflow-hidden rounded border hover:border-primary cursor-pointer"
                                  title={fileName}
                                >
                                  <img
                                    src={refUrl}
                                    alt={fileName}
                                    className="h-16 w-full object-cover"
                                  />
                                </button>
                              )
                            })}
                          </div>
                        )}
                    </div>
                  )}

                  <div className="space-y-3 pt-1">
                    <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                      Onde aparece no texto
                    </p>
                    {focusedEntry.chapters.length === 0 ? (
                      <p className="text-muted-foreground text-xs italic">
                        Nenhuma citação encontrada nos capítulos.
                      </p>
                    ) : (
                      focusedEntry.chapters.map((ch) => (
                        <div key={ch.chapterId} className="space-y-1.5">
                          <p className="text-xs font-medium">
                            {ch.chapterTitle}{' '}
                            <span className="text-muted-foreground font-normal">({ch.count})</span>
                          </p>
                          <div className="space-y-1">
                            {ch.occurrences.map((occ) => (
                              <button
                                key={occ.id}
                                type="button"
                                onClick={() => onJumpToLocation(occ.chapterId, occ.paragraphIndex)}
                                className="hover:bg-accent/60 block w-full rounded-md px-2.5 py-1.5 text-left text-xs leading-relaxed transition-colors cursor-pointer"
                              >
                                <span className="text-muted-foreground">{occ.before}</span>
                                <mark
                                  className="rounded px-0.5 font-medium"
                                  style={{
                                    backgroundColor: `${focusedEntry.character.color}22`,
                                    color: focusedEntry.character.color,
                                  }}
                                >
                                  {occ.matchedText}
                                </mark>
                                <span className="text-muted-foreground">{occ.after}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </ScrollArea>
            </>
          ) : (
            <>
              <div className="border-border/50 flex items-center justify-between border-b px-3 py-2">
                <span className="text-muted-foreground text-xs">
                  {activeChapterId
                    ? t('inspector.citedInChapterCount', { count: activeMentionCounts.size })
                    : t('inspector.totalCharactersCount', { count: characters.length })}
                </span>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={openNewCharacterDialog}>
                  <Plus className="size-3.5" />
                  {t('inspector.newCharacter')}
                </Button>
              </div>

              <ScrollArea className="min-h-0 flex-1 px-2 py-2">
                <div className="space-y-0.5">
                  {characterMap.map(({ character, totalMentions }) => {
                    const inCurrent = activeMentionCounts.get(character.id) || 0
                    return (
                      <button
                        key={character.id}
                        type="button"
                        onClick={() => onFocusCharacter(character.id)}
                        className="hover:bg-accent/60 flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: character.color }}
                          >
                            {character.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-medium">{character.name}</p>
                              {character.scope === 'collection' && (
                                <Badge variant="outline" className="px-1.5 text-xs">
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
                          variant={inCurrent > 0 ? 'secondary' : 'outline'}
                          className="shrink-0 text-xs"
                        >
                          {inCurrent > 0
                            ? t('inspector.inThisChapterCount', { count: inCurrent })
                            : t('inspector.inBookCount', { count: totalMentions })}
                        </Badge>
                      </button>
                    )
                  })}
                </div>
              </ScrollArea>
            </>
          )}
        </TabsContent>

        {/* TAB 2: TRECHOS MARCADOS */}
        <TabsContent value="marks" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="border-border/50 flex items-center justify-between gap-2 border-b px-3 py-2">
            <Select value={selectedCategoryFilter} onValueChange={setSelectedCategoryFilter}>
              <SelectTrigger className="h-7 flex-1 border-transparent bg-transparent text-xs shadow-none hover:border-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('inspector.allCategories')}</SelectItem>
                {tags.categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex shrink-0 items-center gap-1">
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={openNewChapterNoteDialog}>
                <Plus className="size-3.5" />
                {t('inspector.newChapterNote')}
              </Button>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setCatDialogOpen(true)}>
                <Plus className="size-3.5" />
                {t('inspector.newCategory')}
              </Button>
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1 p-3">
            {filteredMarks.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-xs">
                {t('inspector.emptyMarks')}
              </p>
            ) : (
              <div className="space-y-3">
                {filteredMarks.map((mark) => {
                  const category = categoriesById.get(mark.categoryId)
                  const anchor = resolveMarkAnchor(
                    mark,
                    chaptersContent[mark.chapterId] || '',
                    chaptersContent,
                  )
                  const resolvedChapterId = anchor.chapterId || mark.chapterId
                  const ch = chaptersById.get(resolvedChapterId)
                  return (
                    <div
                      key={mark.id}
                      className="space-y-2 border-l-2 pl-3 py-0.5"
                      style={{ borderLeftColor: category?.color || '#64748b' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span
                            className="text-xs font-medium"
                            style={{ color: category?.color || '#64748b' }}
                          >
                            {category?.name || t('inspector.tagFallback')}
                          </span>
                          {anchor.status === 'chapter' && (
                            <Badge variant="outline" className="px-1.5 text-xs">
                              {t('inspector.chapterNoteBadge')}
                            </Badge>
                          )}
                          {anchor.status === 'fuzzy' && (
                            <Badge variant="secondary" className="px-1.5 text-xs">
                              {t('inspector.fuzzyAnchorBadge')}
                            </Badge>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditMarkDialog(mark)}
                            className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5"
                            title={t('inspector.editMarkTitle')}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMark(mark.id)}
                            className="text-muted-foreground hover:text-destructive cursor-pointer p-0.5"
                            title={t('inspector.removeMarkTitle')}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      {anchor.status === 'unanchored' && (
                        <div className="flex items-start justify-between gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-300">
                          <span className="flex items-start gap-1.5">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                            <span>{t('inspector.unanchoredWarning')}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditMarkDialog(mark)}
                            className="shrink-0 font-medium underline underline-offset-2 cursor-pointer"
                          >
                            {t('inspector.reanchorAction')}
                          </button>
                        </div>
                      )}
                      {mark.quote && (
                        <p className="font-serif text-sm italic leading-relaxed">“{mark.quote}”</p>
                      )}
                      {mark.note && (
                        <p className="text-muted-foreground text-sm leading-relaxed">{mark.note}</p>
                      )}
                      {ch && (
                        <button
                          type="button"
                          onClick={() => onJumpToLocation(ch.id, anchor.paragraphIndex)}
                          className="text-primary text-xs hover:underline cursor-pointer"
                        >
                          {t('inspector.goToChapter', { title: ch.title })}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* TAB 3: BUSCA NO LIVRO */}
        <TabsContent value="search" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="border-border/50 border-b p-2.5">
            <div className="relative">
              <Search className="text-muted-foreground absolute top-2 left-2.5 size-3.5" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('inspector.searchPlaceholder')}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1 p-2.5">
            {searchQuery.trim().length < 2 ? (
              <p className="text-muted-foreground py-8 text-center text-xs">
                {t('inspector.searchMinChars')}
              </p>
            ) : searchResults.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-xs">
                {t('inspector.searchNoResults', { query: searchQuery })}
              </p>
            ) : (
              <div className="space-y-1">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => onJumpToLocation(res.chapterId, res.paragraphIndex)}
                    className="hover:bg-accent/60 block w-full rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium">{res.chapterTitle}</p>
                    <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                      {res.before}
                      <mark className="bg-primary/20 text-foreground rounded px-0.5 font-medium">
                        {res.matchedText}
                      </mark>
                      {res.after}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Character Modal */}
      <AppDialog
        open={charDialogOpen}
        onOpenChange={setCharDialogOpen}
        title={editingCharId ? t('inspector.editCharacterTitle') : t('inspector.newCharacterTitle')}
        description={t('inspector.characterDialogDesc')}
        footer={
          <>
            <Button variant="outline" onClick={() => setCharDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="char-form" disabled={!charName.trim()}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="char-form" onSubmit={handleSaveCharacter} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="char-name">{t('inspector.charNameLabel')}</Label>
              <Input
                id="char-name"
                value={charName}
                onChange={(e) => setCharName(e.target.value)}
                placeholder="Ex: Eco"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="char-role">{t('inspector.charRoleLabel')}</Label>
              <Input
                id="char-role"
                value={charRole}
                onChange={(e) => setCharRole(e.target.value)}
                placeholder="Ex: O Guardião"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="char-aliases">{t('inspector.charAliasesLabel')}</Label>
            <Input
              id="char-aliases"
              value={charAliases}
              onChange={(e) => setCharAliases(e.target.value)}
              placeholder="Ex: Guardião, O Guardião"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="char-exclude">Ignorar expressões (separadas por vírgula)</Label>
            <Input
              id="char-exclude"
              value={charExcludeContexts}
              onChange={(e) => setCharExcludeContexts(e.target.value)}
              placeholder="Ex: rio Nilo, Eco do Vale"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Cor de destaque</Label>
            <div className="flex gap-2">
              {CHARACTER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setCharColor(color)}
                  className="size-6 rounded-full border-2 cursor-pointer"
                  style={{
                    backgroundColor: color,
                    borderColor: charColor === color ? 'currentColor' : 'transparent',
                  }}
                />
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="char-summary">Resumo / Essência</Label>
            <Textarea
              id="char-summary"
              value={charSummary}
              onChange={(e) => setCharSummary(e.target.value)}
              placeholder="Quem é esse personagem e o que ele representa na história?"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="char-visual">Estilo visual (para IA e ilustradores)</Label>
            <Textarea
              id="char-visual"
              value={charVisualStyle}
              onChange={(e) => setCharVisualStyle(e.target.value)}
              placeholder="Ex: Roupa, idade, traços marcantes, objetos..."
            />
          </div>
          {availableRefs.length > 0 && (
            <div className="space-y-1.5">
              <Label>Imagens de referência associadas</Label>
              <div className="flex flex-wrap gap-1.5">
                {availableRefs.map((refItem) => {
                  const selected = charRefImages.includes(refItem.name)
                  return (
                    <button
                      key={refItem.name}
                      type="button"
                      onClick={() => toggleCharRefImage(refItem.name)}
                      className={cn(
                        'rounded-md border px-2 py-1 text-xs transition-colors cursor-pointer',
                        selected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {refItem.name}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </form>
      </AppDialog>

      {/* Character Reference Lightbox */}
      <AppImageLightbox
        open={Boolean(refLightbox)}
        onClose={() => setRefLightbox(null)}
        title={refLightbox?.name || 'Referência Visual'}
        description="Imagem de referência associada ao personagem."
        imageUrl={refLightbox?.url}
        alt={refLightbox?.name}
      />

      {/* Tag Category Modal */}
      <AppDialog
        open={catDialogOpen}
        onOpenChange={setCatDialogOpen}
        title="Nova Categoria de Trecho"
        footer={
          <>
            <Button variant="outline" onClick={() => setCatDialogOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="cat-form" disabled={!catName.trim()}>
              Criar Categoria
            </Button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSaveCategory} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Nome da categoria</Label>
            <Input
              id="cat-name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Ex: Habilidade #12 — Escuta Empática"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Cor</Label>
            <div className="flex gap-2">
              {CHARACTER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setCatColor(color)}
                  className="size-6 rounded-full border-2 cursor-pointer"
                  style={{
                    backgroundColor: color,
                    borderColor: catColor === color ? 'currentColor' : 'transparent',
                  }}
                />
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-desc">Descrição</Label>
            <Textarea
              id="cat-desc"
              value={catDescription}
              onChange={(e) => setCatDescription(e.target.value)}
              placeholder="Quando usar esta etiqueta?"
            />
          </div>
        </form>
      </AppDialog>

      <AppDialog
        open={Boolean(editingMark) || creatingNote}
        onOpenChange={(open) => {
          if (!open) {
            setEditingMark(null)
            setCreatingNote(false)
          }
        }}
        title={creatingNote ? t('inspector.newChapterNoteTitle') : t('inspector.editMarkTitle')}
        description={creatingNote ? t('inspector.newChapterNoteDesc') : t('inspector.editMarkDesc')}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setEditingMark(null)
                setCreatingNote(false)
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="edit-mark-form"
              disabled={!markQuote.trim() && !markNote.trim()}
            >
              {t('common.saveChanges')}
            </Button>
          </>
        }
      >
        <form id="edit-mark-form" onSubmit={handleSaveMarkEdit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t('inspector.markCategoryLabel')}</Label>
            <Select value={markCategoryId} onValueChange={setMarkCategoryId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tags.categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-mark-quote">{t('inspector.markQuoteLabel')}</Label>
            <Textarea
              id="edit-mark-quote"
              value={markQuote}
              onChange={(e) => setMarkQuote(e.target.value)}
              rows={3}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-mark-note">{t('inspector.markNoteLabel')}</Label>
            <Textarea
              id="edit-mark-note"
              value={markNote}
              onChange={(e) => setMarkNote(e.target.value)}
              rows={3}
            />
          </div>
        </form>
      </AppDialog>
    </div>
  )
}
