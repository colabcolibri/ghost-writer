import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  History,
  Layers,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'
import {
  AppDialog,
  AppShell,
  Badge,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TooltipProvider,
} from '@/components'
import { useBookPagination } from '@/hooks/use-book-pagination'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import { useBookStudio } from '@/hooks/use-book-studio'
import { useTheme } from '@/hooks/use-theme'
import { useI18n } from '@/i18n'
import { captureMarkAnchor } from '@/lib/mark-anchoring'
import { GitHistoryDialog, createId } from '@ghost/ui'
import { StudioAgentDrawer, type QueuedAgentPrompt } from '@/modules/agent/StudioAgentDrawer'
import { ChapterEditorView, type EditorMode, type JumpTarget } from '@/modules/editor/ChapterEditorView'
import { PdfPreviewDialog } from '@/modules/editorial/PdfPreviewDialog'
import type { PreviewLayoutMode } from '@/modules/editorial/page-templates'
import { type AssetSection, BookAssetsTab } from '@/modules/inspector/BookAssetsTab'
import { BookCharactersView } from '@/modules/characters/BookCharactersView'
import { BookConceptsView } from '@/modules/concepts/BookConceptsView'
import { BookIllustrationsView } from '@/modules/illustrations/BookIllustrationsView'
import { BookInspectorPanel, type InspectorTab } from '@/modules/inspector/BookInspectorPanel'
import { PublicHomeView } from '@/modules/home/PublicHomeView'
import { BookLibraryView } from '@/modules/library/BookLibraryView'
import { SettingsDialog } from '@/modules/library/SettingsDialog'
import { UpdateCheckerControl } from '@/modules/system/UpdateCheckerControl'
import { useLiveSync } from '@/hooks/use-live-sync'
import { bookRepository } from '@/lib/book-repository'
import { BookOverviewView } from '@/modules/overview/BookOverviewView'
import { BookStructureSidebar } from '@/modules/structure/BookStructureSidebar'
import { StudioHeaderMenu } from '@/modules/studio/StudioHeaderMenu'
import { StylesheetView } from '@/modules/stylesheet/StylesheetView'
import { McpDocsView } from '@/modules/mcp/McpDocsView'
import { BookThreadsView } from '@/modules/threads/BookThreadsView'
import { StoryViewerView } from '@/modules/viewer/StoryViewerView'
import type { BookChapter } from '@/types/book'

function readInitialUrlState() {
  const params = new URLSearchParams(window.location.search)
  const story = params.get('story')
  const book = params.get('book')
  const studio = params.get('studio') === '1' || Boolean(book)
  const rawView = params.get('view')
  const view: 'overview' | 'characters' | 'illustrations' | 'threads' | 'chapter' =
    rawView === 'overview' ||
    rawView === 'characters' ||
    rawView === 'illustrations' ||
    rawView === 'threads'
      ? rawView
      : 'chapter'
  const chapter = params.get('chapter')
  const rawMode = params.get('mode')
  const mode: EditorMode =
    rawMode === 'mapped' || rawMode === 'editorial' ? rawMode : 'write'
  const layoutMode: PreviewLayoutMode =
    params.get('layout') === 'continuous' ? 'continuous' : 'paginated'
  const rawPanel = params.get('panel')
  const panel: InspectorTab =
    rawPanel === 'search' || rawPanel === 'appearances' ? rawPanel : 'marks'
  const assetsTab: AssetSection =
    params.get('assetsTab') === 'references' ? 'references' : 'assets'
  const focusedChar = params.get('char')
  const sidebarOpen = params.get('sidebar') !== '0'
  const inspectorOpen = params.get('inspector') !== '0'
  return {
    story,
    studio,
    book,
    view,
    chapter,
    mode,
    layoutMode,
    panel,
    assetsTab,
    focusedChar,
    sidebarOpen,
    inspectorOpen,
  }
}

export function App() {
  const { t } = useI18n()
  const { theme, toggleTheme } = useTheme()
  const [route, setRoute] = useState<string>(() => window.location.pathname)
  const initialUrl = useState(readInitialUrlState)[0]

  const {
    books,
    loadingList,
    activeBookId,
    bundle,
    loadingBook,
    saveState,
    error,
    refreshBooks,
    openBook,
    closeBook,
    createBook,
    updateMeta,
    updateChapterContent,
    deleteChapter,
    updateCharacters,
    updateTags,
    updateIllustrations,
  } = useBookStudio()

  const [publicStoryId, setPublicStoryId] = useState<string | null>(initialUrl.story)
  const [studioMode, setStudioMode] = useState<boolean>(initialUrl.studio)
  const [activeView, setActiveView] = useState<'overview' | 'characters' | 'illustrations' | 'threads' | 'chapter'>(initialUrl.view)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(initialUrl.chapter)
  const [editorMode, setEditorMode] = useState<EditorMode>(initialUrl.mode)
  const [layoutMode, setLayoutMode] = useState<PreviewLayoutMode>(initialUrl.layoutMode)
  const [focusedCharacterId, setFocusedCharacterId] = useState<string | null>(initialUrl.focusedChar)
  const [scrollSpyChapterId, setScrollSpyChapterId] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0)

  useLiveSync(
    ['history', 'chapters', 'threads', 'meta', 'characters', 'tags', 'illustrations'],
    () => {
      setHistoryRefreshSignal((n) => n + 1)
    },
    { enabled: historyOpen, ignoreLocalWrites: false },
  )
  const [agentChatOpen, setAgentChatOpen] = useState<boolean>(() => {
    try {
      const val =
        window.localStorage.getItem('gw:agent-chat-open') ??
        window.localStorage.getItem('atelie:agent-chat-open')
      return val === '1'
    } catch {
      return false
    }
  })
  const [queuedAgentPrompt, setQueuedAgentPrompt] = useState<QueuedAgentPrompt | null>(null)
  const [imagePickerOpen, setImagePickerOpen] = useState(false)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(initialUrl.panel)
  const [assetsSection, setAssetsSection] = useState<AssetSection>(initialUrl.assetsTab)
  const [jumpTarget, setJumpTarget] = useState<JumpTarget | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(initialUrl.sidebarOpen)
  const [inspectorOpen, setInspectorOpen] = useState(initialUrl.inspectorOpen)
  const [pdfPreviewScope, setPdfPreviewScope] = useState<'chapter' | 'book' | null>(null)
  const bookPagination = useBookPagination(
    bundle?.meta || null,
    bundle?.chaptersContent || {},
    editorMode === 'editorial' || Boolean(pdfPreviewScope),
  )

  useEffect(() => {
    try {
      window.localStorage.setItem('gw:agent-chat-open', agentChatOpen ? '1' : '0')
    } catch {
      // ignore
    }
  }, [agentChatOpen])

  useEffect(() => {
    if (initialUrl.book && !activeBookId) {
      void openBook(initialUrl.book)
    }
  }, [])

  useEffect(() => {
    if (route === '/stylesheet' || route === '/mcp-guide') return
    const params = new URLSearchParams()
    if (bundle) {
      params.set('book', bundle.meta.id)
      params.set('view', activeView)
      if (activeChapterId) params.set('chapter', activeChapterId)
      params.set('mode', editorMode)
      if (editorMode === 'editorial') params.set('layout', layoutMode)
      params.set('panel', inspectorTab)
      if (activeView === 'illustrations') params.set('assetsTab', assetsSection)
      if (focusedCharacterId) params.set('char', focusedCharacterId)
      if (!sidebarOpen) params.set('sidebar', '0')
      if (!inspectorOpen) params.set('inspector', '0')
    } else if (publicStoryId) {
      params.set('story', publicStoryId)
    } else if (studioMode) {
      params.set('studio', '1')
    }
    const qs = params.toString()
    const basePath = window.location.pathname || '/'
    const nextUrl = qs ? `${basePath}?${qs}` : basePath
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState({}, '', nextUrl)
    }
  }, [
    route,
    bundle?.meta.id,
    publicStoryId,
    studioMode,
    activeView,
    activeChapterId,
    editorMode,
    layoutMode,
    inspectorTab,
    assetsSection,
    focusedCharacterId,
    sidebarOpen,
    inspectorOpen,
  ])

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === '.') {
        event.preventDefault()
        setAgentChatOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function navigate(path: string) {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path)
    }
    setRoute(path)
  }

  useEffect(() => {
    if (!bundle) {
      return
    }
    const firstChapter = [...bundle.meta.chapters].sort((a, b) => a.order - b.order)[0]
    setActiveChapterId((prev) =>
      prev && bundle.meta.chapters.some((c) => c.id === prev) ? prev : firstChapter?.id || null,
    )
  }, [bundle?.meta.id])

  if (route === '/stylesheet') {
    return (
      <TooltipProvider>
        <StylesheetView
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigate('/')}
        />
      </TooltipProvider>
    )
  }

  if (route === '/mcp-guide') {
    return (
      <TooltipProvider>
        <McpDocsView
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigate('/')}
        />
      </TooltipProvider>
    )
  }

  function openStudioInNewTab(bookId?: string) {
    const basePath = window.location.pathname || '/'
    const url = bookId
      ? `${basePath}?studio=1&book=${encodeURIComponent(bookId)}`
      : `${basePath}?studio=1`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function openReaderInNewTab(bookId: string) {
    const basePath = window.location.pathname || '/'
    const url = `${basePath}?story=${encodeURIComponent(bookId)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  if (publicStoryId && !bundle) {
    return (
      <TooltipProvider>
        <StoryViewerView storyId={publicStoryId} />
      </TooltipProvider>
    )
  }

  if (!bundle && !studioMode) {
    return (
      <TooltipProvider>
        <PublicHomeView
          onOpenStory={(storyId) => {
            setStudioMode(false)
            setPublicStoryId(storyId)
          }}
          onOpenStudio={() => openStudioInNewTab()}
        />
      </TooltipProvider>
    )
  }

  if (!bundle) {
    return (
      <TooltipProvider>
        <BookLibraryView
          books={books}
          loading={loadingList || loadingBook}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackHome={() => {
            setStudioMode(false)
            setPublicStoryId(null)
          }}
          onOpenStylesheet={() => navigate('/stylesheet')}
          onOpenMcpDocs={() => window.open('/mcp-guide', '_blank', 'noopener,noreferrer')}
          onOpenBook={openBook}
          onCreateBook={createBook}
          onRefreshBooks={refreshBooks}
        />
      </TooltipProvider>
    )
  }

  const activeChapter = bundle.meta.chapters.find((c) => c.id === activeChapterId) || null

  function handleSelectChapter(chapterId: string) {
    setJumpTarget(null)
    setActiveChapterId(chapterId)
    setActiveView('chapter')
  }

  function handleJumpToLocation(chapterId: string, paragraphIndex?: number) {
    setActiveChapterId(chapterId)
    setActiveView('chapter')
    if (typeof paragraphIndex === 'number') {
      setJumpTarget({ chapterId, paragraphIndex, token: Date.now() })
    }
  }

  function handleUpdateChapterMeta(chapterId: string, patch: Partial<BookChapter>) {
    if (!bundle) return
    const nextMeta = {
      ...bundle.meta,
      chapters: bundle.meta.chapters.map((ch) => (ch.id === chapterId ? { ...ch, ...patch } : ch)),
    }
    void updateMeta(nextMeta)
  }

  function handleAddPassageMark(
    chapterId: string,
    mark: { categoryId: string; quote: string; note: string },
  ) {
    if (!bundle) return
    const nextTags = {
      ...bundle.tags,
      marks: [
        {
          id: createId('mark'),
          chapterId,
          categoryId: mark.categoryId,
          quote: mark.quote,
          note: mark.note,
          ...captureMarkAnchor(bundle.chaptersContent[chapterId] || '', mark.quote),
          createdAt: new Date().toISOString(),
        },
        ...bundle.tags.marks,
      ],
    }
    void updateTags(nextTags)
  }

  function handleDismissMention(
    chapterId: string,
    mention: { characterId: string; snippet: string },
  ) {
    if (!bundle) return
    const existing = bundle.tags.ignoredMentions || []
    const nextTags = {
      ...bundle.tags,
      ignoredMentions: [
        ...existing,
        {
          id: createId('ign'),
          chapterId,
          characterId: mention.characterId,
          snippet: mention.snippet,
        },
      ],
    }
    void updateTags(nextTags)
  }

  function handleRestoreIgnoredMention(mentionId?: string, chapterId?: string) {
    if (!bundle) return
    const existing = bundle.tags.ignoredMentions || []
    const nextIgnored = mentionId
      ? existing.filter((m) => m.id !== mentionId)
      : chapterId
        ? existing.filter((m) => m.chapterId !== chapterId)
        : existing
    void updateTags({
      ...bundle.tags,
      ignoredMentions: nextIgnored,
    })
  }

  return (
    <TooltipProvider>
      <AppShell
        sidebarOpen={sidebarOpen}
        inspectorOpen={inspectorOpen}
        resizablePanels
        sidebarDefaultWidth={272}
        sidebarMinWidth={210}
        sidebarMaxWidth={420}
        inspectorDefaultWidth={348}
        inspectorMinWidth={290}
        inspectorMaxWidth={560}
        minMainWidth={360}
        panelStorageKey="ghost-writer:panels"
        header={
          <>
            <div className="flex min-w-0 items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                title={sidebarOpen ? t('app.hideSidebar') : t('app.showSidebar')}
                onClick={() => setSidebarOpen((v) => !v)}
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="size-4" />
                ) : (
                  <PanelLeftOpen className="size-4" />
                )}
              </Button>
              <Button variant="ghost" size="sm" className="h-8 shrink-0 px-2.5 text-xs" onClick={closeBook}>
                <ArrowLeft className="size-3.5" />
                {t('app.backLibrary')}
              </Button>
              <div className="bg-border/70 h-4 w-px shrink-0" />
              {(() => {
                const activeSummary = books.find((b) => b.id === bundle.meta.id)
                const collectionBooks = activeSummary?.collectionId
                  ? books
                      .filter((b) => b.collectionId === activeSummary.collectionId)
                      .sort((a, b) => (a.tomeNumber ?? 0) - (b.tomeNumber ?? 0))
                  : []
                if (activeSummary?.collectionId && collectionBooks.length > 0) {
                  const showCollectionPrefix =
                    activeSummary.collectionTitle &&
                    activeSummary.collectionTitle.trim().toLowerCase() !==
                      bundle.meta.title.trim().toLowerCase()
                  return (
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Layers
                        className="text-primary size-4 shrink-0"
                        aria-label={activeSummary.collectionTitle}
                      />
                      {showCollectionPrefix && (
                        <span className="text-muted-foreground hidden items-center gap-1.5 text-xs md:inline-flex">
                          <span className="max-w-32 truncate">{activeSummary.collectionTitle}</span>
                          <span className="opacity-40">/</span>
                        </span>
                      )}
                      <Select
                        value={bundle.meta.id}
                        onValueChange={(nextId) => {
                          if (nextId && nextId !== bundle.meta.id) {
                            setActiveChapterId(null)
                            void openBook(nextId)
                          }
                        }}
                      >
                        <SelectTrigger
                          title={bundle.meta.title}
                          className="h-8 max-w-[260px] gap-1.5 border-transparent bg-transparent px-2 text-left whitespace-nowrap shadow-none hover:bg-accent/60 sm:max-w-[380px] [&_[data-slot=select-value]]:flex [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:items-center [&_[data-slot=select-value]]:gap-1.5 [&_[data-slot=select-value]]:overflow-hidden"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {collectionBooks.map((colBook, idx) => (
                            <SelectItem key={colBook.id} value={colBook.id}>
                              <span className="text-muted-foreground shrink-0 font-sans text-xs font-medium">
                                {t('collections.tomeBadge', {
                                  order: colBook.tomeNumber ?? idx + 1,
                                })}
                              </span>
                              <span className="text-muted-foreground/50 shrink-0 font-sans text-xs">
                                ·
                              </span>
                              <span className="truncate font-serif text-sm font-semibold">
                                {colBook.title}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )
                }
                return (
                  <div className="flex min-w-0 items-center gap-2">
                    <BookOpen className="text-muted-foreground size-4 shrink-0" />
                    <span className="truncate font-serif text-base font-semibold">
                      {bundle.meta.title}
                    </span>
                  </div>
                )
              })()}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {error && <Badge variant="destructive">{error}</Badge>}
              <span
                className="text-muted-foreground mr-1 inline-flex items-center gap-1.5 text-xs"
                title={
                  saveState === 'saving'
                    ? t('app.saving')
                    : saveState === 'error'
                      ? t('app.saveError')
                      : t('app.saved')
                }
              >
                {saveState === 'saving' ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : saveState === 'error' ? (
                  <span className="text-destructive">{t('app.saveError')}</span>
                ) : (
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                )}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs"
                onClick={() => setHistoryOpen(true)}
                title={t('history.title')}
              >
                <History className="size-3.5" />
                <span className="hidden md:inline">{t('app.historyButton')}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs"
                onClick={() => openReaderInNewTab(bundle.meta.id)}
              >
                <ExternalLink className="size-3.5" />
                <span className="hidden md:inline">{t('app.openReader')}</span>
              </Button>
              <div className="bg-border/70 mx-0.5 h-4 w-px shrink-0" />
              <UpdateCheckerControl variant="badge" />
              <StudioHeaderMenu
                theme={theme}
                onToggleTheme={toggleTheme}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenStylesheet={() => navigate('/stylesheet')}
                onOpenMcpDocs={() => window.open('/mcp-guide', '_blank', 'noopener,noreferrer')}
              />
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                title={inspectorOpen ? t('app.hideInspector') : t('app.showInspector')}
                onClick={() => setInspectorOpen((v) => !v)}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="size-4" />
                ) : (
                  <PanelRightOpen className="size-4" />
                )}
              </Button>
            </div>
          </>
        }
        sidebar={
          <BookStructureSidebar
            meta={bundle.meta}
            chaptersContent={bundle.chaptersContent}
            charactersCount={bundle.characters.length}
            illustrationsCount={bundle.illustrations.length}
            activeView={activeView}
            activeChapterId={
              editorMode === 'mapped' && scrollSpyChapterId ? scrollSpyChapterId : activeChapterId
            }
            onSelectOverview={() => setActiveView('overview')}
            onSelectCharacters={() => setActiveView('characters')}
            onSelectIllustrations={() => setActiveView('illustrations')}
            onSelectThreads={() => setActiveView('threads')}
            onSelectChapter={handleSelectChapter}
            onUpdateMeta={updateMeta}
            onCreateChapterContent={updateChapterContent}
            onDeleteChapter={deleteChapter}
          />
        }
        inspector={
          <BookInspectorPanel
            chapters={bundle.meta.chapters}
            chaptersContent={bundle.chaptersContent}
            characters={bundle.characters}
            focusedCharacterId={focusedCharacterId}
            activeChapterId={activeView === 'chapter' ? activeChapterId : null}
            tags={bundle.tags}
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            onUpdateTags={updateTags}
            onJumpToLocation={handleJumpToLocation}
          />
        }
      >
        {activeView === 'overview' ? (
          <BookOverviewView
            bundle={bundle}
            onOpenChapter={handleSelectChapter}
            onUpdateMeta={updateMeta}
            onOpenPdfPreview={() => setPdfPreviewScope('book')}
          />
        ) : activeView === 'characters' ? (
          bundle.meta.bookKind === 'nonfiction' ? (
            <BookConceptsView
              bundle={bundle}
              focusedConceptId={focusedCharacterId}
              onFocusConcept={setFocusedCharacterId}
              onUpdateConcepts={updateCharacters}
              onJumpToLocation={handleJumpToLocation}
            />
          ) : (
            <BookCharactersView
              bundle={bundle}
              focusedCharacterId={focusedCharacterId}
              onFocusCharacter={setFocusedCharacterId}
              onUpdateCharacters={updateCharacters}
              onJumpToLocation={handleJumpToLocation}
            />
          )
        ) : activeView === 'illustrations' ? (
          <BookIllustrationsView
            bundle={bundle}
            assetsSection={assetsSection}
            onAssetsSectionChange={setAssetsSection}
            onUpdateIllustrations={updateIllustrations}
            onOpenChapter={handleSelectChapter}
            onJumpToLocation={handleJumpToLocation}
          />
        ) : activeView === 'threads' ? (
          <BookThreadsView
            bundle={bundle}
            onOpenChapter={handleSelectChapter}
            onOpenInAgentChat={(prompt, displayLabel) => {
              setQueuedAgentPrompt({ id: Date.now(), prompt, displayLabel })
              setAgentChatOpen(true)
            }}
          />
        ) : !activeChapter ? (
          <BookOverviewView
            bundle={bundle}
            onOpenChapter={handleSelectChapter}
            onUpdateMeta={updateMeta}
            onOpenPdfPreview={() => setPdfPreviewScope('book')}
          />
        ) : (
          <ChapterEditorView
            bookMeta={bundle.meta}
            chapter={activeChapter}
            content={bundle.chaptersContent[activeChapter.id] || ''}
            chaptersContent={bundle.chaptersContent}
            characters={bundle.characters}
            categories={bundle.tags.categories}
            chapterMarks={bundle.tags.marks.filter((m) => m.chapterId === activeChapter.id)}
            allMarks={bundle.tags.marks}
            ignoredMentions={bundle.tags.ignoredMentions || []}
            jumpTarget={jumpTarget}
            mode={editorMode}
            layoutMode={layoutMode}
            chapterStartPages={bookPagination.startPages}
            onChangeMode={(nextMode) => {
              setEditorMode(nextMode)
              if (nextMode !== 'mapped') setScrollSpyChapterId(null)
            }}
            onChangeLayoutMode={setLayoutMode}
            onChangeContent={(text) => updateChapterContent(activeChapter.id, text)}
            onUpdateChapterMeta={(patch) => handleUpdateChapterMeta(activeChapter.id, patch)}
            onAddPassageMark={(mark) => handleAddPassageMark(activeChapter.id, mark)}
            onDismissMention={(mention) => handleDismissMention(activeChapter.id, mention)}
            onRestoreIgnoredMention={handleRestoreIgnoredMention}
            onSelectCharacter={(charId) => setFocusedCharacterId(charId)}
            onSelectChapter={(id) => {
              setScrollSpyChapterId(null)
              handleSelectChapter(id)
            }}
            onSyncActiveChapter={(chapterId) => setScrollSpyChapterId(chapterId)}
            onUpdateLayoutConfig={(layoutConfig) =>
              void updateMeta({ ...bundle.meta, layoutConfig })
            }
            onUpdateCoverConfig={(coverConfig) =>
              void updateMeta({ ...bundle.meta, coverConfig })
            }
            onUpdateCatalogData={(catalogData) =>
              updateMeta({ ...bundle.meta, catalogData })
            }
            onOpenPdfPreview={(scope) => setPdfPreviewScope(scope)}
            onOpenImagePicker={() => setImagePickerOpen(true)}
            onOpenInAgentChat={(prompt, displayLabel) => {
              setQueuedAgentPrompt({ id: Date.now(), prompt, displayLabel })
              setAgentChatOpen(true)
            }}
          />
        )}
      </AppShell>

      <PdfPreviewDialog
        open={Boolean(pdfPreviewScope)}
        onOpenChange={(open) => !open && setPdfPreviewScope(null)}
        bookMeta={bundle.meta}
        chaptersToRender={
          pdfPreviewScope === 'chapter' && activeChapter
            ? activeChapter.kind === 'promo'
              ? [activeChapter]
              : [
                  activeChapter,
                  ...[...bundle.meta.chapters]
                    .filter((c) => c.kind === 'promo' && c.promoEnabled !== false)
                    .sort((a, b) => a.order - b.order),
                ]
            : [...bundle.meta.chapters].sort((a, b) => a.order - b.order)
        }
        chaptersContent={bundle.chaptersContent}
        chapterStartPages={bookPagination.startPages}
        blankBeforeChapters={bookPagination.blankBefore}
        title={
          pdfPreviewScope === 'chapter' && activeChapter
            ? t('app.pdfTitleChapter', { title: activeChapter.title })
            : t('app.pdfTitleBook', { title: bundle.meta.title })
        }
      />

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={() => {
          void refreshBooks()
        }}
      />

      <GitHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        projectLabel={bundle.meta.title}
        refreshSignal={historyRefreshSignal}
        onLoadHistory={async () => {
          const res = await bookRepository.getHistory(bundle.meta.id)
          return {
            entries: res.entries,
            working: res.workingChanges ?? { dirtyCount: 0, diff: '' },
          }
        }}
        onLoadDiff={async ({ from, to, file }) => {
          const res = await bookRepository.getHistoryDiff(bundle.meta.id, from, to, file)
          return res.diff || ''
        }}
        onSaveSnapshot={(message) => bookRepository.createSnapshot(bundle.meta.id, message)}
        onRestore={async ({ ref, file }) => {
          await bookRepository.restoreHistory(bundle.meta.id, ref, file)
          await openBook(bundle.meta.id)
        }}
      />

      <StudioAgentDrawer
        open={agentChatOpen}
        onToggle={() => setAgentChatOpen((v) => !v)}
        onClose={() => setAgentChatOpen(false)}
        context={{
          bookId: bundle.meta.id,
          bookTitle: bundle.meta.title,
          bookKind: resolveBookKind(bundle.meta),
          chapterId: activeView === 'chapter' ? activeChapter?.id : undefined,
          chapterTitle: activeView === 'chapter' ? activeChapter?.title : undefined,
          activeView,
          activeViewLabel: (() => {
            const labels = getBookKindLabels(resolveBookKind(bundle.meta), t)
            return activeView === 'threads'
              ? labels.threadsNav
              : activeView === 'characters'
                ? labels.castNav
                : activeView === 'illustrations'
                  ? labels.illustrationsNav
                  : activeView === 'overview'
                    ? t('sidebar.overview')
                    : undefined
          })(),
        }}
        queuedPrompt={queuedAgentPrompt}
        onConsumeQueuedPrompt={() => setQueuedAgentPrompt(null)}
        onNavigateGwLink={(href) => {
          const routePart = href.replace(/^gw:\/\//i, '').replace(/^\/+/, '')
          const [kind, target] = routePart.split('/')
          if (kind === 'chapter' && target) {
            handleSelectChapter(decodeURIComponent(target))
          } else if (kind === 'character' && target) {
            setFocusedCharacterId(decodeURIComponent(target))
            setActiveView('characters')
          } else if (kind === 'characters') {
            setActiveView('characters')
          } else if (kind === 'threads' || kind === 'coherence' || kind === 'canon') {
            setActiveView('threads')
          } else if (kind === 'illustrations') {
            setActiveView('illustrations')
          } else if (kind === 'overview') {
            setActiveView('overview')
          }
        }}
      />

      <AppDialog
        open={imagePickerOpen}
        onOpenChange={setImagePickerOpen}
        title={t('assets.insertTitle')}
        description={t('assets.insertDesc')}
        maxWidthClass="w-[92vw] sm:max-w-5xl h-[82vh]"
        scrollable={false}
        footer={
          <Button variant="outline" onClick={() => setImagePickerOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
          <BookAssetsTab
            bookId={bundle.meta.id}
            chapters={bundle.meta.chapters}
            chaptersContent={bundle.chaptersContent}
            hasActiveChapter={Boolean(activeChapter)}
            section={assetsSection}
            layout="grid"
            onSectionChange={setAssetsSection}
            onInsertMarkdown={(snippet) => {
              if (!activeChapter) return
              const currentText = bundle.chaptersContent[activeChapter.id] || ''
              const separator = currentText.endsWith('\n\n')
                ? ''
                : currentText.endsWith('\n')
                  ? '\n'
                  : '\n\n'
              updateChapterContent(activeChapter.id, `${currentText}${separator}${snippet}\n\n`)
              setImagePickerOpen(false)
            }}
            onJumpToLocation={(chId, pIdx) => {
              setImagePickerOpen(false)
              handleJumpToLocation(chId, pIdx)
            }}
          />
        </div>
      </AppDialog>
    </TooltipProvider>
  )
}

export default App
