import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Loader2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'
import { AppShell, AppThemeToggle, Badge, Button, TooltipProvider } from '@/components'
import { useBookPagination } from '@/hooks/use-book-pagination'
import { useBookStudio } from '@/hooks/use-book-studio'
import { useTheme } from '@/hooks/use-theme'
import { createId } from '@/lib/utils'
import { ChapterEditorView, type EditorMode, type JumpTarget } from '@/modules/editor/ChapterEditorView'
import { PdfPreviewDialog } from '@/modules/editorial/PdfPreviewDialog'
import type { PreviewLayoutMode } from '@/modules/editorial/page-templates'
import type { AssetSection } from '@/modules/inspector/BookAssetsTab'
import { BookIllustrationsView } from '@/modules/illustrations/BookIllustrationsView'
import { BookInspectorPanel, type InspectorTab } from '@/modules/inspector/BookInspectorPanel'
import { BookLibraryView } from '@/modules/library/BookLibraryView'
import { BookOverviewView } from '@/modules/overview/BookOverviewView'
import { BookStructureSidebar } from '@/modules/structure/BookStructureSidebar'
import { StylesheetView } from '@/modules/stylesheet/StylesheetView'
import type { BookChapter } from '@/types/book'

function readInitialUrlState() {
  const params = new URLSearchParams(window.location.search)
  const book = params.get('book')
  const rawView = params.get('view')
  const view: 'overview' | 'illustrations' | 'chapter' =
    rawView === 'overview' || rawView === 'illustrations' ? rawView : 'chapter'
  const chapter = params.get('chapter')
  const rawMode = params.get('mode')
  const mode: EditorMode =
    rawMode === 'mapped' || rawMode === 'editorial' ? rawMode : 'write'
  const layoutMode: PreviewLayoutMode =
    params.get('layout') === 'continuous' ? 'continuous' : 'paginated'
  const rawPanel = params.get('panel')
  const panel: InspectorTab =
    rawPanel === 'marks' || rawPanel === 'assets' || rawPanel === 'search'
      ? rawPanel
      : 'characters'
  const assetsTab: AssetSection =
    params.get('assetsTab') === 'references' ? 'references' : 'assets'
  const focusedChar = params.get('char')
  const sidebarOpen = params.get('sidebar') !== '0'
  const inspectorOpen = params.get('inspector') !== '0'
  return {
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

  const [activeView, setActiveView] = useState<'overview' | 'illustrations' | 'chapter'>(initialUrl.view)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(initialUrl.chapter)
  const [editorMode, setEditorMode] = useState<EditorMode>(initialUrl.mode)
  const [layoutMode, setLayoutMode] = useState<PreviewLayoutMode>(initialUrl.layoutMode)
  const [focusedCharacterId, setFocusedCharacterId] = useState<string | null>(initialUrl.focusedChar)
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
    if (initialUrl.book && !activeBookId) {
      void openBook(initialUrl.book)
    }
  }, [])

  useEffect(() => {
    if (route === '/stylesheet') return
    const params = new URLSearchParams()
    if (bundle) {
      params.set('book', bundle.meta.id)
      params.set('view', activeView)
      if (activeChapterId) params.set('chapter', activeChapterId)
      params.set('mode', editorMode)
      if (editorMode === 'editorial') params.set('layout', layoutMode)
      params.set('panel', inspectorTab)
      if (inspectorTab === 'assets') params.set('assetsTab', assetsSection)
      if (focusedCharacterId) params.set('char', focusedCharacterId)
      if (!sidebarOpen) params.set('sidebar', '0')
      if (!inspectorOpen) params.set('inspector', '0')
    }
    const qs = params.toString()
    const nextUrl = qs ? `/?${qs}` : '/'
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState({}, '', nextUrl)
    }
  }, [
    route,
    bundle?.meta.id,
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

  if (!bundle) {
    return (
      <TooltipProvider>
        <BookLibraryView
          books={books}
          loading={loadingList || loadingBook}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenStylesheet={() => navigate('/stylesheet')}
          onOpenBook={openBook}
          onCreateBook={createBook}
        />
      </TooltipProvider>
    )
  }

  const activeChapter = bundle.meta.chapters.find((c) => c.id === activeChapterId) || null

  function handleSelectChapter(chapterId: string) {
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

  return (
    <TooltipProvider>
      <AppShell
        sidebarOpen={sidebarOpen}
        inspectorOpen={inspectorOpen}
        header={
          <>
            <div className="flex min-w-0 items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                title={sidebarOpen ? 'Recolher estrutura' : 'Mostrar estrutura'}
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
                Biblioteca
              </Button>
              <div className="bg-border/70 h-4 w-px shrink-0" />
              <div className="flex min-w-0 items-center gap-2">
                <BookOpen className="text-muted-foreground size-4 shrink-0" />
                <span className="truncate font-serif text-base font-semibold">
                  {bundle.meta.title}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {error && <Badge variant="destructive">{error}</Badge>}
              <span className="text-muted-foreground mr-1 inline-flex items-center gap-1.5 text-xs">
                {saveState === 'saving' ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Salvando...
                  </>
                ) : saveState === 'error' ? (
                  'Erro ao salvar'
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    Salvo
                  </>
                )}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                title="Abrir /stylesheet"
                onClick={() => navigate('/stylesheet')}
              >
                <Palette className="size-4" />
              </Button>
              <AppThemeToggle theme={theme} onToggle={toggleTheme} />
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                title={inspectorOpen ? 'Recolher painel lateral' : 'Mostrar painel lateral'}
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
            illustrationsCount={bundle.illustrations.length}
            activeView={activeView}
            activeChapterId={activeChapterId}
            onSelectOverview={() => setActiveView('overview')}
            onSelectIllustrations={() => setActiveView('illustrations')}
            onSelectChapter={handleSelectChapter}
            onUpdateMeta={updateMeta}
            onCreateChapterContent={updateChapterContent}
            onDeleteChapter={deleteChapter}
          />
        }
        inspector={
          <BookInspectorPanel
            bookId={bundle.meta.id}
            chapters={bundle.meta.chapters}
            chaptersContent={bundle.chaptersContent}
            activeChapterId={activeView === 'chapter' ? activeChapterId : null}
            characters={bundle.characters}
            tags={bundle.tags}
            focusedCharacterId={focusedCharacterId}
            activeTab={inspectorTab}
            assetsSection={assetsSection}
            onTabChange={setInspectorTab}
            onAssetsSectionChange={setAssetsSection}
            onFocusCharacter={setFocusedCharacterId}
            onUpdateCharacters={updateCharacters}
            onUpdateTags={updateTags}
            onJumpToLocation={handleJumpToLocation}
            onInsertMarkdown={(snippet) => {
              if (!activeChapter) return
              const currentText = bundle.chaptersContent[activeChapter.id] || ''
              const separator = currentText.endsWith('\n\n')
                ? ''
                : currentText.endsWith('\n')
                  ? '\n'
                  : '\n\n'
              updateChapterContent(activeChapter.id, `${currentText}${separator}${snippet}\n\n`)
            }}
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
        ) : activeView === 'illustrations' ? (
          <BookIllustrationsView
            bundle={bundle}
            onUpdateIllustrations={updateIllustrations}
            onOpenChapter={handleSelectChapter}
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
            characters={bundle.characters}
            categories={bundle.tags.categories}
            chapterMarks={bundle.tags.marks.filter((m) => m.chapterId === activeChapter.id)}
            ignoredMentions={bundle.tags.ignoredMentions || []}
            jumpTarget={jumpTarget}
            mode={editorMode}
            layoutMode={layoutMode}
            chapterStartPages={bookPagination.startPages}
            onChangeMode={setEditorMode}
            onChangeLayoutMode={setLayoutMode}
            onChangeContent={(text) => updateChapterContent(activeChapter.id, text)}
            onUpdateChapterMeta={(patch) => handleUpdateChapterMeta(activeChapter.id, patch)}
            onAddPassageMark={(mark) => handleAddPassageMark(activeChapter.id, mark)}
            onDismissMention={(mention) => handleDismissMention(activeChapter.id, mention)}
            onSelectCharacter={(charId) => setFocusedCharacterId(charId)}
            onSelectChapter={handleSelectChapter}
            onUpdateLayoutConfig={(layoutConfig) =>
              void updateMeta({ ...bundle.meta, layoutConfig })
            }
            onUpdateCoverConfig={(coverConfig) =>
              void updateMeta({ ...bundle.meta, coverConfig })
            }
            onOpenPdfPreview={(scope) => setPdfPreviewScope(scope)}
          />
        )}
      </AppShell>

      <PdfPreviewDialog
        open={Boolean(pdfPreviewScope)}
        onOpenChange={(open) => !open && setPdfPreviewScope(null)}
        bookMeta={bundle.meta}
        chaptersToRender={
          pdfPreviewScope === 'chapter' && activeChapter
            ? [activeChapter]
            : [...bundle.meta.chapters].sort((a, b) => a.order - b.order)
        }
        chaptersContent={bundle.chaptersContent}
        chapterStartPages={bookPagination.startPages}
        title={
          pdfPreviewScope === 'chapter' && activeChapter
            ? `Prévia PDF — ${activeChapter.title}`
            : `Prévia PDF — ${bundle.meta.title} (Livro completo)`
        }
      />
    </TooltipProvider>
  )
}

export default App
