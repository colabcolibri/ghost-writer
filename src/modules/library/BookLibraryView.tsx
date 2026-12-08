import { useEffect, useState } from 'react'
import { ArrowLeft, BookOpen, FileText, FolderOpen, Palette, Plus, Settings, Users } from 'lucide-react'
import {
  AppButton,
  AppCard,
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
  Textarea,
} from '@/components'
import type { ThemeMode } from '@/hooks/use-theme'
import { AppLanguageToggle, useI18n } from '@/i18n'
import { bookRepository, type CreateBookInput } from '@/lib/book-repository'
import { formatNumber, formatRelativeDate, pluralize } from '@/lib/text-metrics'
import { SettingsDialog } from '@/modules/library/SettingsDialog'
import type { BookSummary } from '@/types/book'

interface BookLibraryViewProps {
  books: BookSummary[]
  loading: boolean
  theme: ThemeMode
  onToggleTheme: () => void
  onBackHome: () => void
  onOpenStylesheet: () => void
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
  onOpenBook,
  onCreateBook,
  onRefreshBooks,
}: BookLibraryViewProps) {
  const { t } = useI18n()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetWords, setTargetWords] = useState('45000')
  const [creating, setCreating] = useState(false)
  const [booksRoot, setBooksRoot] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    void bookRepository.getConfig().then((cfg) => setBooksRoot(cfg.booksRoot))
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    setCreating(true)
    try {
      await onCreateBook({
        title,
        subtitle,
        description,
        targetWords: Number(targetWords) || 40000,
      })
      setDialogOpen(false)
      setTitle('')
      setSubtitle('')
      setDescription('')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="bg-background flex h-screen flex-col overflow-hidden">
      <header className="bg-card/95 shrink-0 border-b backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <BrandLogo subtitle={t('library.subtitle')} />
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onBackHome}>
              <ArrowLeft className="size-4" />
              {t('common.home')}
            </Button>
            <Button variant="ghost" size="sm" onClick={onOpenStylesheet}>
              <Palette className="size-4" />
              {t('library.stylesheet')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSettingsOpen(true)}>
              <Settings className="size-4" />
              Configurações
            </Button>
            <AppLanguageToggle />
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
            <AppButton leftIcon={<Plus className="size-4" />} onClick={() => setDialogOpen(true)}>
              {t('library.newBook')}
            </AppButton>
          </div>
        </div>
      </header>

      <ScrollArea className="flex-1">
        <main className="mx-auto max-w-6xl space-y-8 px-6 py-10">
          <AppSectionHeader
            title="Sua Biblioteca"
            subtitle="Seus manuscritos, personagens e anotações salvos automaticamente no seu computador."
            action={
              booksRoot ? (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="bg-muted/70 text-muted-foreground hover:text-foreground hover:bg-muted flex max-w-sm items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer"
                  title="Clique para alterar a pasta dos livros"
                >
                  <FolderOpen className="size-3.5 shrink-0" />
                  <span className="truncate">{booksRoot}</span>
                </button>
              ) : undefined
            }
          />

          {loading ? (
            <div className="text-muted-foreground py-16 text-center text-sm">
              Carregando biblioteca...
            </div>
          ) : books.length === 0 ? (
            <AppEmptyState
              icon={<BookOpen className="size-5" />}
              title="Nenhum livro encontrado"
              description="Crie seu primeiro livro para começar a estruturar capítulos, mapear personagens e marcar trechos."
              action={
                <Button onClick={() => setDialogOpen(true)}>
                  <Plus className="size-4" />
                  Criar primeiro livro
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {books.map((book) => {
                const hasTarget = book.targetWords > 0
                const progress = hasTarget
                  ? Math.min(100, Math.round((book.totalWords / book.targetWords) * 100))
                  : 0
                return (
                  <AppCard
                    key={book.id}
                    accentColor="var(--primary)"
                    title={<span className="font-serif text-2xl leading-snug">{book.title}</span>}
                    description={
                      book.subtitle ? (
                        <span className="line-clamp-2 text-xs leading-relaxed">{book.subtitle}</span>
                      ) : undefined
                    }
                    headerAction={
                      hasTarget ? (
                        <Badge variant="secondary" className="shrink-0">
                          {progress}%
                        </Badge>
                      ) : undefined
                    }
                    footer={
                      <div className="flex w-full items-center justify-between gap-3">
                        <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                          <Users className="size-3.5 shrink-0" />
                          {pluralize(book.characterCount, 'personagem', 'personagens')}
                        </span>
                        <Button size="sm" className="shrink-0" onClick={() => onOpenBook(book.id)}>
                          Abrir estúdio
                        </Button>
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
                              ? `${formatNumber(book.totalWords)} de ${formatNumber(book.targetWords)} palavras`
                              : `${formatNumber(book.totalWords)} palavras`}
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            <FileText className="size-3.5" />
                            {pluralize(book.chapterCount, 'capítulo', 'capítulos')}
                          </span>
                        </div>
                        <p className="text-muted-foreground/80 text-xs">
                          Atualizado em {formatRelativeDate(book.updatedAt)}
                        </p>
                      </div>
                    </div>
                  </AppCard>
                )
              })}
            </div>
          )}
        </main>
      </ScrollArea>

      <AppDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Novo Livro"
        description="Crie um novo projeto de livro para organizar capítulos, personagens e trechos."
        footer={
          <>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="create-book-form" disabled={creating || !title.trim()}>
              {creating ? 'Criando...' : 'Criar Livro'}
            </Button>
          </>
        }
      >
        <form id="create-book-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="book-title">Título do livro</Label>
            <Input
              id="book-title"
              placeholder="Ex: A Arte da Escuta"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-subtitle">Subtítulo</Label>
            <Input
              id="book-subtitle"
              placeholder="Uma jornada..."
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-target">Meta de palavras</Label>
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
            <Label htmlFor="book-description">Premissa / Sinopse curta</Label>
            <Textarea
              id="book-description"
              placeholder="Sobre o que é este livro?"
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
        }}
      />
    </div>
  )
}
