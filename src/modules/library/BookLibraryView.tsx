import { CommandMenu } from '@ghost/ui'
import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderKanban,
  FolderMinus,
  FolderOpen,
  Layers,
  Palette,
  Pencil,
  Plus,
  Server,
  Settings,
  Trash2,
  Users,
} from 'lucide-react'
import {
  AppButton,
  AppCard,
  AppConfirmDialog,
  AppDialog,
  AppEmptyState,
  AppSectionHeader,
  AppThemeToggle,
  Badge,
  BrandLogo,
  Button,
  Input,
  Label,
  Progress,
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
import { formatNumber, formatRelativeDate, pluralize } from '@/lib/text-metrics'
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
      <Label>{isEn ? 'Work type' : 'Tipo de obra'}</Label>
      <div className="grid grid-cols-2 gap-2">
        {options.map((opt) => {
          const active = value === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                active
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border/70 hover:bg-accent/50 text-muted-foreground'
              }`}
            >
              <div className="text-xs font-semibold">{opt.title}</div>
              <div className="mt-0.5 text-[11px] leading-snug opacity-80">{opt.hint}</div>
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
  onBackHome: () => void
  onOpenStylesheet: () => void
  onOpenMcpDocs?: () => void
  onOpenBook: (bookId: string) => void
  onCreateBook: (input: CreateBookInput) => Promise<void>
  onRefreshBooks: () => Promise<void>
}

export function BookLibraryView({
  books,
  loading,
  theme,
  onToggleTheme,
  onBackHome,
  onOpenStylesheet,
  onOpenMcpDocs,
  onOpenBook,
  onCreateBook,
  onRefreshBooks,
}: BookLibraryViewProps) {
  const { t, locale } = useI18n()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [newBookKind, setNewBookKind] = useState<BookKind>('fiction')
  const [targetWords, setTargetWords] = useState('45000')
  const [creating, setCreating] = useState(false)
  const [booksRoot, setBooksRoot] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [collections, setCollections] = useState<CollectionSummary[]>([])

  // New collection dialog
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
  const [deleteBookTarget, setDeleteBookTarget] = useState<BookSummary | null>(null)
  const [reorderingColId, setReorderingColId] = useState<string | null>(null)

  // Promote standalone book dialog
  const [promoteBook, setPromoteBook] = useState<BookSummary | null>(null)
  const [promoteTitle, setPromoteTitle] = useState('')
  const [promoteSubtitle, setPromoteSubtitle] = useState('')
  const [promoting, setPromoting] = useState(false)
  const [promoteError, setPromoteError] = useState<string | null>(null)

  const refreshCollections = useCallback(async () => {
    try {
      const list = await collectionRepository.listCollections()
      setCollections(list)
    } catch {
      // Keep UI resilient if collections endpoint is not populated yet
    }
  }, [])

  useEffect(() => {
    void bookRepository.getConfig().then((cfg) => setBooksRoot(cfg.booksRoot))
    void refreshCollections()
  }, [refreshCollections, books.length])

  useLiveSync(['collections', 'meta', 'chapters'], () => {
    void refreshCollections()
  })

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setCreating(true)
    try {
      await onCreateBook({
        title,
        subtitle,
        description,
        bookKind: newBookKind,
        targetWords: Number(targetWords) || 40000,
      })
      setDialogOpen(false)
      setTitle('')
      setSubtitle('')
      setDescription('')
      setNewBookKind('fiction')
    } finally {
      setCreating(false)
    }
  }

  async function handleCreateCollection(event: React.FormEvent) {
    event.preventDefault()
    if (!colTitle.trim()) return
    setCreatingCol(true)
    try {
      await collectionRepository.createCollection({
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
        title: tomeTitle.trim(),
        subtitle: tomeSubtitle.trim(),
        label: tomeLabel.trim() || undefined,
      })
      setTomeTargetCol(null)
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

  const standaloneBooks = books.filter((b) => !b.collectionId)
  const compatibleStandaloneBooks = tomeTargetCol
    ? standaloneBooks.filter(
        (b) => (b.bookKind || 'fiction') === (tomeTargetCol.bookKind || 'fiction'),
      )
    : standaloneBooks
  const bookById = new Map(books.map((b) => [b.id, b]))

  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<string | null>(null)
  const shelves = [
    { id: null, label: locale === 'en' ? 'All books' : 'Todos os livros', count: books.length },
    { id: '', label: t('collections.standaloneSection'), count: standaloneBooks.length },
    ...collections.map(col => ({ id: col.id, label: col.title, count: col.tomes.length })),
  ]
  const selectedShelf = shelves.find(item => item.id === shelf) ?? shelves[0]
  const searchLabel = locale === 'en' ? 'Search by title or author' : 'Buscar por título ou autor'
  const term = query.trim().toLocaleLowerCase()
  const matches = (book?: BookSummary) => !!book &&
    [book.title, book.subtitle, book.author].some(value => value?.toLocaleLowerCase().includes(term))
  const visibleBooks = selectedShelf.id ? [] : standaloneBooks.filter(matches)
  const visibleCollections = collections.filter(col =>
    (selectedShelf.id === null || selectedShelf.id === col.id) &&
    (!term || col.tomes.some(tome => matches(bookById.get(tome.bookId)))))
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
    const hasTarget = book.targetWords > 0
    const progress = hasTarget
      ? Math.min(100, Math.round((book.totalWords / book.targetWords) * 100))
      : 0
    return (
      <AppCard
        key={book.id}
        accentColor="var(--primary)"
        title={
          <div className="space-y-2">
            {(colContext || hasTarget) && (
              <div className="flex items-center justify-between gap-2">
                <div>
                  {colContext && (
                    <Badge variant="outline" className="shrink-0">
                      {colContext.label || t('collections.tomeBadge', { order: colContext.order })}
                    </Badge>
                  )}
                </div>
                {hasTarget && (
                  <Badge variant="secondary" className="shrink-0">
                    {progress}%
                  </Badge>
                )}
              </div>
            )}
            <button type="button" className="hover:text-primary block cursor-pointer text-left font-serif text-2xl leading-snug"
              onClick={() => onOpenBook(book.id)}>{book.title}</button>
            {book.author && <span className="text-muted-foreground block text-sm font-normal">{book.author}</span>}
          </div>
        }
        description={
          book.subtitle ? (
            <span className="line-clamp-2 text-xs leading-relaxed">{book.subtitle}</span>
          ) : undefined
        }
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Users className="size-3.5 shrink-0" />
              {book.bookKind === 'nonfiction'
                ? pluralize(
                    book.characterCount,
                    locale === 'en' ? 'concept/practice' : 'conceito/prática',
                    locale === 'en' ? 'concepts & practices' : 'conceitos e práticas',
                    locale,
                  )
                : pluralize(
                    book.characterCount,
                    t('library.characterSingular'),
                    t('library.charactersCount'),
                    locale,
                  )}
            </span>
            <div className="flex items-center gap-1">
              {colContext ? (
                <>
                  {colContext.total > 1 && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground h-8 w-7 p-0"
                        disabled={colContext.index === 0 || reorderingColId === colContext.col.id}
                        title={t('collections.moveEarlier')}
                        onClick={() => void handleMoveInCollection(colContext.col, book.id, -1)}
                      >
                        <ChevronLeft className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground h-8 w-7 p-0"
                        disabled={
                          colContext.index === colContext.total - 1 ||
                          reorderingColId === colContext.col.id
                        }
                        title={t('collections.moveLater')}
                        onClick={() => void handleMoveInCollection(colContext.col, book.id, 1)}
                      >
                        <ChevronRight className="size-3.5" />
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-muted-foreground h-8 w-7 p-0"
                    title={t('collections.detachBook')}
                    onClick={() =>
                      setDetachTarget({
                        collectionId: colContext.col.id,
                        bookId: book.id,
                        bookTitle: book.title,
                      })
                    }
                  >
                    <FolderMinus className="size-3.5" />
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground h-8 px-2 text-xs"
                  title={t('collections.groupIntoCollection')}
                  onClick={() => {
                    setPromoteBook(book)
                    setPromoteTitle(book.title)
                    setPromoteSubtitle(book.subtitle || '')
                  }}
                >
                  <Layers className="size-3.5" />
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive h-8 w-7 p-0"
                title={t('common.delete')}
                onClick={() => setDeleteBookTarget(book)}
              >
                <Trash2 className="size-3.5" />
              </Button>
              <Button size="sm" className="shrink-0" onClick={() => onOpenBook(book.id)}>
                {t('collections.openStudio')}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {book.description && (
            <p className="text-muted-foreground line-clamp-3 text-sm leading-relaxed">
              {book.description}
            </p>
          )}
          <div className="space-y-2">
            {hasTarget && <Progress value={progress} className="h-1.5" />}
            <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
              <span>
                {hasTarget
                  ? t('library.wordsOfTarget', {
                      total: formatNumber(book.totalWords, locale),
                      target: formatNumber(book.targetWords, locale),
                    })
                  : t('library.wordsOnly', {
                      total: formatNumber(book.totalWords, locale),
                    })}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <FileText className="size-3.5" />
                {pluralize(
                  book.chapterCount,
                  t('library.chapterSingular'),
                  t('library.chaptersCount'),
                  locale,
                )}
              </span>
            </div>
            <p className="text-muted-foreground/80 text-xs">
              {t('library.updatedAt', {
                date: formatRelativeDate(book.updatedAt, locale),
              })}
            </p>
          </div>
        </div>
      </AppCard>
    )
  }

  return (
    <div className="writer-library bg-background flex h-dvh flex-col overflow-hidden">
      <header className="bg-card flex shrink-0 items-center justify-between gap-2 border-b px-3 py-3 sm:px-6">
        <BrandLogo className="max-sm:[&_span:last-child]:hidden" />
        <div className="flex items-center gap-1">
          <AppLanguageToggle showLabel={false} />
          <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          <CommandMenu title={studio} trigger={
            <Button variant="outline" size="sm" aria-label={studio}><Settings /><span className="hidden sm:inline">{studio}</span></Button>
          } sections={[{ items: [
            { label: t('library.settings'), icon: <Settings />, run: () => setSettingsOpen(true) },
            { label: t('library.stylesheet'), icon: <Palette />, run: onOpenStylesheet },
            onOpenMcpDocs && { label: 'MCP', icon: <Server />, run: onOpenMcpDocs },
            { label: t('common.home'), icon: <ArrowLeft />, run: onBackHome },
          ] }]} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="shelf-nav hidden w-60 shrink-0 flex-col md:flex">
          <Button className="m-4 justify-start" variant="outline" onClick={() => setCollectionDialogOpen(true)}>
            <FolderKanban />{t('collections.newCollection')}
          </Button>
          <ScrollArea className="min-h-0 flex-1">
            <nav className="space-y-1 px-3 pb-6" aria-label={t('library.sectionTitle')}>
              {shelves.map(({id, label, count}) => (
                <button type="button" key={id === null ? 'all' : 'shelf-' + id} aria-pressed={selectedShelf.id === id}
                  onClick={() => setShelf(id)}>
                  {id ? <Layers /> : <BookOpen />}<span className="min-w-0 flex-1">{label}</span>{count}
                </button>
              ))}
            </nav>
          </ScrollArea>
        </aside>
        <ScrollArea className="min-w-0 flex-1">
        <main className="studio-page mx-auto max-w-6xl space-y-6 p-4 lg:p-9">
          <AppSectionHeader
            title={t('library.sectionTitle')}
            subtitle={t('library.sectionSubtitle')}
            action={
              <AppButton leftIcon={<Plus />} onClick={() => setDialogOpen(true)}>
                {t('library.newBook')}
              </AppButton>
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex w-full flex-wrap gap-2 md:hidden">
              <CommandMenu title={t('library.sectionTitle')} trigger={
                <Button className="max-w-full" variant="outline"><Layers /><span className="truncate">{selectedShelf.label}</span></Button>
              } sections={[{ items: shelves.map(item => ({ label: item.label, run: () => setShelf(item.id) })) }]} />
              <Button variant="ghost" onClick={() => setCollectionDialogOpen(true)}>
                <FolderKanban />{t('collections.newCollection')}
              </Button>
            </div>
            <Input className="bg-card min-w-40 flex-1" type="search" aria-label={searchLabel}
              placeholder={searchLabel} value={query} onChange={event => setQuery(event.target.value)} />
            {booksRoot && <Button variant="ghost" className="text-muted-foreground max-w-full sm:max-w-xs"
              onClick={() => setSettingsOpen(true)} title={t('library.activeFolderHint')}>
              <FolderOpen /><span className="truncate">{booksRoot}</span>
            </Button>}
          </div>

          {loading ? (
            <div className="text-muted-foreground py-16 text-center text-sm">
              {t('library.loadingBooks')}
            </div>
          ) : books.length === 0 && collections.length === 0 ? (
            <AppEmptyState
              icon={<BookOpen className="size-5" />}
              title={t('library.emptyTitle')}
              description={t('library.emptyDesc')}
              action={
                <Button onClick={() => setDialogOpen(true)}>
                  <Plus className="size-4" />
                  {t('library.createButton')}
                </Button>
              }
            />
          ) : (
            <div className="space-y-10">
              {!visibleCollections.length && !visibleBooks.length && (
                <div className="space-y-3 py-10 text-center" role="status">
                  <p>{locale === 'en' ? 'No books here yet.' : 'Nenhum livro encontrado aqui.'}</p>
                  <Button variant="outline" onClick={() => { setShelf(null); setQuery('') }}>{shelves[0].label}</Button>
                </div>
              )}
              {visibleCollections.map((col) => (
                <section key={col.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Layers className="text-primary size-4" />
                        <h3 className="font-serif text-xl font-medium">{col.title}</h3>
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
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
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
                        {t('collections.addTome')}
                      </Button>
                    </div>
                  </div>
                  <div className="book-grid">
                    {[...col.tomes]
                      .sort((a, b) => a.order - b.order)
                      .map((tome, idx, arr) => {
                        const summary = bookById.get(tome.bookId)
                        if (!summary || !matches(summary)) return null
                        return renderBookCard(summary, {
                          col,
                          order: tome.order,
                          index: idx,
                          total: arr.length,
                          label: tome.label,
                        })
                      })}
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
          <div className="space-y-1.5">
            <Label htmlFor="book-subtitle">{t('library.fieldSubtitle')}</Label>
            <Input
              id="book-subtitle"
              placeholder={t('library.subtitlePlaceholder')}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>
          <BookKindPicker
            value={newBookKind}
            onChange={setNewBookKind}
            isEn={locale === 'en'}
          />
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
        </form>
      </AppDialog>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={(next) => {
          setBooksRoot(next.booksRoot)
          void onRefreshBooks()
          void refreshCollections()
        }}
      />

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
        title={`Deletar "${deleteBookTarget?.title ?? ''}"?`}
        description={
          deleteBookTarget?.bookKind === 'nonfiction'
            ? 'Todos os capítulos, conceitos, práticas, diagramas, imagens e histórico deste livro serão apagados permanentemente do disco.'
            : 'Todos os capítulos, personagens, ilustrações, imagens e histórico deste livro serão apagados permanentemente do disco.'
        }
        confirmLabel="Deletar livro"
        cancelLabel={t('common.cancel')}
        confirmMatchText="deletar"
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
