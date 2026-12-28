import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, NotebookTabs, Bookmark, MapPin, Pencil, Plus, Search, StickyNote, Tag, Trash2 } from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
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
import { searchBookContent } from '@/lib/book-search'
import { buildCharacterMap } from '@/lib/character-detector'
import { captureMarkAnchor, resolveMarkAnchor } from '@/lib/mark-anchoring'
import { CommandMenu, createId } from '@ghost/ui/base'
import { CharacterAppearancesList } from '@/modules/characters/CharacterAppearancesList'
import type {
  BookChapter,
  BookTagsData,
  CharacterProfile,
  PassageMark,
  TagCategory,
} from '@/types/book'

export type InspectorTab = 'context' | 'marks' | 'appearances' | 'search'

interface BookInspectorPanelProps {
  onSemanticSearch?:()=>void
  onShowMarks?:()=>void
  chapters: BookChapter[]
  chaptersContent: Record<string, string>
  characters: CharacterProfile[]
  focusedCharacterId?: string | null
  activeChapterId: string | null
  tags: BookTagsData
  contextPanel?: ReactNode
  activeTab: InspectorTab
  onTabChange: (tab: InspectorTab) => void
  onUpdateTags: (tags: BookTagsData) => Promise<void>
  onJumpToLocation: (chapterId: string, paragraphIndex?: number) => void
}

const CATEGORY_COLORS = ['#2563eb', '#9333ea', '#059669', '#d97706', '#dc2626', '#db2777']

export function BookInspectorPanel({
  onSemanticSearch,onShowMarks,
  chapters,
  chaptersContent,
  characters,
  focusedCharacterId,
  activeChapterId,
  tags,
  contextPanel,
  activeTab,
  onTabChange,
  onUpdateTags,
  onJumpToLocation,
}: BookInspectorPanelProps) {
  const { t, locale } = useI18n()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>(focusedCharacterId || '')
  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all')

  const characterMap = useMemo(
    () => buildCharacterMap(chapters, chaptersContent, characters, tags.ignoredMentions || []),
    [chapters, chaptersContent, characters, tags.ignoredMentions],
  )

  useEffect(() => {
    if (focusedCharacterId && characters.some((c) => c.id === focusedCharacterId)) {
      setSelectedCharacterId(focusedCharacterId)
    }
  }, [focusedCharacterId, characters])

  const activeAppearanceEntry = useMemo(() => {
    if (characterMap.length === 0) return null
    return (
      characterMap.find((e) => e.character.id === selectedCharacterId) ||
      characterMap.find((e) => e.totalMentions > 0) ||
      characterMap[0]
    )
  }, [characterMap, selectedCharacterId])

  // Tag category form state
  const [catName, setCatName] = useState('')
  const [catColor, setCatColor] = useState('#059669')
  const [catDescription, setCatDescription] = useState('')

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
  const [noteChapter, setNoteChapter] = useState('')
  const [creatingNote, setCreatingNote] = useState(false)
  const [markCategoryId, setMarkCategoryId] = useState('')
  const [markQuote, setMarkQuote] = useState('')
  const [markNote, setMarkNote] = useState('')
  const [confirmDeleteMarkId, setConfirmDeleteMarkId] = useState<string | null>(null)

  function openNewChapterNoteDialog() {
    setEditingMark(null)
    setNoteChapter(activeChapterId || chapters[0]?.id || '')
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
      const targetChapterId = chapters.find(ch => ch.id === noteChapter)?.id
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
      setSelectedCategoryFilter('all')
      onTabChange('marks')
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

  return (
    <div className="flex h-full min-w-0 flex-col overflow-x-hidden">
      <Tabs
        value={activeTab}
        onValueChange={(v) => onTabChange(v as InspectorTab)}
        className="flex h-full min-w-0 flex-col"
      >
        <div className="shrink-0">
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
            <h2 className="font-serif text-xl font-semibold">{locale === 'en' ? 'Notebook' : 'Caderno'}</h2>
            {activeTab !== 'context' && <CommandMenu title={t('inspector.tabNotes')} trigger={
              <Button size="sm" className="gap-1.5 rounded-full px-3 text-xs">
                <Plus />{locale === 'en' ? 'Add' : 'Adicionar'}
              </Button>
            } sections={[{ items: [
              chapters.length > 0 && { label: t('inspector.newChapterNote'), icon: <StickyNote />, run: openNewChapterNoteDialog },
              { label: t('inspector.newCategory'), icon: <Tag />, run: () => setCatDialogOpen(true) },
            ] }]} />}
          </div>
          <TabsList className="desk-tabs notebook-tabs">
            <TabsTrigger value="marks" className="h-7 flex-1 gap-1.5 px-2 text-xs" title={t('inspector.tabNotesTitle')}>
              <Bookmark className="size-3.5 shrink-0" />
              <span className="truncate">{t('inspector.tabNotes')}</span>
              {tags.marks.length > 0 && (
                <span className="bg-primary text-primary-foreground absolute top-1 right-1 rounded-full px-1.5 text-xs font-semibold tabular-nums">
                  {tags.marks.length}
                </span>
              )}
            </TabsTrigger>
            {contextPanel && <TabsTrigger value="context" title={t('editor.ctxTitle')}>
              <NotebookTabs /><span>{t('editor.ctxTab')}</span>
            </TabsTrigger>}
            <TabsTrigger value="appearances" className="h-7 flex-1 gap-1.5 px-2 text-xs" title={t('inspector.tabAppearancesTitle')}>
              <MapPin className="size-3.5 shrink-0" />
              <span className="truncate">{t('inspector.tabAppearances')}</span>
            </TabsTrigger>
            <TabsTrigger value="search" className="h-7 flex-1 gap-1.5 px-2 text-xs" title={t('inspector.tabSearchTitle')}>
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{t('inspector.tabSearch')}</span>
            </TabsTrigger>
          </TabsList>
          {onShowMarks && (activeTab==='marks'||activeTab==='appearances') &&
            <Button size="sm" variant="ghost" onClick={onShowMarks}>{t('editor.modeMapped')}</Button>}
        </div>

        {contextPanel && <TabsContent value="context" className="mt-0 flex min-h-0 flex-1 flex-col">
          {contextPanel}
        </TabsContent>}
        {/* TAB 1: TRECHOS MARCADOS */}
        <TabsContent value="marks" className="mt-0 flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="border-border/50 flex min-w-0 items-center justify-between gap-1.5 border-b px-2.5 py-2">
            <Select value={selectedCategoryFilter} onValueChange={(v) => v !== null && setSelectedCategoryFilter(v)}>
              <SelectTrigger className="h-9 min-w-0 flex-1 rounded-xl bg-muted/35 text-sm shadow-none">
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
          </div>

          <ScrollArea className="min-h-0 flex-1 p-3">
            {filteredMarks.length === 0 ? (
              <div className="desk-welcome space-y-3 px-3 py-7 text-center">
                <Bookmark className="text-primary mx-auto" />
                <h3 className="font-serif text-lg font-semibold">{t('inspector.tabNotesTitle')}</h3>
                <p className="text-muted-foreground text-xs leading-relaxed">{t('inspector.emptyMarks')}</p>
                {chapters.length > 0 && (
                  <Button size="sm" variant="outline" onClick={openNewChapterNoteDialog}>
                    <StickyNote />{t('inspector.newChapterNote')}
                  </Button>
                )}
              </div>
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
                            onClick={() => setConfirmDeleteMarkId(mark.id)}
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
              <Search className="text-muted-foreground absolute top-3 left-3 size-4" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('inspector.searchPlaceholder')}
                aria-label={t('inspector.searchPlaceholder')} className="h-10 rounded-xl pl-9 text-sm"
              />
            </div>
            {onSemanticSearch && <Button size="sm" variant="ghost" onClick={onSemanticSearch}>{locale==='en'?'Search by meaning':'Buscar por significado'}</Button>}
          </div>

          <ScrollArea className="min-h-0 flex-1 p-2.5">
            {searchQuery.trim().length < 2 ? (
              <div className="desk-welcome space-y-3 px-3 py-7 text-center">
                <Search className="text-primary mx-auto" />
                <h3 className="font-serif text-lg font-semibold">{t('inspector.tabSearchTitle')}</h3>
                <p className="text-muted-foreground text-sm">{t('inspector.searchMinChars')}</p>
              </div>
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

        {/* TAB 2: APARIÇÕES DE PERSONAGENS */}
        <TabsContent value="appearances" className="mt-0 flex min-h-0 flex-1 flex-col">
          <div className="border-border/50 border-b px-3 py-2">
            {characterMap.length === 0 ? (
              <div className="desk-welcome space-y-3 px-3 py-7 text-center">
                <MapPin className="text-primary mx-auto" />
                <h3 className="font-serif text-lg font-semibold">{t('inspector.tabAppearances')}</h3>
                <p className="text-muted-foreground text-sm">{t('overview.charactersEmpty')}</p>
              </div>
            ) : (
              <Select
                value={activeAppearanceEntry?.character.id || ''}
                onValueChange={(v) => v !== null && setSelectedCharacterId(v)}
              >
                <SelectTrigger className="h-10 w-full rounded-xl text-sm">
                  <SelectValue placeholder={t('inspector.selectCharacterPh')} />
                </SelectTrigger>
                <SelectContent>
                  {characterMap.map((entry) => (
                    <SelectItem key={entry.character.id} value={entry.character.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: entry.character.color }}
                        />
                        <span>{entry.character.name}</span>
                        <span className="text-muted-foreground">({entry.totalMentions})</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <ScrollArea className="min-h-0 flex-1 px-3 py-3">
            {activeAppearanceEntry && (
              <CharacterAppearancesList
                entry={activeAppearanceEntry}
                compact
                onJumpToLocation={onJumpToLocation}
              />
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Tag Category Modal */}
      <AppDialog
        open={catDialogOpen}
        onOpenChange={setCatDialogOpen}
        title={t('inspector.newCategoryTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setCatDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="cat-form" disabled={!catName.trim()}>
              {t('inspector.createCategoryBtn')}
            </Button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSaveCategory} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">{t('inspector.categoryNameLabel')}</Label>
            <Input
              id="cat-name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder={t('inspector.categoryNamePh')}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t('inspector.categoryColorLabel')}</Label>
            <div className="flex gap-2">
              {CATEGORY_COLORS.map((color) => (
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
            <Label htmlFor="cat-desc">{t('inspector.categoryDescLabel')}</Label>
            <Textarea
              id="cat-desc"
              value={catDescription}
              onChange={(e) => setCatDescription(e.target.value)}
              placeholder={t('inspector.categoryDescPh')}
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
          {creatingNote && (
            <div className="space-y-1.5">
              <Label htmlFor="note-chapter">{locale === 'en' ? 'Chapter' : 'Capítulo'}</Label>
              <Select value={noteChapter} onValueChange={value => value && setNoteChapter(value)}>
                <SelectTrigger id="note-chapter" className="w-full">
                  <SelectValue>{chapters.find(ch => ch.id === noteChapter)?.title}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {chapters.map(ch => <SelectItem key={ch.id} value={ch.id}>{ch.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {tags.categories.length > 0 && <div className="space-y-1.5">
            <Label>{t('inspector.markCategoryLabel')}</Label>
            <Select value={markCategoryId} onValueChange={(v) => v !== null && setMarkCategoryId(v)}>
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
          </div>}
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

      <AppConfirmDialog
        open={Boolean(confirmDeleteMarkId)}
        onOpenChange={(open) => !open && setConfirmDeleteMarkId(null)}
        title={t('inspector.deleteMarkConfirmTitle')}
        description={t('inspector.deleteMarkConfirmDesc')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          if (confirmDeleteMarkId) {
            void handleDeleteMark(confirmDeleteMarkId)
            setConfirmDeleteMarkId(null)
          }
        }}
      />
    </div>
  )
}
