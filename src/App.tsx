import { ChapterConflictDialog } from '@/modules/editor/ChapterConflictDialog'
import { isShowcase } from '@/lib/edition'
import { ChapterContextPanel } from '@/modules/inspector/ChapterContextPanel'
import { useChapterContext } from '@/modules/inspector/use-chapter-context'
import { useCoauthorPlacement } from '@/modules/agent/use-coauthor-window'
import type { OverviewTarget } from '@/modules/overview/BookOverviewView'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  ChevronDown,
  FileDown,
  PanelsTopLeft,
  Settings2,
  Globe,
  BookImage,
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
import { CommandMenu, GitHistoryDialog, createId, StudioTools, type StudioCommand } from '@ghost/ui'
import { StudioAgentDrawer, type AgentView, type QueuedAgentPrompt } from '@/modules/agent/StudioAgentDrawer'
import type { EditorMode, JumpTarget } from '@/modules/editor/ChapterEditorView'
import type { PreviewLayoutMode } from '@/modules/editorial/page-templates'
import { type AssetSection, BookAssetsTab } from '@/modules/inspector/BookAssetsTab'
import { BookInspectorPanel, type InspectorTab } from '@/modules/inspector/BookInspectorPanel'
import { SettingsDialog } from '@/modules/library/SettingsDialog'
import { UpdateCheckerControl } from '@/modules/system/UpdateCheckerControl'
import { useLiveSync } from '@/hooks/use-live-sync'
import { bookRepository } from '@/lib/book-repository'
import { BookStructureSidebar } from '@/modules/structure/BookStructureSidebar'
import { StudioHeaderMenu } from '@/modules/studio/StudioHeaderMenu'
import type { BookChapter } from '@/types/book'

const BookCharactersView = lazy(() => import('@/modules/characters/BookCharactersView').then(m => ({ default: m.BookCharactersView })))
const BookConceptsView = lazy(() => import('@/modules/concepts/BookConceptsView').then(m => ({ default: m.BookConceptsView })))
const BookIllustrationsView = lazy(() => import('@/modules/illustrations/BookIllustrationsView').then(m => ({ default: m.BookIllustrationsView })))
const BookThreadsView = lazy(() => import('@/modules/threads/BookThreadsView').then(m => ({ default: m.BookThreadsView })))
const BookOverviewView = lazy(() => import('@/modules/overview/BookOverviewView').then(m => ({ default: m.BookOverviewView })))
const ChapterEditorView = lazy(() => import('@/modules/editor/ChapterEditorView').then(m => ({ default: m.ChapterEditorView })))
const BookLibraryView = lazy(() => import('@/modules/library/BookLibraryView').then(m => ({ default: m.BookLibraryView })))
const PublicHomeView = lazy(() => import('@/modules/home/PublicHomeView').then(m => ({ default: m.PublicHomeView })))
const StoryViewerView = lazy(() => import('@/modules/viewer/StoryViewerView').then(m => ({ default: m.StoryViewerView })))
const StylesheetView = lazy(() => import('@/modules/stylesheet/StylesheetView').then(m => ({ default: m.StylesheetView })))
const McpDocsView = lazy(() => import('@/modules/mcp/McpDocsView').then(m => ({ default: m.McpDocsView })))
const PdfPreviewDialog = lazy(() => import('@/modules/editorial/PdfPreviewDialog').then(m => ({ default: m.PdfPreviewDialog })))

function ViewLoading() {
  const { t } = useI18n()
  return <div role="status" className="text-muted-foreground grid h-full place-items-center p-6 text-sm">{t('common.loading')}</div>
}

function readInitialUrlState() {
  const params = new URLSearchParams(window.location.search)
  const story = params.get('story')
  const book = params.get('book')
  const studio = !isShowcase || params.get('studio') === '1' || Boolean(book)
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
    rawPanel === 'context' || rawPanel === 'search' || rawPanel === 'appearances' ? rawPanel : 'marks'
  const assetsTab: AssetSection =
    params.get('assetsTab') === 'references' ? 'references' : 'assets'
  const focusedChar = params.get('char')
  const sidebarOpen = params.get('sidebar') !== '0'
  const inspectorOpen = params.has('inspector') ? params.get('inspector') === '1' : window.innerWidth >= 1280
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
  return <Suspense fallback={<ViewLoading />}><WriterApp /></Suspense>
}

function WriterApp() {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [reviewPanelOpen, setReviewPanelOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const { docked, changePlacement } = useCoauthorPlacement()
  const [agentBusy, setAgentBusy] = useState(false)
  const [agentView, setAgentView] = useState<AgentView>('chat')
  const [reviewIssues, setReviewIssues] = useState(false)
  const [overviewTarget, setOverviewTarget] = useState<OverviewTarget>()
  const [requestedTool, setRequestedTool] = useState<'review' | 'write' | 'markdown'>()
  const { theme, toggleTheme } = useTheme()
  const [route, setRoute] = useState<string>(() => window.location.pathname)
  const [initialUrl] = useState(readInitialUrlState)
  const linkedChapter = useRef<typeof initialUrl | null>(initialUrl)
  const [openingLink, setOpeningLink] = useState(Boolean(initialUrl.book))

  const {
    books,
    loadingList,
    bundle,
    loadingBook,
    saveState,
    retrySave,
    conflict,
    resolveConflict, recovered, resolveDraft, reloadActiveBookSilent,
    flushSave,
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
  useEffect(() => {
    if (activeView !== 'chapter') setReviewPanelOpen(false)
  }, [activeView])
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
  useEffect(()=>{if(activeView!=='threads')setReviewIssues(false)},[activeView])
  const [queuedAgentPrompt, setQueuedAgentPrompt] = useState<QueuedAgentPrompt | null>(null)
  const [imagePickerOpen, setImagePickerOpen] = useState(false)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(initialUrl.panel)
  const [assetsSection, setAssetsSection] = useState<AssetSection>(initialUrl.assetsTab)
  const [jumpTarget, setJumpTarget] = useState<JumpTarget | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(initialUrl.sidebarOpen && window.innerWidth >= 768)
  const [inspectorOpen, setInspectorOpen] = useState(initialUrl.inspectorOpen && window.innerWidth >= 1024)
  useEffect(() => {
    const sidebar = window.matchMedia('(min-width: 48rem)')
    const inspector = window.matchMedia('(min-width: 64rem)')
    const collapseSidebar = () => { if (!sidebar.matches) setSidebarOpen(false) }
    const collapseInspector = () => { if (!inspector.matches) setInspectorOpen(false) }
    sidebar.addEventListener('change', collapseSidebar)
    inspector.addEventListener('change', collapseInspector)
    return () => {
      sidebar.removeEventListener('change', collapseSidebar)
      inspector.removeEventListener('change', collapseInspector)
    }
  }, [])

  const [pdfPreviewScope, setPdfPreviewScope] = useState<'chapter' | 'book' | null>(null)
  const contextChapter = activeView === 'chapter'
    ? bundle?.meta.chapters.find(ch => ch.id === activeChapterId)
    : undefined
  const context = useChapterContext(contextChapter ? bundle?.meta.id : undefined, contextChapter)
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
    if (!initialUrl.book) return
    void openBook(initialUrl.book).finally(() => setOpeningLink(false))
  }, [initialUrl.book, openBook])

  useEffect(() => {
    if (openingLink || route === '/stylesheet' || route === '/mcp-guide') return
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
      params.set('inspector', inspectorOpen ? '1' : '0')
    } else if (publicStoryId) {
      params.set('story', publicStoryId)
    } else if (studioMode && isShowcase) {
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
    openingLink,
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
        if (docked) setReviewPanelOpen(false)
        setAgentChatOpen(previous => focusMode || !previous)
        setFocusMode(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [docked, focusMode])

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
    const id = bundle.meta.id
    const chapters = bundle.meta.chapters
    let previous: string | null = null
    try { previous = localStorage.getItem('gw:position:' + id) } catch { /* optional */ }
    const requested = linkedChapter.current?.book === id ? linkedChapter.current.chapter : null
    linkedChapter.current = null
    const target = [requested, previous].find(key => key && chapters.some(ch => ch.id === key))
    setActiveChapterId(target || [...chapters].sort((a, b) => a.order - b.order)[0]?.id || null)
  }, [bundle?.meta.id, initialUrl])

  useEffect(() => {
    if (!bundle || !activeChapterId || !bundle.meta.chapters.some(ch => ch.id === activeChapterId)) return
    try { localStorage.setItem('gw:position:' + bundle.meta.id, activeChapterId) } catch { /* optional */ }
  }, [bundle?.meta.id, activeChapterId])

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

  if (!bundle && openingLink) return <ViewLoading />

  if (!bundle) {
    return (
      <TooltipProvider>
        <BookLibraryView
          books={books}
          loading={loadingList || loadingBook}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackHome={isShowcase ? () => {
            setStudioMode(false)
            setPublicStoryId(null)
          } : undefined}
          error={error}
          onOpenStylesheet={() => navigate('/stylesheet')}
          onOpenMcpDocs={() => window.open('/mcp-guide', '_blank', 'noopener,noreferrer')}
          onReviewCollection={id=>{setOverviewTarget('series');setActiveView('overview');void openBook(id)}}
          onOpenBook={id=>{setOverviewTarget(undefined);void openBook(id)}}
          onCreateBook={createBook}
          onRefreshBooks={refreshBooks}
        />
      </TooltipProvider>
    )
  }

  const activeChapter = bundle.meta.chapters.find((c) => c.id === activeChapterId) || null

  function handleSelectChapter(chapterId: string) {
    setJumpTarget(null)
    if (window.innerWidth < 768) setSidebarOpen(false)
    setActiveChapterId(chapterId)
    setActiveView('chapter')
  }

  function handleJumpToLocation(chapterId: string, paragraphIndex?: number) {
    if (window.innerWidth < 768) setSidebarOpen(false)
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

  function toggleAgent() {
    if (agentChatOpen && !focusMode) setAgentChatOpen(false)
    else showAgent(agentView)
  }

  function showAgent(view: AgentView) {
    if (docked) setReviewPanelOpen(false)
    setFocusMode(false)
    setAgentView(view)
    setAgentChatOpen(true)
  }

  function showInspector(tab: InspectorTab) {
    if (window.innerWidth < 768) setSidebarOpen(false)
    setReviewPanelOpen(false)
    setFocusMode(false)
    setAgentChatOpen(false)
    setInspectorTab(tab)
    setInspectorOpen(true)
  }

  const reviewing = reviewPanelOpen && activeView === 'chapter' && editorMode === 'write'
  const dockedOpen = docked && agentChatOpen
  const inspectorVisible = inspectorOpen && !dockedOpen && !reviewing
  function askEditor(prompt:string,displayLabel?:string){
    setQueuedAgentPrompt({id:Date.now(),prompt,displayLabel})
    showAgent('chat')
  }
  function overview(target: OverviewTarget) {
    setOverviewTarget(target)
    setActiveView('overview')
  }
  const commands = (): StudioCommand[] => {
    const labels = getBookKindLabels(resolveBookKind(bundle.meta), t)
    const items: StudioCommand[] = []
    const book = bundle.meta.title
    const author = t('agent.drawerTitle')
    const editor = t('sidebar.structure')
    const studio = isEn ? 'Studio' : 'Estúdio'
    const add = (group: string, label: string, run: () => void, keywords?: string) =>
      items.push({ group, label, run, keywords })
    add(book,t('desk.title'),()=>overview('review'),'comparar volumes coleção compare audit')
    add(book, labels.storyMapTab, () => overview('story-map'), 'visão geral overview')
    add(book, labels.castNav, () => setActiveView('characters'))
    add(book, labels.threadsNav, () => setActiveView('threads'), 'cânone coerência raio-x canon coherence')
    add(book, labels.illustrationsNav, () => setActiveView('illustrations'))
    add(book, t('knowledge.tabLabel'), () => overview('knowledge'), 'referências arquivos')
    add(book, isEn ? 'Pacing' : 'Ritmo', () => overview('pacing'))
    if (resolveBookKind(bundle.meta) === 'nonfiction') {
      add(book, isEn ? 'Coverage & semantics' : 'Cobertura e semântica', () => overview('vectors'), 'vetorial redundâncias')
      add(book, isEn ? 'Taxonomy' : 'Taxonomia', () => overview('taxonomy'))
    } else add(book, labels.charactersTab, () => overview('characters'))
    add(book, t('overview.configureBook'), () => overview('general'), 'idiomas traduções meta')
    add(book, t('overview.settingsTabLayout'), () => overview('layout'))
    add(book, t('editor.configureCover'), () => overview('cover'))
    add(book, t('overview.settingsTabImages'), () => overview('images'), 'estilo')
    add(book, t('overview.exportPdf'), () => setPdfPreviewScope('book'))
    add(book, t('overview.exportWebReader'), () => overview('reader'))
    add(author, 'Chat', () => showAgent('chat'), 'provedor modelo conexão ia')
    add(author, isEn ? 'Subagents' : 'Subagentes', () => showAgent('tasks'))
    add(author, isEn ? 'Activity' : 'Atividade', () => showAgent('activity'), 'ferramentas tools')
    add(author, t('agent.savedThreads'), () => showAgent('history'))
    add(author, t('overview.agentsTitle'), () => overview('agents'), 'contexto')
    add(editor, t('sidebar.structure'), () => {
      if (window.innerWidth < 1024) setInspectorOpen(false)
      setSidebarOpen(true)
    }, 'parte capítulo')
    if (context) add(editor, t('editor.ctxTitle'), () => showInspector('context'), 'referências princípios threads')
    add(editor, t('inspector.tabNotesTitle'), () => showInspector('marks'), 'notas')
    add(editor, t('inspector.tabAppearancesTitle'), () => showInspector('appearances'))
    add(editor, t('inspector.tabSearchTitle'), () => showInspector('search'))
    if (activeChapter) {
      const openMode = (mode: EditorMode) => {
        handleSelectChapter(activeChapter.id)
        setEditorMode(mode)
        setScrollSpyChapterId(null)
      }
      add(editor, t('editor.modeWrite'), () => { openMode('write'); setRequestedTool('write') })
      add(editor, t('editor.modeMapped'), () => openMode('mapped'))
      add(editor, t('editor.modeEditorial'), () => openMode('editorial'))
      if (activeChapter.kind !== 'catalog' && activeChapter.kind !== 'cover') {
        add(editor, t('editor.reviewModeLabel'), () => { openMode('write'); setRequestedTool('review') })
        add(editor, 'Markdown', () => { openMode('write'); setRequestedTool('markdown') })
      }
    }
    add(studio, t('app.openReader'), () => openReaderInNewTab(bundle.meta.id))
    add(studio, t('app.backLibrary'), closeBook, 'coleções tomos')
    add(studio, t('history.title'), () => setHistoryOpen(true), 'git')
    add(studio, t('library.settings'), () => setSettingsOpen(true))
    add(studio, t('library.stylesheet'), () => navigate('/stylesheet'))
    add(studio, isEn ? 'MCP Guide' : 'Guia MCP', () => window.open('/mcp-guide', '_blank', 'noopener,noreferrer'))
    for (const chapter of bundle.meta.chapters) {
      add(editor, chapter.title, () => handleSelectChapter(chapter.id))
    }
    return items
  }

  return (
    <TooltipProvider>
      <AppShell
        focusMode={focusMode}
        className={dockedOpen && !focusMode ? 'ghost-desk writer-desk writer-docked' : 'ghost-desk writer-desk'}
        sidebarOpen={sidebarOpen}
        onCloseSidebar={() => setSidebarOpen(false)}
        onCloseInspector={() => setInspectorOpen(false)}
        inspectorOpen={inspectorVisible}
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
            <div className="flex min-w-0 items-center gap-2 max-sm:[&>*:nth-child(n+3)]:hidden">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                title={sidebarOpen ? t('app.hideSidebar') : t('app.showSidebar')}
                onClick={() => {
                  setFocusMode(false)
                  if (window.innerWidth < 1024) setInspectorOpen(false)
                  if (window.innerWidth < 1184 && agentChatOpen) {
                    setAgentChatOpen(false)
                    setSidebarOpen(true)
                    return
                  }
                  setSidebarOpen(focusMode || !sidebarOpen)
                }}
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="size-4" />
                ) : (
                  <PanelLeftOpen className="size-4" />
                )}
              </Button>
              <Button variant="ghost" size="sm" className="h-8 shrink-0 px-2 text-xs" aria-label={t('app.backLibrary')} onClick={closeBook}>
                <ArrowLeft className="size-3.5" />
                <span className="hidden sm:inline">{t('app.backLibrary')}</span>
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
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void retrySave()}
                    aria-label={t('app.saveError') + ' · ' + t('library.retry')}><span className="hidden lg:inline">{t('app.saveError')}</span>{t('library.retry')}</Button>
                ) : (
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                )}
              </span>
              <CommandMenu title={bundle.meta.title}
                trigger={
                  <Button size="sm" variant="ghost" className="gap-1 px-2 text-xs" aria-label={isEn ? 'Book menu' : 'Menu do livro'}>
                    <BookOpen /><span className="hidden md:inline">{isEn ? 'Book' : 'Livro'}</span><ChevronDown className="hidden size-3 md:inline" />
                  </Button>
                }
                sections={[
                  { items: [
                    { label:t('desk.title'),icon:<BookOpen/>,run:()=>overview('review') },
                    { label: t('overview.configureBook'), icon: <Settings2 />, run: () => overview('general') },
                    { label: t('editor.configureCover'), icon: <BookImage />, run: () => overview('cover') },
                    { label: t('overview.settingsTabLayout'), icon: <PanelsTopLeft />, run: () => overview('layout') },
                    { label: t('history.title'), icon: <History />, run: () => setHistoryOpen(true) },
                  ] },
                  { title: isEn ? 'Reading and export' : 'Leitura e exportação', items: [
                    { label: t('app.openReader'), icon: <ExternalLink />, run: () => openReaderInNewTab(bundle.meta.id) },
                    { label: t('overview.exportPdf'), icon: <FileDown />, run: () => setPdfPreviewScope('book') },
                    { label: t('overview.exportWebReader'), icon: <Globe />, run: () => overview('reader') },
                  ] },
                ]} />
              <div className="bg-border/70 mx-0.5 h-4 w-px shrink-0" />
              <StudioTools commands={commands} focus={focusMode} onFocus={setFocusMode} />
              <Button size="sm" className="h-8 gap-1 px-2 text-xs" variant={agentChatOpen && !focusMode ? 'secondary' : 'outline'}
                title={t('agent.drawerTitle') + ' (⌘. / Ctrl+.)'} aria-pressed={agentChatOpen && !focusMode}
                onClick={toggleAgent}>
                {agentBusy ? <Loader2 className="size-5 animate-spin" /> :
                  <img src="./gw-mascot.jpg" alt="" className="size-5 rounded-full object-cover" />}
                <span className="hidden sm:inline">{isEn ? 'Coauthor' : 'Coautor'}</span>
              </Button>
              <div className="hidden sm:contents"><UpdateCheckerControl variant="badge" /></div>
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
                title={inspectorVisible && !focusMode ? t('app.hideInspector') : t('app.showInspector')}
                onClick={() => focusMode || !inspectorVisible ? showInspector(inspectorTab) : setInspectorOpen(false)}
              >
                {inspectorVisible && !focusMode ? (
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
            activeTab={!context && inspectorTab === 'context' ? 'marks' : inspectorTab}
            contextPanel={context && (
              <ChapterContextPanel key={context.chapter.id} context={context} book={bundle.meta}
                onRefs={refs => handleUpdateChapterMeta(context.chapter.id, { knowledgeRefs: refs })}
                onKnowledge={() => { if (window.innerWidth < 1024) setInspectorOpen(false); overview('knowledge') }}
                onThreads={() => { if (window.innerWidth < 1024) setInspectorOpen(false); setActiveView('threads') }} />
            )}
            onTabChange={setInspectorTab}
            onUpdateTags={updateTags}
            onJumpToLocation={handleJumpToLocation}
          />
        }
      >
        <Suspense fallback={<ViewLoading />}>
        {activeView === 'overview' ? (
          <BookOverviewView
            onIssues={()=>{setReviewIssues(true);setActiveView('threads')}}
            ask={askEditor}
            beforeExport={flushSave}
            target={overviewTarget}
            onTargetHandled={() => setOverviewTarget(undefined)}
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
            initialIssues={reviewIssues}
            bundle={bundle}
            onOpenChapter={handleSelectChapter}
            onOpenInAgentChat={askEditor}
          />
        ) : !activeChapter ? (
          <BookOverviewView
            onIssues={()=>{setReviewIssues(true);setActiveView('threads')}}
            ask={askEditor}
            beforeExport={flushSave}
            target={overviewTarget}
            onTargetHandled={() => setOverviewTarget(undefined)}
            bundle={bundle}
            onOpenChapter={handleSelectChapter}
            onUpdateMeta={updateMeta}
            onOpenPdfPreview={() => setPdfPreviewScope('book')}
          />
        ) : (
          <ChapterEditorView
            reviewPanelOpen={reviewPanelOpen && !focusMode}
            setReviewPanelOpen={open => {
              if (open) {
                setFocusMode(false)
                setAgentChatOpen(false)
              }
              setReviewPanelOpen(open)
            }}
            requestedTool={requestedTool}
            onToolHandled={() => setRequestedTool(undefined)}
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
            onFlush={flushSave}
            onChangeContent={(text) => updateChapterContent(activeChapter.id, text)}
            onContext={() => showInspector('context')}
            contextIssues={context?.issues.length ?? 0}
            onUpdateChapterMeta={(patch) => handleUpdateChapterMeta(activeChapter.id, patch)}
            onAddPassageMark={(mark) => handleAddPassageMark(activeChapter.id, mark)}
            onDismissMention={(mention) => handleDismissMention(activeChapter.id, mention)}
            onRestoreIgnoredMention={handleRestoreIgnoredMention}
            onSelectCharacter={(charId) => { setFocusedCharacterId(charId); showInspector('appearances') }}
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
            onOpenInAgentChat={askEditor}
          />
        )}
        </Suspense>
      </AppShell>

      {pdfPreviewScope && <Suspense fallback={<div className="fixed inset-0 z-50 bg-background/70"><ViewLoading /></div>}>
      <PdfPreviewDialog
        open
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
      </Suspense>}

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={() => {
          void refreshBooks()
        }}
      />

      {recovered && !conflict && <ChapterConflictDialog key={recovered.key}
        title={bundle.meta.chapters.find(ch => ch.id === recovered.chapterId)?.title || recovered.chapterId}
        current={bundle.chaptersContent[recovered.chapterId] || ''}
        draft={recovered.text}
        resolve={resolveDraft}
        discard={()=>resolveDraft(undefined,true)}
      />}
      {conflict && <ChapterConflictDialog
        title={bundle.meta.chapters.find(ch => ch.id === conflict.chapterId)?.title || conflict.chapterId}
        current={conflict.current}
        draft={bundle.chaptersContent[conflict.chapterId] || ''}
        resolve={resolveConflict}
      />}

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
        onSaveSnapshot={async (message) => {
          if (!await flushSave()) throw Error(t('app.saveError'))
          return bookRepository.createSnapshot(bundle.meta.id, message)
        }}
        onRestore={async ({ ref, file }) => {
          if (!await flushSave()) throw Error(t('app.saveError'))
          await bookRepository.restoreHistory(bundle.meta.id, ref, file)
          await openBook(bundle.meta.id)
        }}
      />

      <StudioAgentDrawer
        beforeSend={flushSave}
        reload={reloadActiveBookSilent}
        open={agentChatOpen}
        docked={docked}
        onOpenFloating={() => {
          changePlacement(false)
          showAgent(agentView)
        }}
        onDockChange={next => {
          if (next) setReviewPanelOpen(false)
          changePlacement(next)
        }}
        onStreamingChange={setAgentBusy}
        view={agentView}
        focusMode={focusMode}
        onViewChange={setAgentView}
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
