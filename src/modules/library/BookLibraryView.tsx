import {ConnectionsDialog} from '@/modules/mcp/Connections'
import { GamebookShowcase } from '@/modules/home/GamebookShowcase'
import {FormatPicker,type Format} from './FormatPicker'
import {GuidedSelect} from '../narrative/Help'
import { RecoveryDialog } from './RecoveryDialog'
import { ArchiveRestore } from 'lucide-react'
import { isShowcase } from '@/lib/edition'
import { BookCard } from './BookCard'
import { libraryModel } from './library-model'
import { FirstBook } from './FirstBook'
import { CommandMenu } from '@ghost/ui/base'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowDownWideNarrow, Search, PanelLeft,
  BookOpen,
  FolderKanban,
  FolderOpen,
  Layers,
  Palette,
  Pencil,
  Plus,
  Plug,
  Server,
  Settings,
  Users,
} from 'lucide-react'
import {

  AppConfirmDialog,
  AppDialog,
  AppThemeToggle,
  Badge,
  BrandLogo,
  Button,
  Input,
  Label,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useLiveSync } from '@/hooks/use-live-sync'
import type { ThemeMode } from '@/hooks/use-theme'
import { AppLanguageToggle, useI18n } from '@/i18n'
import { bookRepository, type CreateBookInput } from '@/lib/book-repository'
import { collectionRepository, type CollectionSummary } from '@/lib/collection-repository'
import { pluralize } from '@/lib/text-metrics'
import { SettingsDialog } from '@/modules/library/SettingsDialog'
import type { BookKind, BookSummary } from '@/types/book'

function BookKindPicker({
  value,
  onChange,
  isEn,
}: {
  value: BookKind
  onChange: (next: BookKind) => void
  isEn: boolean
}) {
  const options: Array<{ id: BookKind; title: string; hint: string }> = [
    {
      id: 'fiction',
      title: isEn ? 'Fiction' : 'Ficção',
      hint: isEn ? 'Characters, plot threads & world canon' : 'Personagens, tramas e cânone narrativo',
    },
    {
      id: 'nonfiction',
      title: isEn ? 'Non-Fiction' : 'Não-Ficção',
      hint: isEn ? 'Concepts, practices, pillars & principles' : 'Conceitos, práticas, pilares e princípios',
    },
  ]
  return (
    <div className="space-y-1.5">
      <Label>{isEn ? 'Editorial genre' : 'Gênero editorial'}</Label>
      <div className="grid grid-cols-2 gap-2">
        {options.map((opt) => {
          const active = value === opt.id
          return (
            <button
              key={opt.id}
              aria-pressed={active}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                active
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border/70 hover:bg-accent/50 text-muted-foreground'
              }`}
            >
              <div className="text-xs font-semibold">{opt.title}</div>
              <div className="mt-0.5 text-xs leading-snug opacity-80">{opt.hint}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface BookLibraryViewProps {
  books: BookSummary[]
  loading: boolean
  theme: ThemeMode
  onToggleTheme: () => void
  error: string | null
  onBackHome?: () => void
  onOpenStylesheet: () => void
  onOpenMcpDocs?: () => void
  onReviewCollection: (bookId:string)=>void
  onOpenBook: (bookId: string) => void
  onCreateBook: (input: CreateBookInput) => Promise<void>
  onRefreshBooks: () => Promise<void>
}

const CollectionKnowledgeDialog = lazy(() => import('../research/CollectionKnowledgeDialog'))

export function BookLibraryView({
  books,
  error,
  loading,
  theme,
  onToggleTheme,
  onBackHome,
  onOpenStylesheet,
  onOpenMcpDocs,
  onOpenBook,onReviewCollection,
  onCreateBook,
  onRefreshBooks,
}: BookLibraryViewProps) {
  const { t, locale } = useI18n()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [format,setFormat]=useState<Format>('linear')
  const [adapt,setAdapt]=useState('-')
  const [tomeFormat,setTomeFormat]=useState<Format>('linear')
  const [newBookKind, setNewBookKind] = useState<BookKind>('fiction')
  const [targetWords, setTargetWords] = useState('')
  const [defaults, setDefaults] = useState({ author: '', target: 40000 })
  const [author, setAuthor] = useState('')
  const [creating, setCreating] = useState(false)
  const [booksRoot, setBooksRoot] = useState<string | null>(null)
  const [mcpOpen, setMcpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [collections, setCollections] = useState<CollectionSummary[]>([])

  // New collection dialog
  const [knowledgeCollection, setKnowledgeCollection] = useState<CollectionSummary>()
  const [collectionDialogOpen, setCollectionDialogOpen] = useState(false)
  const [colTitle, setColTitle] = useState('')
  const [colSubtitle, setColSubtitle] = useState('')
  const [colDesc, setColDesc] = useState('')
  const [colBookKind, setColBookKind] = useState<BookKind>('fiction')
  const [creatingCol, setCreatingCol] = useState(false)

  // Add book to collection dialog (create new or attach existing)
  const [tomeTargetCol, setTomeTargetCol] = useState<CollectionSummary | null>(null)
  const [addBookMode, setAddBookMode] = useState<'new' | 'attach'>('new')
  const [tomeTitle, setTomeTitle] = useState('')
  const [tomeLabel, setTomeLabel] = useState('')
  const [tomeSubtitle, setTomeSubtitle] = useState('')
  const [selectedStandaloneId, setSelectedStandaloneId] = useState('')
  const [creatingTome, setCreatingTome] = useState(false)

  // Edit collection dialog
  const [editCol, setEditCol] = useState<CollectionSummary | null>(null)
  const [editColTitle, setEditColTitle] = useState('')
  const [editColSubtitle, setEditColSubtitle] = useState('')
  const [editColDesc, setEditColDesc] = useState('')
  const [savingCol, setSavingCol] = useState(false)

  // Detach book confirmation
  const [detachTarget, setDetachTarget] = useState<{
    collectionId: string
    bookId: string
    bookTitle: string
  } | null>(null)
  const [recovery,setRecovery] = useState(false)
  const [deleteBookTarget, setDeleteBookTarget] = useState<BookSummary | null>(null)
  const [reorderingColId, setReorderingColId] = useState<string | null>(null)

  // Promote standalone book dialog
  const [promoteBook, setPromoteBook] = useState<BookSummary | null>(null)
  const [promoteTitle, setPromoteTitle] = useState('')
  const [promoteSubtitle, setPromoteSubtitle] = useState('')
  const [promoting, setPromoting] = useState(false)
  const [promoteError, setPromoteError] = useState<string | null>(null)

  const [collectionError, setCollectionError] = useState(false)
  const [formError, setFormError] = useState('')
  const refreshCollections = useCallback(async () => {
    if (isShowcase) return
    try {
      const list = await collectionRepository.listCollections()
      setCollections(list)
      setCollectionError(false)
    } catch {
      setCollectionError(true)
    }
  }, [])

  useEffect(() => {
    if (isShowcase) return
    let mounted = true
    void bookRepository.getConfig().then(cfg => {
      if (!mounted) return
      setBooksRoot(cfg.booksRoot)
      setDefaults({ author: cfg.config.defaultAuthor || '', target: cfg.config.defaultTargetWords || 40000 })
    })
    void refreshCollections()
    return () => { mounted = false }
  }, [refreshCollections, books.length])

  useLiveSync(['collections', 'meta', 'chapters'], () => {
    void refreshCollections()
  })

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setFormError('')
    setCreating(true)
    try {
      await onCreateBook({
        title,
        subtitle,
        description,
        format,
        adaptFrom:format==='interactive' && adapt!=='-' ? adapt : undefined,
        bookKind: newBookKind,
        author,
        targetWords: Number(targetWords) || defaults.target,
      })
      setDialogOpen(false)
      setTitle('')
      setSubtitle('')
      setDescription('')
      setNewBookKind('fiction')
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : t('library.loadFailed'))
    } finally {
      setCreating(false)
    }
  }

  async function handleCreateCollection(event: React.FormEvent) {
    event.preventDefault()
    if (!colTitle.trim()) return
    setCreatingCol(true)
    try {
      const created = await collectionRepository.createCollection({
        title: colTitle.trim(),
        subtitle: colSubtitle.trim(),
        description: colDesc.trim(),
        bookKind: colBookKind,
      })
      setCollectionDialogOpen(false)
      setColTitle('')
      setColSubtitle('')
      setColDesc('')
      setColBookKind('fiction')
      setQuery('')
      setShelf(created.id)
      await refreshCollections()
    } finally {
      setCreatingCol(false)
    }
  }

  async function handleCreateTome(event: React.FormEvent) {
    event.preventDefault()
    if (!tomeTargetCol || !tomeTitle.trim()) return
    setCreatingTome(true)
    try {
      await collectionRepository.addTome(tomeTargetCol.id, {
        format:tomeFormat,
        title: tomeTitle.trim(),
        subtitle: tomeSubtitle.trim(),
        label: tomeLabel.trim() || undefined,
      })
      setQuery('')
      setShelf(tomeTargetCol.id)
      setTomeTargetCol(null)
      setTomeFormat('linear')
      setTomeTitle('')
      setTomeLabel('')
      setTomeSubtitle('')
      await Promise.all([onRefreshBooks(), refreshCollections()])
    } finally {
      setCreatingTome(false)
    }
  }

  async function handleAttachExistingBook(event: React.FormEvent) {
    event.preventDefault()
    if (!tomeTargetCol || !selectedStandaloneId) return
    setCreatingTome(true)
    try {
      await collectionRepository.attachBook(
        tomeTargetCol.id,
        selectedStandaloneId,
        tomeLabel.trim() || undefined,
      )
      setTomeTargetCol(null)
      setSelectedStandaloneId('')
      setTomeLabel('')
      await Promise.all([onRefreshBooks(), refreshCollections()])
    } finally {
      setCreatingTome(false)
    }
  }

  async function handleSaveCollectionMeta(event: React.FormEvent) {
    event.preventDefault()
    if (!editCol || !editColTitle.trim()) return
    setSavingCol(true)
    try {
      await collectionRepository.updateCollection(editCol.id, {
        title: editColTitle.trim(),
        subtitle: editColSubtitle.trim(),
        description: editColDesc.trim(),
      })
      setEditCol(null)
      await Promise.all([onRefreshBooks(), refreshCollections()])
    } finally {
      setSavingCol(false)
    }
  }

  async function handleMoveInCollection(
    col: CollectionSummary,
    bookId: string,
    direction: -1 | 1,
  ) {
    const ordered = [...col.tomes].sort((a, b) => a.order - b.order).map((item) => item.bookId)
    const idx = ordered.indexOf(bookId)
    const targetIdx = idx + direction
    if (idx === -1 || targetIdx < 0 || targetIdx >= ordered.length) return
    const next = [...ordered]
    ;[next[idx], next[targetIdx]] = [next[targetIdx], next[idx]]
    setReorderingColId(col.id)
    try {
      await collectionRepository.reorderBooks(col.id, next)
      await Promise.all([onRefreshBooks(), refreshCollections()])
    } finally {
      setReorderingColId(null)
    }
  }

  async function handleConfirmDetach() {
    if (!detachTarget) return
    await collectionRepository.detachBook(detachTarget.collectionId, detachTarget.bookId)
    setDetachTarget(null)
    await Promise.all([onRefreshBooks(), refreshCollections()])
  }

  async function handleConfirmDeleteBook() {
    if (!deleteBookTarget) return
    await bookRepository.deleteBook(deleteBookTarget.id)
    setDeleteBookTarget(null)
    await Promise.all([onRefreshBooks(), refreshCollections()])
  }

  async function handlePromoteBook(event: React.FormEvent) {
    event.preventDefault()
    if (!promoteBook || !promoteTitle.trim()) return
    setPromoting(true)
    setPromoteError(null)
    try {
      await collectionRepository.promoteBook({
        bookId: promoteBook.id,
        title: promoteTitle.trim(),
        subtitle: promoteSubtitle.trim() || undefined,
      })
      setPromoteBook(null)
      setPromoteTitle('')
      setPromoteSubtitle('')
      await Promise.all([onRefreshBooks(), refreshCollections()])
    } catch (err) {
      setPromoteError(err instanceof Error ? err.message : String(err))
    } finally {
      setPromoting(false)
    }
  }

  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [sortTitle, setSortTitle] = useState(false)
  const model = libraryModel(books, collections, query, shelf)
  const standaloneBooks = model.standalone.filter(book => !book.collectionId)
  const visibleBooks = model.singles.sort((a,b) => sortTitle
    ? a.title.localeCompare(b.title, locale) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  const visibleCollections = model.groups
  const compatibleStandaloneBooks = tomeTargetCol
    ? standaloneBooks.filter(
        (b) => (b.bookKind || 'fiction') === (tomeTargetCol.bookKind || 'fiction'),
      )
    : standaloneBooks
  const shelves = [
    { id: null, label: t('library.all'), count: books.length },
    { id: '', label: t('collections.standaloneSection'), count: model.standalone.length },
    ...collections.map(col => ({ id: col.id, label: col.title, count: col.tomes.length })),
  ]
  const selectedShelf = shelves.find(item => item.id === shelf) ?? shelves[0]
  const searchLabel = t('library.search')
  const empty = !books.length && !collections.length
  const failed = !!error || collectionError
  const newBook = () => {
    setFormat('linear')
    setAdapt('-')
    setAuthor(defaults.author)
    setTargetWords(String(defaults.target))
    setFormError('')
    setDialogOpen(true)
  }
  const folder = booksRoot?.split(/[\\/]/).filter(Boolean).pop() || booksRoot
  const studio = locale === 'en' ? 'Studio' : 'Estúdio'

  function renderBookCard(
    book: BookSummary,
    colContext?: {
      col: CollectionSummary
      order: number
      index: number
      total: number
      label?: string
    },
  ) {
    const movable = colContext && reorderingColId !== colContext.col.id && !query.trim()
    return <BookCard key={book.id} book={book}
      label={colContext && (colContext.label || t('collections.tomeBadge', { order: colContext.order }))}
      onOpen={() => onOpenBook(book.id)}
      onMoveEarlier={movable && colContext.index > 0 ? () => void handleMoveInCollection(colContext.col, book.id, -1) : undefined}
      onMoveLater={movable && colContext.index < colContext.total - 1 ? () => void handleMoveInCollection(colContext.col, book.id, 1) : undefined}
      onGroup={() => {
        if (colContext) setDetachTarget({ collectionId: colContext.col.id, bookId: book.id, bookTitle: book.title })
        else {
          setPromoteBook(book)
          setPromoteTitle(book.title)
          setPromoteSubtitle(book.subtitle || '')
        }
      }}
      onDelete={() => setDeleteBookTarget(book)} />
  }

  return (
    <div className="writer-library bg-background flex h-dvh flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Button className="hidden md:inline-flex" variant="ghost" size="icon"
            aria-label={t(collapsed ? 'library.showFolders' : 'library.hideFolders')} aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}><PanelLeft /></Button>
          <BrandLogo className="max-sm:[&_span:last-child]:hidden" />
        </div>
        <div className="flex items-center gap-1">
          <AppLanguageToggle showLabel={false} />
          <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          {!isShowcase && <Button variant="ghost" size="icon" title={t('recovery.title')} aria-label={t('recovery.title')} onClick={()=>setRecovery(true)}><ArchiveRestore/></Button>}
          {recovery && <RecoveryDialog books={books} refresh={onRefreshBooks} close={()=>setRecovery(false)}/>}
          <CommandMenu title={studio} trigger={
            <Button variant="outline" size="sm" aria-label={studio}><Settings /><span className="hidden sm:inline">{studio}</span></Button>
          } sections={[{ items: [
            { label: t('library.settings'), icon: <Settings />, run: () => setSettingsOpen(true) },
            { label: t('library.stylesheet'), icon: <Palette />, run: onOpenStylesheet },
            !isShowcase && { label: locale==='en'?'MCP connections':'Conexões MCP', icon: <Plug />, run: () => setMcpOpen(true) },
            onOpenMcpDocs && { label: locale==='en'?'MCP guide':'Guia MCP', icon: <Server />, run: onOpenMcpDocs },
            onBackHome && { label: t('common.home'), icon: <ArrowLeft />, run: onBackHome },
          ] }]} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 gap-3 px-2 pb-2 sm:px-4 sm:pb-4">
        {!collapsed && <aside className="shelf-nav hidden w-56 shrink-0 flex-col rounded-2xl md:flex lg:w-64">
          <ScrollArea className="min-h-0 flex-1">
            <h2 className="px-6 pt-6 pb-3 font-serif text-2xl">{t('library.libraryName')}</h2>
            <nav className="space-y-1 px-3 pb-3" aria-label={t('library.sectionTitle')}>
              {shelves.map(({id, label, count}) => (
                <button type="button" key={id === null ? 'all' : 'shelf-' + id} aria-pressed={selectedShelf.id === id}
                  onClick={() => setShelf(id)}>
                  {id ? <Layers /> : <BookOpen />}<span className="min-w-0 flex-1">{label}</span>{count}
                </button>
              ))}
            </nav>
          </ScrollArea>
          {folder && <Button variant="ghost" className="m-3 h-auto justify-start p-3" onClick={() => setSettingsOpen(true)}
            title={booksRoot || undefined}>
            <FolderOpen /><span className="min-w-0 text-left"><span className="block text-xs opacity-70">{t('library.local')}</span>
            <span className="block truncate">{folder}</span></span>
          </Button>}
        </aside>}
        <ScrollArea className="bg-card min-w-0 flex-1 rounded-2xl border shadow-xs">
        <main className="mx-auto max-w-7xl space-y-4 p-4 wrap-anywhere sm:space-y-6 sm:p-5 lg:p-9">
          {isShowcase && <GamebookShowcase />}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="max-md:sr-only font-serif text-3xl font-medium tracking-tight sm:text-4xl">{selectedShelf.label}
              {!loading && !empty && <span className="text-muted-foreground bg-muted ml-3 rounded-full px-2.5 py-1 align-middle font-sans text-sm font-normal tabular-nums">{model.count}</span>}
            </h1>
              <CommandMenu title={t('library.sectionTitle')} trigger={
                <Button className="min-w-0 flex-1 justify-start md:hidden" variant="outline"><Layers /><span className="truncate">{selectedShelf.label}</span><span className="text-muted-foreground">{model.count}</span></Button>
              } sections={[{ items: shelves.map(item => ({ label: item.label, run: () => setShelf(item.id) })) }]} />
            {!isShowcase && <CommandMenu title={locale==='en'?'New':'Novo'} trigger={<Button size="sm"><Plus/>{locale==='en'?'New':'Novo'}</Button>} sections={[{items:[
{label:t('library.newBook'),icon:<BookOpen/>,run:newBook},
{label:t('collections.newCollection'),icon:<FolderKanban/>,run:()=>setCollectionDialogOpen(true)}
]}]}/>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!empty && <>
              <div className="relative min-w-40 flex-1">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                <Input className="pl-9" type="search" aria-label={searchLabel} placeholder={searchLabel}
                  value={query} onChange={event => setQuery(event.target.value)} />
              </div>
              {visibleBooks.length > 1 && <CommandMenu title={t('library.sort')} trigger={
                <Button variant="outline" aria-label={t('library.sort')}><ArrowDownWideNarrow /><span className="hidden sm:inline">{t(sortTitle ? 'library.alphabet' : 'library.recent')}</span></Button>
              } sections={[{ items: [
                { label: t('library.alphabet'), run: () => setSortTitle(true) },
                { label: t('library.recent'), run: () => setSortTitle(false) },
              ] }]} />}
            </>}
          </div>
          {failed && <div role="alert" className="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm">
            <span>{t('library.loadFailed')}</span>
            <Button variant="outline" onClick={() => { void onRefreshBooks(); void refreshCollections() }}>{t('library.retry')}</Button>
          </div>}
          {loading ? (
            <div className="text-muted-foreground py-16 text-center text-sm">
              {t('library.loadingBooks')}
            </div>
          ) : empty ? (
            !failed && <FirstBook create={newBook} folder={booksRoot} settings={() => setSettingsOpen(true)} />
          ) : (
            <div className="space-y-10">
              {!visibleCollections.length && !visibleBooks.length && (
                <div className="space-y-3 py-10 text-center" role="status">
                  <p>{t('library.noMatches')}</p>
                  <Button variant="outline" onClick={() => { setShelf(null); setQuery('') }}>{shelves[0].label}</Button>
                </div>
              )}
              {visibleCollections.map(({ col, entries }) => (
                <section key={col.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Layers className="text-primary size-4" />
                        {!model.selected && <h2 className="font-serif text-xl font-medium">{col.title}</h2>}
                        <Badge variant="secondary" className="text-xs">
                          {col.tomes.length === 1
                            ? t('collections.tomesCountSingular', { count: 1 })
                            : t('collections.tomesCount', { count: col.tomes.length })}
                        </Badge>
                        {col.sharedCharacterCount > 0 && (
                          <Badge variant="outline" className="text-xs">
                            <Users className="mr-1 size-3" />
                            {t('collections.sharedCharactersCount', {
                              count: col.sharedCharacterCount,
                            })}
                          </Badge>
                        )}
                      </div>
                      {col.subtitle && (
                        <p className="text-muted-foreground text-xs">{col.subtitle}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isShowcase && <Button size="sm" variant="outline" aria-label={t('knowledge.tabLabel') + ' · ' + col.title}
                        onClick={() => setKnowledgeCollection(col)}>
                        <FolderOpen />{t('knowledge.tabLabel')}
                      </Button>}
                      {!isShowcase && col.tomes.length>0 && <Button size="sm" variant="outline" onClick={()=>onReviewCollection(col.tomes[0].bookId)}>
                        <BookOpen/>{t('desk.title')}
                      </Button>}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t('collections.editCollection')}
                        title={t('collections.editCollection')}
                        onClick={() => {
                          setEditCol(col)
                          setEditColTitle(col.title)
                          setEditColSubtitle(col.subtitle || '')
                          setEditColDesc(col.description || '')
                        }}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={t('collections.addTome')}
                        title={t('collections.addTome')}
                        onClick={() => {
                          setTomeTargetCol(col)
                          setAddBookMode('new')
                          setTomeTitle('')
                          setTomeSubtitle('')
                          setTomeLabel('')
                          setSelectedStandaloneId(
                            standaloneBooks.find(
                              (b) => (b.bookKind || 'fiction') === (col.bookKind || 'fiction'),
                            )?.id ?? '',
                          )
                        }}
                      >
                        <Plus className="size-3.5" />
                        <span className="hidden sm:inline">{t('collections.addTome')}</span>
                      </Button>
                    </div>
                  </div>
                  <div className="book-grid">
                    {entries.map(({ book, tome, index }) => renderBookCard(book, {
                      col, order: tome.order, index, total: col.tomes.length, label: tome.label,
                    }))}
                  </div>
                </section>
              ))}

              {visibleBooks.length > 0 && (
                <section className="space-y-4">
                  {collections.length > 0 && (
                    <h3 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
                      {t('collections.standaloneSection')}
                    </h3>
                  )}
                  <div className="book-grid">
                    {visibleBooks.map((book) => renderBookCard(book))}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
        </ScrollArea>
      </div>

      <AppDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={t('library.dialogTitle')}
        description={t('library.dialogDesc')}
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="create-book-form" disabled={creating || !title.trim()}>
              {creating ? t('library.creating') : t('library.createButton')}
            </Button>
          </>
        }
      >
        {formError && <p role="alert" className="text-destructive text-sm">{formError}</p>}
        <form id="create-book-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="book-title">{t('library.fieldTitle')}</Label>
            <Input
              id="book-title"
              placeholder={t('library.titlePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <FormatPicker value={format} change={setFormat}/>
          {format==='interactive' && <>
          <GuidedSelect ariaLabel={locale==='en'?'Starting point':'Ponto de partida'} value={adapt} onValueChange={setAdapt}
            help={locale==='en'?'Copies saved chapter text only. Each chapter becomes a passage linked to the next.':'Copia apenas o texto salvo dos capítulos. Cada um vira uma passagem ligada à próxima. Personagens, imagens e alterações futuras ficam separados.'}
            options={[{value:'-',label:locale==='en'?'Blank gamebook':'Livro-jogo em branco'},...books.filter(b=>b.format!=='interactive').map(b=>({value:b.id,label:(locale==='en'?'Adapt · ':'Adaptar · ')+b.title}))]}/>
          {adapt!=='-' && <p className="text-sm">{locale==='en'?'Independent copy of saved chapter text.':'Cópia independente do texto salvo. O livro original permanece intacto.'}</p>}</>}
          <BookKindPicker
            value={newBookKind}
            onChange={setNewBookKind}
            isEn={locale === 'en'}
          />
          <p className="text-sm text-muted-foreground">{newBookKind==='fiction' ?
            (locale==='en'?'Review characters, plot and continuity.':'Revise personagens, enredo e continuidade.') :
            (locale==='en'?'Review concepts, arguments and examples.':'Revise conceitos, argumentos e exemplos.')}</p>
          <details className="space-y-3 rounded-xl border p-3" onInvalidCapture={e=>e.currentTarget.open=true}>
            <summary className="cursor-pointer text-sm font-medium">{locale==='en'?'More details (optional)':'Mais detalhes (opcional)'}</summary>
          <div className="space-y-1.5">
            <Label htmlFor="book-subtitle">{t('library.fieldSubtitle')}</Label>
            <Input
              id="book-subtitle"
              placeholder={t('library.subtitlePlaceholder')}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-author">{t('library.author')}</Label>
            <Input id="book-author" value={author} onChange={event => setAuthor(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-target">{t('library.fieldTargetWords')}</Label>
            <Input
              id="book-target"
              type="number"
              min={1000}
              step={1000}
              value={targetWords}
              onChange={(e) => setTargetWords(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-description">{t('library.fieldDescription')}</Label>
            <Textarea
              id="book-description"
              placeholder={t('library.descPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          </details>
        </form>
      </AppDialog>

      {mcpOpen && <ConnectionsDialog close={()=>setMcpOpen(false)}/>}
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={(next) => {
          setBooksRoot(next.booksRoot)
          setDefaults({ author: next.config.defaultAuthor || '', target: next.config.defaultTargetWords || 40000 })
          void onRefreshBooks()
          void refreshCollections()
        }}
      />

      {knowledgeCollection && <Suspense fallback={null}>
        <CollectionKnowledgeDialog collection={knowledgeCollection} onClose={() => setKnowledgeCollection(undefined)} />
      </Suspense>}

      <AppDialog
        open={collectionDialogOpen}
        onOpenChange={setCollectionDialogOpen}
        title={t('collections.newCollectionTitle')}
        description={t('collections.newCollectionDesc')}
        footer={
          <>
            <Button variant="outline" onClick={() => setCollectionDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="create-collection-form"
              disabled={creatingCol || !colTitle.trim()}
            >
              {creatingCol ? t('collections.creatingCollection') : t('collections.createCollection')}
            </Button>
          </>
        }
      >
        <form id="create-collection-form" onSubmit={handleCreateCollection} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="col-title">{t('collections.collectionTitleLabel')}</Label>
            <Input
              id="col-title"
              placeholder={t('collections.collectionTitlePh')}
              value={colTitle}
              onChange={(e) => setColTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="col-subtitle">{t('collections.collectionSubtitleLabel')}</Label>
            <Input
              id="col-subtitle"
              placeholder={t('collections.collectionSubtitlePh')}
              value={colSubtitle}
              onChange={(e) => setColSubtitle(e.target.value)}
            />
          </div>
          <BookKindPicker
            value={colBookKind}
            onChange={setColBookKind}
            isEn={locale === 'en'}
          />
          <div className="space-y-1.5">
            <Label htmlFor="col-desc">{t('collections.collectionDescLabel')}</Label>
            <Textarea
              id="col-desc"
              placeholder={t('collections.collectionDescPh')}
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
            />
          </div>
        </form>
      </AppDialog>

      <AppDialog
        open={Boolean(tomeTargetCol)}
        onOpenChange={(open) => {
          if (!open) setTomeTargetCol(null)
        }}
        title={t('collections.addTomeTitle', { title: tomeTargetCol?.title ?? '' })}
        description={t('collections.addTomeDesc', {
          next: (tomeTargetCol?.tomes.length ?? 0) + 1,
        })}
        footer={
          <>
            <Button variant="outline" onClick={() => setTomeTargetCol(null)}>
              {t('common.cancel')}
            </Button>
            {addBookMode === 'new' ? (
              <Button
                type="submit"
                form="create-tome-form"
                disabled={creatingTome || !tomeTitle.trim()}
              >
                {creatingTome ? t('collections.creatingTome') : t('collections.createTome')}
              </Button>
            ) : (
              <Button
                type="submit"
                form="attach-tome-form"
                disabled={creatingTome || !selectedStandaloneId}
              >
                {creatingTome
                  ? t('collections.attachingBook')
                  : t('collections.attachBookButton')}
              </Button>
            )}
          </>
        }
      >
        <Tabs
          value={addBookMode}
          onValueChange={(v) => setAddBookMode(v as 'new' | 'attach')}
          className="space-y-4"
        >
          {standaloneBooks.length > 0 && (
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="new">{t('collections.createNewBookTab')}</TabsTrigger>
              <TabsTrigger value="attach">{t('collections.attachExistingTab')}</TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="new" className="mt-0">
            <form id="create-tome-form" onSubmit={handleCreateTome} className="space-y-4">
              <FormatPicker value={tomeFormat} change={setTomeFormat}/>
              <div className="space-y-1.5">
                <Label htmlFor="tome-title">{t('collections.tomeTitleLabel')}</Label>
                <Input
                  id="tome-title"
                  placeholder={t('collections.tomeTitlePh')}
                  value={tomeTitle}
                  onChange={(e) => setTomeTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tome-label">{t('collections.tomeLabelField')}</Label>
                <Input
                  id="tome-label"
                  placeholder={t('collections.tomeLabelPh')}
                  value={tomeLabel}
                  onChange={(e) => setTomeLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tome-subtitle">{t('collections.collectionSubtitleLabel')}</Label>
                <Input
                  id="tome-subtitle"
                  value={tomeSubtitle}
                  onChange={(e) => setTomeSubtitle(e.target.value)}
                />
              </div>
            </form>
          </TabsContent>

          <TabsContent value="attach" className="mt-0">
            <form id="attach-tome-form" onSubmit={handleAttachExistingBook} className="space-y-4">
              <div className="space-y-2">
                <Label>{t('collections.selectStandaloneBook')}</Label>
                {compatibleStandaloneBooks.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    {locale === 'en'
                      ? 'No standalone books of the same type (Fiction / Non-Fiction) available to attach.'
                      : 'Nenhum livro avulso do mesmo tipo (Ficção / Não-Ficção) disponível para vincular.'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {compatibleStandaloneBooks.map((b) => (
                      <label
                        key={b.id}
                        className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                          selectedStandaloneId === b.id
                            ? 'border-primary bg-primary/8'
                            : 'hover:bg-accent/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="attach-book"
                            value={b.id}
                            checked={selectedStandaloneId === b.id}
                            onChange={() => setSelectedStandaloneId(b.id)}
                          />
                          <span className="font-medium">{b.title}</span>
                        </div>
                        <span className="text-muted-foreground text-xs">
                          {pluralize(
                            b.chapterCount,
                            t('library.chapterSingular'),
                            t('library.chaptersCount'),
                            locale,
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attach-label">{t('collections.tomeLabelField')}</Label>
                <Input
                  id="attach-label"
                  placeholder={t('collections.tomeLabelPh')}
                  value={tomeLabel}
                  onChange={(e) => setTomeLabel(e.target.value)}
                />
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </AppDialog>

      <AppDialog
        open={Boolean(editCol)}
        onOpenChange={(open) => {
          if (!open) setEditCol(null)
        }}
        title={t('collections.editCollectionTitle')}
        description={t('collections.editCollectionDesc')}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditCol(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="edit-collection-form"
              disabled={savingCol || !editColTitle.trim()}
            >
              {savingCol ? t('collections.savingCollection') : t('common.saveChanges')}
            </Button>
          </>
        }
      >
        <form id="edit-collection-form" onSubmit={handleSaveCollectionMeta} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-col-title">{t('collections.collectionTitleLabel')}</Label>
            <Input
              id="edit-col-title"
              value={editColTitle}
              onChange={(e) => setEditColTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-col-subtitle">{t('collections.collectionSubtitleLabel')}</Label>
            <Input
              id="edit-col-subtitle"
              value={editColSubtitle}
              onChange={(e) => setEditColSubtitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-col-desc">{t('collections.collectionDescLabel')}</Label>
            <Textarea
              id="edit-col-desc"
              value={editColDesc}
              onChange={(e) => setEditColDesc(e.target.value)}
            />
          </div>
        </form>
      </AppDialog>

      <AppConfirmDialog
        open={Boolean(detachTarget)}
        onOpenChange={(open) => {
          if (!open) setDetachTarget(null)
        }}
        title={t('collections.detachConfirmTitle')}
        description={t('collections.detachConfirmDesc', {
          title: detachTarget?.bookTitle ?? '',
        })}
        confirmLabel={t('collections.detachConfirmAction')}
        onConfirm={() => void handleConfirmDetach()}
      />

      <AppConfirmDialog
        open={Boolean(deleteBookTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteBookTarget(null)
        }}
        title={t('recovery.move')+' · '+deleteBookTarget?.title}
        description={t('recovery.explain')}
        confirmLabel={t('recovery.move')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={handleConfirmDeleteBook}
      />

      <AppDialog
        open={Boolean(promoteBook)}
        onOpenChange={(open) => {
          if (!open) {
            setPromoteBook(null)
            setPromoteError(null)
          }
        }}
        title={t('collections.promoteTitle')}
        description={t('collections.promoteDesc', { title: promoteBook?.title ?? '' })}
        footer={
          <>
            <Button variant="outline" onClick={() => setPromoteBook(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="promote-book-form"
              disabled={promoting || !promoteTitle.trim()}
            >
              {promoting ? t('collections.promoting') : t('collections.promoteButton')}
            </Button>
          </>
        }
      >
        <form id="promote-book-form" onSubmit={handlePromoteBook} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="promote-title">{t('collections.collectionTitleLabel')}</Label>
            <Input
              id="promote-title"
              value={promoteTitle}
              onChange={(e) => setPromoteTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promote-subtitle">{t('collections.collectionSubtitleLabel')}</Label>
            <Input
              id="promote-subtitle"
              value={promoteSubtitle}
              onChange={(e) => setPromoteSubtitle(e.target.value)}
            />
          </div>
          {promoteError && (
            <p className="text-destructive text-xs">{promoteError}</p>
          )}
        </form>
      </AppDialog>
    </div>
  )
}
