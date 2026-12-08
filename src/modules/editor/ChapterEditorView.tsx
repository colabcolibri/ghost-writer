import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BookmarkPlus, BookOpenCheck, Eye, EyeOff, PenLine, Printer, User } from 'lucide-react'
import {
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
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { buildMentionSnippet, findCharacterMentions } from '@/lib/character-detector'
import {
  CHAPTER_STATUS_META,
  countWords,
  estimateReadingMinutes,
  formatNumber,
} from '@/lib/text-metrics'
import { cn } from '@/lib/utils'
import { BookPageRenderer, type PreviewLayoutMode } from '@/modules/editorial/page-templates'

export type EditorMode = 'write' | 'mapped' | 'editorial'
import type {
  BookChapter,
  BookPart,
  ChapterStatus,
  CharacterProfile,
  IgnoredMention,
  PageTemplateId,
  PassageMark,
  TagCategory,
} from '@/types/book'

export interface JumpTarget {
  chapterId: string
  paragraphIndex: number
  token: number
}

interface ActiveMentionSelection {
  character: CharacterProfile
  snippet: string
}

interface ChapterEditorViewProps {
  bookId: string
  bookTitle: string
  bookSubtitle: string
  bookAuthor: string
  pageTemplate?: PageTemplateId
  parts: BookPart[]
  allChapters: BookChapter[]
  chapter: BookChapter
  content: string
  characters: CharacterProfile[]
  categories: TagCategory[]
  chapterMarks: PassageMark[]
  ignoredMentions: IgnoredMention[]
  jumpTarget: JumpTarget | null
  mode: EditorMode
  layoutMode: PreviewLayoutMode
  onChangeMode: (mode: EditorMode) => void
  onChangeLayoutMode: (layoutMode: PreviewLayoutMode) => void
  onChangeContent: (content: string) => void
  onUpdateChapterMeta: (patch: Partial<BookChapter>) => void
  onAddPassageMark: (mark: { categoryId: string; quote: string; note: string }) => void
  onDismissMention: (mention: { characterId: string; snippet: string }) => void
  onSelectCharacter: (characterId: string) => void
  onSelectChapter: (chapterId: string) => void
}

export function ChapterEditorView({
  bookId,
  bookTitle,
  bookSubtitle,
  bookAuthor,
  pageTemplate,
  parts,
  allChapters,
  chapter,
  content,
  characters,
  categories,
  chapterMarks,
  ignoredMentions,
  jumpTarget,
  mode,
  layoutMode,
  onChangeMode,
  onChangeLayoutMode,
  onChangeContent,
  onUpdateChapterMeta,
  onAddPassageMark,
  onDismissMention,
  onSelectCharacter,
  onSelectChapter,
}: ChapterEditorViewProps) {
  const [draftContent, setDraftContent] = useState(content)
  const [highlightedParagraph, setHighlightedParagraph] = useState<number | null>(null)
  const [selectedMention, setSelectedMention] = useState<ActiveMentionSelection | null>(null)
  const [selectedQuote, setSelectedQuote] = useState('')
  const [markDialogOpen, setMarkDialogOpen] = useState(false)
  const [markCategoryId, setMarkCategoryId] = useState(categories[0]?.id || '')
  const [markNote, setMarkNote] = useState('')
  const [selectionHint, setSelectionHint] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const mappedContainerRef = useRef<HTMLDivElement>(null)
  const syncTimerRef = useRef<number | null>(null)
  const lastCommittedRef = useRef(content)

  // Sync local draft when switching chapters or when external content changes
  useEffect(() => {
    setDraftContent(content)
    lastCommittedRef.current = content
  }, [chapter.id, content])

  // Flush pending draft on unmount or chapter change
  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current)
      }
    }
  }, [chapter.id])

  function handleDraftChange(nextValue: string) {
    setDraftContent(nextValue)
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current)
    }
    syncTimerRef.current = window.setTimeout(() => {
      if (nextValue !== lastCommittedRef.current) {
        lastCommittedRef.current = nextValue
        onChangeContent(nextValue)
      }
    }, 1000)
  }

  function flushDraftNow() {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current)
      syncTimerRef.current = null
    }
    if (draftContent !== lastCommittedRef.current) {
      lastCommittedRef.current = draftContent
      onChangeContent(draftContent)
    }
  }

  // Auto-resize textarea without losing scroll position / caret
  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el || mode !== 'write') return
    const viewport = el.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    const savedScrollTop = viewport ? viewport.scrollTop : 0

    el.style.height = 'auto'
    const nextHeight = Math.max(460, el.scrollHeight)
    el.style.height = `${nextHeight}px`

    if (viewport) {
      viewport.scrollTop = savedScrollTop
    }
  }, [draftContent, mode, chapter.id])

  useEffect(() => {
    if (!jumpTarget || jumpTarget.chapterId !== chapter.id) return
    onChangeMode('mapped')
    setHighlightedParagraph(jumpTarget.paragraphIndex)

    const timer = window.setTimeout(() => {
      const target = mappedContainerRef.current?.querySelector(
        `[data-paragraph-index="${jumpTarget.paragraphIndex}"]`,
      )
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)

    const clearTimer = window.setTimeout(() => setHighlightedParagraph(null), 2600)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(clearTimer)
    }
  }, [jumpTarget, chapter.id])

  const words = useMemo(() => countWords(draftContent), [draftContent])
  const readingMin = useMemo(() => estimateReadingMinutes(words), [words])
  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  )
  const charById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  )
  const paragraphs = useMemo(
    () => draftContent.split(/\n{2,}/).filter((p) => p.trim().length > 0),
    [draftContent],
  )

  const detectedCharactersInChapter = useMemo(() => {
    const mentions = findCharacterMentions(draftContent, characters, {
      chapterId: chapter.id,
      ignoredMentions,
    })
    const counts = new Map<string, number>()
    for (const m of mentions) {
      counts.set(m.characterId, (counts.get(m.characterId) || 0) + 1)
    }
    return characters
      .filter((c) => counts.has(c.id))
      .map((c) => ({ character: c, count: counts.get(c.id) || 0 }))
  }, [draftContent, characters, chapter.id, ignoredMentions])

  function handleCaptureSelection() {
    const el = textareaRef.current
    if (!el) return
    const slice = el.value.slice(el.selectionStart, el.selectionEnd).trim()
    if (!slice) {
      setSelectionHint(true)
      window.setTimeout(() => setSelectionHint(false), 3000)
      return
    }
    setSelectionHint(false)
    setSelectedQuote(slice)
    setMarkCategoryId(categories[0]?.id || '')
    setMarkNote('')
    setMarkDialogOpen(true)
  }

  function handleSaveMark(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedQuote.trim() || !markCategoryId) return
    onAddPassageMark({
      categoryId: markCategoryId,
      quote: selectedQuote.trim(),
      note: markNote.trim(),
    })
    setMarkDialogOpen(false)
    setSelectedQuote('')
    setMarkNote('')
  }

  function renderParagraphWithMentions(paragraph: string) {
    const mentions = findCharacterMentions(paragraph, characters, {
      chapterId: chapter.id,
      ignoredMentions,
    })

    const matchedMark = chapterMarks.find(
      (m) => m.quote.trim().length > 8 && paragraph.includes(m.quote.trim()),
    )
    const markCategory = matchedMark ? categoriesById.get(matchedMark.categoryId) : undefined

    const wrapMarked = (node: React.ReactNode) =>
      markCategory ? (
        <span
          className="block rounded-md px-3 py-1.5"
          style={{
            backgroundColor: `${markCategory.color}12`,
            borderLeft: `3px solid ${markCategory.color}`,
          }}
        >
          {node}
        </span>
      ) : (
        node
      )

    if (mentions.length === 0) {
      return wrapMarked(paragraph)
    }

    const parts: React.ReactNode[] = []
    let cursor = 0
    mentions.forEach((m, idx) => {
      if (m.start > cursor) {
        parts.push(paragraph.slice(cursor, m.start))
      }
      const char = charById.get(m.characterId)
      const { snippet } = buildMentionSnippet(paragraph, m.start, m.end)
      parts.push(
        <button
          key={`${m.characterId}-${m.start}-${idx}`}
          type="button"
          onClick={() => {
            if (!char) return
            setSelectedMention({ character: char, snippet })
            onSelectCharacter(char.id)
          }}
          title={char ? `${char.name} — clique para inspecionar ou descartar` : undefined}
          className="mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-medium underline decoration-dotted underline-offset-2 transition-opacity hover:opacity-80 cursor-pointer"
          style={{
            backgroundColor: `${char?.color || '#2563eb'}1A`,
            color: char?.color || '#2563eb',
          }}
        >
          {paragraph.slice(m.start, m.end)}
        </button>,
      )
      cursor = m.end
    })
    if (cursor < paragraph.length) {
      parts.push(paragraph.slice(cursor))
    }

    return wrapMarked(parts)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Two-row Editor Toolbar: Line 1 = Title + Status, Line 2 = Mode + Actions */}
      <div className="no-print border-border/50 shrink-0 space-y-2 border-b px-5 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <Input
            value={chapter.title}
            onChange={(e) => onUpdateChapterMeta({ title: e.target.value })}
            className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-1.5 text-sm font-semibold shadow-none hover:border-input focus-visible:border-input"
          />
          <Select
            value={chapter.status}
            onValueChange={(val) => onUpdateChapterMeta({ status: val as ChapterStatus })}
          >
            <SelectTrigger className="h-8 w-auto min-w-30 shrink-0 whitespace-nowrap border-transparent bg-transparent text-xs shadow-none hover:border-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(CHAPTER_STATUS_META) as ChapterStatus[]).map((statusKey) => (
                <SelectItem key={statusKey} value={statusKey}>
                  {CHAPTER_STATUS_META[statusKey].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            value={mode}
            onValueChange={(v) => {
              flushDraftNow()
              onChangeMode(v as EditorMode)
            }}
          >
            <TabsList className="h-8 shrink-0 p-0.5">
              <TabsTrigger value="write" className="h-7 px-3 text-xs">
                <PenLine className="size-3.5" />
                Escrever
              </TabsTrigger>
              <TabsTrigger value="mapped" className="h-7 px-3 text-xs">
                <Eye className="size-3.5" />
                Mapeado
              </TabsTrigger>
              <TabsTrigger value="editorial" className="h-7 px-3 text-xs">
                <BookOpenCheck className="size-3.5" />
                Prévia
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex shrink-0 items-center gap-2">
            {mode === 'write' && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 shrink-0 text-xs"
                onClick={handleCaptureSelection}
                title="Selecione um trecho no texto e clique para marcar"
              >
                <BookmarkPlus className="size-3.5" />
                Marcar Trecho
              </Button>
            )}

            {mode === 'editorial' && (
              <>
                <div className="bg-muted flex h-8 items-center rounded-md p-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeLayoutMode('paginated')}
                    className={cn(
                      'h-7 rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer',
                      layoutMode === 'paginated'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    Páginas
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLayoutMode('continuous')}
                    className={cn(
                      'h-7 rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer',
                      layoutMode === 'continuous'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    Contínuo
                  </button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 text-xs"
                  onClick={() => window.print()}
                >
                  <Printer className="size-3.5" />
                  Exportar PDF
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Canvas with single outer shadcn ScrollArea */}
      <ScrollArea className="min-h-0 flex-1">
        {mode === 'write' && (
          <div className="mx-auto max-w-3xl px-6 py-8">
            <div className="editorial-sheet bg-paper rounded-xl border px-8 py-9 md:px-12 md:py-10">
              <div className="mb-6 space-y-1">
                <p className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
                  {bookTitle}
                </p>
                <h2 className="font-serif text-2xl font-semibold tracking-tight">{chapter.title}</h2>
              </div>
              <Separator className="mb-6" />
              <textarea
                ref={textareaRef}
                value={draftContent}
                onChange={(e) => handleDraftChange(e.target.value)}
                onBlur={flushDraftNow}
                placeholder="Escreva este capítulo aqui... Selecione qualquer trecho e clique em 'Marcar Trecho' para etiquetar."
                className="text-paper-foreground placeholder:text-muted-foreground/60 w-full resize-none overflow-hidden bg-transparent font-serif text-[18px] leading-[1.8] outline-none"
              />
            </div>
          </div>
        )}

        {mode === 'mapped' && (
          <div ref={mappedContainerRef} className="mx-auto max-w-3xl space-y-4 px-6 py-8">
            <div className="bg-card/80 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground mr-1">Neste capítulo:</span>
                {detectedCharactersInChapter.length === 0 ? (
                  <span className="text-muted-foreground italic">nenhum personagem citado</span>
                ) : (
                  detectedCharactersInChapter.map(({ character, count }) => (
                    <button
                      key={character.id}
                      type="button"
                      onClick={() => onSelectCharacter(character.id)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer"
                      style={{
                        backgroundColor: `${character.color}16`,
                        color: character.color,
                      }}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: character.color }}
                      />
                      {character.name} ({count})
                    </button>
                  ))
                )}
              </div>
              <Badge variant="outline">{chapterMarks.length} marcações</Badge>
            </div>

            {selectedMention && (
              <div className="bg-card flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <User className="size-3.5" style={{ color: selectedMention.character.color }} />
                  <span>
                    Citação de <strong>{selectedMention.character.name}</strong>
                  </span>
                  <span className="text-muted-foreground hidden sm:inline">
                    “{selectedMention.snippet}”
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      onDismissMention({
                        characterId: selectedMention.character.id,
                        snippet: selectedMention.snippet,
                      })
                      setSelectedMention(null)
                    }}
                  >
                    <EyeOff className="size-3.5" />
                    Não é {selectedMention.character.name}
                  </Button>
                </div>
              </div>
            )}

            <div className="editorial-sheet bg-paper space-y-4 rounded-xl border px-8 py-9 font-serif text-[18px] leading-[1.8] md:px-12">
              {paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  data-paragraph-index={idx}
                  className={cn(
                    'rounded-md whitespace-pre-wrap transition-all duration-500',
                    highlightedParagraph === idx && 'bg-primary/10 ring-primary/30 px-2 py-1 ring-2',
                  )}
                >
                  {renderParagraphWithMentions(paragraph)}
                </p>
              ))}
            </div>
          </div>
        )}

        {mode === 'editorial' && (
          <div className="min-h-full px-4 py-10">
            <BookPageRenderer
              templateId={pageTemplate}
              bookId={bookId}
              bookTitle={bookTitle}
              bookSubtitle={bookSubtitle}
              bookAuthor={bookAuthor}
              parts={parts}
              allChapters={allChapters}
              chapter={chapter}
              paragraphs={paragraphs}
              layoutMode={layoutMode}
              onSelectChapter={onSelectChapter}
            />
          </div>
        )}
      </ScrollArea>

      {/* Slim Footer */}
      <div className="no-print border-border/50 text-muted-foreground flex items-center justify-between border-t px-5 py-1.5 text-xs">
        <span>
          {formatNumber(words)} palavras · ~{readingMin} min de leitura
        </span>
        {selectionHint ? (
          <span className="text-primary font-medium">
            Selecione um trecho no texto antes de clicar em “Marcar Trecho”.
          </span>
        ) : (
          <span>{detectedCharactersInChapter.length} personagens citados neste capítulo</span>
        )}
      </div>

      {/* Mark Passage Dialog */}
      <AppDialog
        open={markDialogOpen}
        onOpenChange={setMarkDialogOpen}
        title="Marcar Trecho Específico"
        description="Classifique este trecho para acompanhar temas, habilidades ou revisões."
        footer={
          <>
            <Button variant="outline" onClick={() => setMarkDialogOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="mark-passage-form" disabled={!markCategoryId}>
              Salvar Marcação
            </Button>
          </>
        }
      >
        <form id="mark-passage-form" onSubmit={handleSaveMark} className="space-y-4">
          <div className="bg-muted/60 rounded-md border p-3 font-serif text-sm italic">
            “{selectedQuote}”
          </div>
          <div className="space-y-1.5">
            <Label>Categoria</Label>
            <Select value={markCategoryId} onValueChange={setMarkCategoryId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mark-note">Nota editorial (opcional)</Label>
            <Textarea
              id="mark-note"
              placeholder="Ex: Aqui aparece a habilidade #4 de escuta ativa..."
              value={markNote}
              onChange={(e) => setMarkNote(e.target.value)}
            />
          </div>
        </form>
      </AppDialog>
    </div>
  )
}
