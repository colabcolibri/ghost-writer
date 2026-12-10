import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  GitBranch,
  Image as ImageIcon,
  LayoutDashboard,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import {
  getChapterSectionGroup,
  getPresetsByGroup,
  getSectionPreset,
  normalizeBookChapterOrders,
  type SectionGroup,
  type SectionPresetId,
} from '@/lib/editorial-sections'
import { CHAPTER_STATUS_META, countWords, formatNumber } from '@/lib/text-metrics'
import { cn, createId } from '@/lib/utils'
import type { BookChapter, BookMeta, BookPart, ChapterKind } from '@/types/book'

interface BookStructureSidebarProps {
  meta: BookMeta
  chaptersContent: Record<string, string>
  charactersCount: number
  illustrationsCount: number
  activeView: 'overview' | 'characters' | 'illustrations' | 'threads' | 'chapter'
  activeChapterId: string | null
  onSelectOverview: () => void
  onSelectCharacters: () => void
  onSelectIllustrations: () => void
  onSelectThreads: () => void
  onSelectChapter: (chapterId: string) => void
  onUpdateMeta: (nextMeta: BookMeta) => Promise<void>
  onCreateChapterContent: (chapterId: string, initialContent: string) => void
  onDeleteChapter: (chapterId: string) => Promise<void>
}

function readCollapsedParts(bookId: string): string[] {
  try {
    const raw = window.localStorage.getItem(`atelie:collapsed-parts:${bookId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function BookStructureSidebar({
  meta,
  chaptersContent,
  charactersCount,
  illustrationsCount,
  activeView,
  activeChapterId,
  onSelectOverview,
  onSelectCharacters,
  onSelectIllustrations,
  onSelectThreads,
  onSelectChapter,
  onUpdateMeta,
  onCreateChapterContent,
  onDeleteChapter,
}: BookStructureSidebarProps) {
  const { t } = useI18n()
  const kindLabels = getBookKindLabels(resolveBookKind(meta), t)
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false)
  const [partDialogOpen, setPartDialogOpen] = useState(false)

  const [newChapterGroup, setNewChapterGroup] = useState<SectionGroup>('text')
  const [newChapterPresetId, setNewChapterPresetId] = useState<SectionPresetId>('capitulo')
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [newChapterPartId, setNewChapterPartId] = useState('')
  const [newChapterHideChrome, setNewChapterHideChrome] = useState(false)
  const [newPartTitle, setNewPartTitle] = useState('')

  const [editingChapter, setEditingChapter] = useState<BookChapter | null>(null)
  const [editChTitle, setEditChTitle] = useState('')
  const [editChPartId, setEditChPartId] = useState('')
  const [editChKind, setEditChKind] = useState<ChapterKind>('chapter')
  const [editChHideChrome, setEditChHideChrome] = useState(false)

  const [editingPart, setEditingPart] = useState<BookPart | null>(null)
  const [editPartTitle, setEditPartTitle] = useState('')
  const [confirmDeleteChapterOpen, setConfirmDeleteChapterOpen] = useState(false)
  const [confirmDeletePartOpen, setConfirmDeletePartOpen] = useState(false)

  const [collapsedIds, setCollapsedIds] = useState<string[]>(() => readCollapsedParts(meta.id))

  useEffect(() => {
    setCollapsedIds(readCollapsedParts(meta.id))
  }, [meta.id])

  function toggleCollapsed(id: string) {
    setCollapsedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      try {
        window.localStorage.setItem(`atelie:collapsed-parts:${meta.id}`, JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      return next
    })
  }

  const orderedParts = [...meta.parts].sort((a, b) => a.order - b.order)
  // Parts dedicated to the Body (exclude reserved pre/post container IDs)
  const bodyParts = orderedParts.filter(
    (p) => p.id !== 'pre-textuais' && p.id !== 'pos-textuais',
  )

  const preChapters = meta.chapters
    .filter((ch) => getChapterSectionGroup(ch.kind) === 'pre')
    .sort((a, b) => a.order - b.order)
  const textChapters = meta.chapters
    .filter((ch) => getChapterSectionGroup(ch.kind) === 'text')
    .sort((a, b) => a.order - b.order)
  const postChapters = meta.chapters
    .filter((ch) => getChapterSectionGroup(ch.kind) === 'post')
    .sort((a, b) => a.order - b.order)
  const promoChapters = meta.chapters
    .filter((ch) => getChapterSectionGroup(ch.kind) === 'promo')
    .sort((a, b) => a.order - b.order)

  const bodyPartIds = new Set(bodyParts.map((p) => p.id))
  const orphanTextChapters = textChapters.filter((ch) => !bodyPartIds.has(ch.partId))

  const totalWords = meta.chapters.reduce(
    (sum, ch) => sum + countWords(chaptersContent[ch.id] || ''),
    0,
  )

  function openNewChapterDialog(group: SectionGroup, preferredPartId?: string) {
    setNewChapterGroup(group)
    const firstPreset = getPresetsByGroup(group)[0]
    if (firstPreset) {
      setNewChapterPresetId(firstPreset.id)
      setNewChapterTitle(
        firstPreset.id === 'capitulo' ? '' : t(`presets.${firstPreset.id}`),
      )
      setNewChapterHideChrome(firstPreset.hideChrome)
    }
    setNewChapterPartId(preferredPartId || bodyParts[0]?.id || 'textual')
    setChapterDialogOpen(true)
  }

  function handleSelectNewGroup(group: SectionGroup) {
    setNewChapterGroup(group)
    const firstPreset = getPresetsByGroup(group)[0]
    if (firstPreset) {
      setNewChapterPresetId(firstPreset.id)
      setNewChapterTitle(
        firstPreset.id === 'capitulo' ? '' : t(`presets.${firstPreset.id}`),
      )
      setNewChapterHideChrome(firstPreset.hideChrome)
    }
    if (group === 'text' && !newChapterPartId) {
      setNewChapterPartId(bodyParts[0]?.id || 'textual')
    }
  }

  function handleSelectNewPreset(presetId: SectionPresetId) {
    setNewChapterPresetId(presetId)
    const preset = getSectionPreset(presetId)
    if (preset) {
      setNewChapterTitle(preset.id === 'capitulo' ? '' : t(`presets.${preset.id}`))
      setNewChapterHideChrome(preset.hideChrome)
    }
  }

  async function handleAddChapter(event: React.FormEvent) {
    event.preventDefault()
    if (!newChapterTitle.trim()) return
    const preset = getSectionPreset(newChapterPresetId)
    const kind: ChapterKind = preset?.kind || 'chapter'
    const partId =
      newChapterGroup === 'pre'
        ? 'pre-textuais'
        : newChapterGroup === 'post' || newChapterGroup === 'promo'
          ? 'pos-textuais'
          : newChapterPartId || bodyParts[0]?.id || 'textual'
    const idPrefix =
      newChapterGroup === 'pre'
        ? 'pre'
        : newChapterGroup === 'post'
          ? 'pos'
          : newChapterGroup === 'promo'
            ? 'promo'
            : 'cap'
    const id = createId(idPrefix)
    const cleanTitle = newChapterTitle.trim()

    const nextMeta: BookMeta = {
      ...meta,
      chapters: normalizeBookChapterOrders(meta.parts, [
        ...meta.chapters,
        {
          id,
          partId,
          kind,
          hideChrome: newChapterHideChrome || undefined,
          ...(kind === 'promo' ? { promoEnabled: true } : {}),
          title: cleanTitle,
          status: 'rascunho',
          order: Number.MAX_SAFE_INTEGER,
          file: `chapters/${id}.md`,
        },
      ]),
    }

    onCreateChapterContent(id, preset ? preset.template(cleanTitle) : `# ${cleanTitle}\n\n`)
    await onUpdateMeta(nextMeta)
    setNewChapterTitle('')
    setChapterDialogOpen(false)
    onSelectChapter(id)
  }

  async function handleAddPart(event: React.FormEvent) {
    event.preventDefault()
    if (!newPartTitle.trim()) return
    const id = createId('parte')
    const nextOrder = meta.parts.reduce((max, p) => Math.max(max, p.order), 0) + 1
    await onUpdateMeta({
      ...meta,
      parts: [...meta.parts, { id, title: newPartTitle.trim(), order: nextOrder }],
    })
    setNewPartTitle('')
    setPartDialogOpen(false)
  }

  function openEditChapter(chapter: BookChapter) {
    setEditingChapter(chapter)
    setEditChTitle(chapter.title)
    setEditChPartId(chapter.partId)
    setEditChKind(chapter.kind || 'chapter')
    setEditChHideChrome(Boolean(chapter.hideChrome))
  }

  async function handleSaveChapterEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editingChapter || !editChTitle.trim()) return
    const group = getChapterSectionGroup(editChKind)
    const resolvedPartId =
      group === 'pre'
        ? 'pre-textuais'
        : group === 'post' || group === 'promo'
          ? 'pos-textuais'
          : editChPartId || bodyParts[0]?.id || 'textual'

    const nextChapters = normalizeBookChapterOrders(
      meta.parts,
      meta.chapters.map((ch) =>
        ch.id === editingChapter.id
          ? {
              ...ch,
              title: editChTitle.trim(),
              partId: resolvedPartId,
              kind: editChKind,
              hideChrome: editChHideChrome || undefined,
            }
          : ch,
      ),
    )
    await onUpdateMeta({ ...meta, chapters: nextChapters })
    setEditingChapter(null)
  }

  async function handleDeleteEditingChapter() {
    if (!editingChapter) return
    const id = editingChapter.id
    setEditingChapter(null)
    await onDeleteChapter(id)
  }

  async function swapChapterOrder(list: BookChapter[], chapterId: string, direction: -1 | 1) {
    const idx = list.findIndex((ch) => ch.id === chapterId)
    const targetIdx = idx + direction
    if (idx === -1 || targetIdx < 0 || targetIdx >= list.length) return

    const swapped = [...list]
    const [moved] = swapped.splice(idx, 1)
    swapped.splice(targetIdx, 0, moved)

    const orderById = new Map<string, number>()
    const existingOrders = list.map((c) => c.order).sort((a, b) => a - b)
    swapped.forEach((ch, i) => orderById.set(ch.id, existingOrders[i] ?? i + 1))

    const nextChapters = normalizeBookChapterOrders(
      meta.parts,
      meta.chapters.map((ch) =>
        orderById.has(ch.id) ? { ...ch, order: orderById.get(ch.id)! } : ch,
      ),
    )
    await onUpdateMeta({ ...meta, chapters: nextChapters })
  }

  async function movePart(partId: string, direction: -1 | 1) {
    const idx = bodyParts.findIndex((p) => p.id === partId)
    const targetIdx = idx + direction
    if (idx === -1 || targetIdx < 0 || targetIdx >= bodyParts.length) return

    const swapped = [...bodyParts]
    const [moved] = swapped.splice(idx, 1)
    swapped.splice(targetIdx, 0, moved)

    const orderById = new Map<string, number>()
    const existingOrders = bodyParts.map((p) => p.order).sort((a, b) => a - b)
    swapped.forEach((p, i) => orderById.set(p.id, existingOrders[i] ?? i + 1))

    const nextParts = meta.parts.map((p) =>
      orderById.has(p.id) ? { ...p, order: orderById.get(p.id)! } : p,
    )
    await onUpdateMeta({
      ...meta,
      parts: nextParts,
      chapters: normalizeBookChapterOrders(nextParts, meta.chapters),
    })
  }

  async function handleSavePartEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editingPart || !editPartTitle.trim()) return
    const nextParts = meta.parts.map((p) =>
      p.id === editingPart.id ? { ...p, title: editPartTitle.trim() } : p,
    )
    await onUpdateMeta({ ...meta, parts: nextParts })
    setEditingPart(null)
  }

  async function handleDeleteEditingPart() {
    if (!editingPart) return
    if (meta.chapters.some((ch) => ch.partId === editingPart.id)) return
    const nextParts = meta.parts
      .filter((p) => p.id !== editingPart.id)
      .map((p, i) => ({ ...p, order: i + 1 }))
    await onUpdateMeta({ ...meta, parts: nextParts })
    setEditingPart(null)
  }

  function renderChapterRow(chapter: BookChapter, list: BookChapter[], chIdx: number) {
    const words = countWords(chaptersContent[chapter.id] || '')
    const status = CHAPTER_STATUS_META[chapter.status]
    const isActive = activeView === 'chapter' && activeChapterId === chapter.id

    return (
      <div
        key={chapter.id}
        className={cn(
          'group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs transition-colors',
          isActive
            ? 'bg-accent text-accent-foreground border-primary border-l-2 font-medium'
            : 'text-foreground/80 hover:bg-accent/50 hover:text-foreground',
        )}
      >
        <button
          type="button"
          onClick={() => onSelectChapter(chapter.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
        >
          <span
            className={cn('size-1.5 shrink-0 rounded-full', status.dotClass)}
            title={t(`status.${chapter.status}`)}
          />
          <span className="truncate">{chapter.title}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {chapter.kind === 'promo' && (
            <button
              type="button"
              onClick={() => {
                const nextEnabled = chapter.promoEnabled === false
                void onUpdateMeta({
                  ...meta,
                  chapters: meta.chapters.map((c) =>
                    c.id === chapter.id ? { ...c, promoEnabled: nextEnabled } : c,
                  ),
                })
              }}
              className={cn(
                'cursor-pointer rounded px-1.5 py-0.5 text-xs font-semibold transition-colors',
                chapter.promoEnabled !== false
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-muted text-muted-foreground',
              )}
              title="Habilitar/desabilitar na impressão do PDF"
            >
              {chapter.promoEnabled !== false ? 'ON' : 'OFF'}
            </button>
          )}
          <div className="hidden items-center gap-0.5 group-hover:flex">
            {chIdx > 0 && (
              <button
                type="button"
                onClick={() => void swapChapterOrder(list, chapter.id, -1)}
                className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                title={t('sidebar.moveUp')}
              >
                <ArrowUp className="size-3" />
              </button>
            )}
            {chIdx < list.length - 1 && (
              <button
                type="button"
                onClick={() => void swapChapterOrder(list, chapter.id, 1)}
                className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                title={t('sidebar.moveDown')}
              >
                <ArrowDown className="size-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => openEditChapter(chapter)}
              className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
              title={t('common.edit')}
            >
              <Pencil className="size-3" />
            </button>
          </div>
          <span className="text-muted-foreground text-xs tabular-nums group-hover:hidden">
            {formatNumber(words)}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-border/50 flex shrink-0 flex-col gap-1 border-b px-2.5 py-2">
        <button
          type="button"
          onClick={onSelectOverview}
          className={cn(
            'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer',
            activeView === 'overview'
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )}
        >
          <span className="flex items-center gap-2">
            <LayoutDashboard className="size-3.5" />
            {t('sidebar.overview')}
          </span>
          <span className="text-xs tabular-nums opacity-80">
            {formatNumber(totalWords)} {t('common.words')}
          </span>
        </button>
        <button
          type="button"
          onClick={onSelectCharacters}
          className={cn(
            'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer',
            activeView === 'characters'
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )}
        >
          <span className="flex items-center gap-2">
            <Users className="size-3.5" />
            {kindLabels.castNav}
          </span>
          <span className="text-xs tabular-nums opacity-80">{charactersCount}</span>
        </button>
        <button
          type="button"
          onClick={onSelectIllustrations}
          className={cn(
            'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer',
            activeView === 'illustrations'
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )}
        >
          <span className="flex items-center gap-2">
            <ImageIcon className="size-3.5" />
            {kindLabels.illustrationsNav}
          </span>
          <span className="text-xs tabular-nums opacity-80">{illustrationsCount}</span>
        </button>
        <button
          type="button"
          onClick={onSelectThreads}
          className={cn(
            'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer',
            activeView === 'threads'
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )}
        >
          <span className="flex items-center gap-2">
            <GitBranch className="size-3.5" />
            {kindLabels.threadsNav}
          </span>
        </button>
      </div>

      <div className="flex items-center justify-between px-3.5 pt-3 pb-1">
        <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          {t('sidebar.structure')}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-6"
          title={t('sidebar.newChapter')}
          onClick={() => openNewChapterDialog('text')}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2 py-2">
        <div className="space-y-4">
          {/* 1. PRÉ-TEXTUAL (Fixo, sem partes) */}
          <div className="space-y-0.5">
            <div className="group flex items-center justify-between gap-1 px-1.5 py-1">
              <button
                type="button"
                onClick={() => toggleCollapsed('group-pre')}
                className="text-muted-foreground/90 hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-semibold tracking-wide uppercase transition-colors cursor-pointer"
              >
                {collapsedIds.includes('group-pre') ? (
                  <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                )}
                <span className="truncate">{t('sidebar.groupPre')}</span>
              </button>
              <button
                type="button"
                onClick={() => openNewChapterDialog('pre')}
                className="text-muted-foreground hover:text-foreground p-0.5 opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                title={t('sidebar.newChapter')}
              >
                <Plus className="size-3.5" />
              </button>
            </div>
            {!collapsedIds.includes('group-pre') &&
              (preChapters.length === 0 ? (
                <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                  {t('sidebar.noChapters')}
                </p>
              ) : (
                preChapters.map((ch, idx) => renderChapterRow(ch, preChapters, idx))
              ))}
          </div>

          {/* 2. TEXTUAL / CORPO (Fixo, com Partes I, II, III gerenciáveis) */}
          <div className="space-y-2">
            <div className="group flex items-center justify-between gap-1 px-1.5 py-1">
              <button
                type="button"
                onClick={() => toggleCollapsed('group-text')}
                className="text-muted-foreground/90 hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-semibold tracking-wide uppercase transition-colors cursor-pointer"
              >
                {collapsedIds.includes('group-text') ? (
                  <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                )}
                <span className="truncate">{t('sidebar.groupText')}</span>
              </button>
              <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => openNewChapterDialog('text')}
                  className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                  title={t('sidebar.newChapter')}
                >
                  <Plus className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPartDialogOpen(true)}
                  className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                  title={t('sidebar.newPart')}
                >
                  <FolderPlus className="size-3.5" />
                </button>
              </div>
            </div>

            {!collapsedIds.includes('group-text') && (
              <div className="space-y-2.5 pl-1">
                {bodyParts.map((part, partIdx) => {
                  const chapters = textChapters.filter((ch) => ch.partId === part.id)
                  const isCollapsed = collapsedIds.includes(part.id)
                  return (
                    <div key={part.id} className="space-y-0.5">
                      <div className="group flex items-center justify-between gap-1 px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => toggleCollapsed(part.id)}
                          className="text-muted-foreground hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-medium transition-colors cursor-pointer"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="size-3 shrink-0 opacity-70" />
                          ) : (
                            <ChevronDown className="size-3 shrink-0 opacity-70" />
                          )}
                          <span className="truncate">{part.title}</span>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                          {partIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => void movePart(part.id, -1)}
                              className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                              title={t('sidebar.moveUp')}
                            >
                              <ArrowUp className="size-3" />
                            </button>
                          )}
                          {partIdx < bodyParts.length - 1 && (
                            <button
                              type="button"
                              onClick={() => void movePart(part.id, 1)}
                              className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                              title={t('sidebar.moveDown')}
                            >
                              <ArrowDown className="size-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPart(part)
                              setEditPartTitle(part.title)
                            }}
                            className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                            title={t('sidebar.editPart')}
                          >
                            <Pencil className="size-3" />
                          </button>
                        </div>
                      </div>
                      {!isCollapsed &&
                        (chapters.length === 0 ? (
                          <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                            {t('sidebar.noChapters')}
                          </p>
                        ) : (
                          chapters.map((ch, idx) => renderChapterRow(ch, chapters, idx))
                        ))}
                    </div>
                  )
                })}

                {orphanTextChapters.length > 0 &&
                  orphanTextChapters.map((ch, idx) => renderChapterRow(ch, orphanTextChapters, idx))}

                {bodyParts.length === 0 && textChapters.length === 0 && (
                  <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                    {t('sidebar.noChapters')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. PÓS-TEXTUAL (Fixo, sem partes) */}
          <div className="space-y-0.5">
            <div className="group flex items-center justify-between gap-1 px-1.5 py-1">
              <button
                type="button"
                onClick={() => toggleCollapsed('group-post')}
                className="text-muted-foreground/90 hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-semibold tracking-wide uppercase transition-colors cursor-pointer"
              >
                {collapsedIds.includes('group-post') ? (
                  <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                )}
                <span className="truncate">{t('sidebar.groupPost')}</span>
              </button>
              <button
                type="button"
                onClick={() => openNewChapterDialog('post')}
                className="text-muted-foreground hover:text-foreground p-0.5 opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                title={t('sidebar.newChapter')}
              >
                <Plus className="size-3.5" />
              </button>
            </div>
            {!collapsedIds.includes('group-post') &&
              (postChapters.length === 0 ? (
                <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                  {t('sidebar.noChapters')}
                </p>
              ) : (
                postChapters.map((ch, idx) => renderChapterRow(ch, postChapters, idx))
              ))}
          </div>

          {/* Divulgação / Convite (páginas soltas opcionais ao final do PDF) */}
          <div className="space-y-0.5">
            <div className="group flex items-center justify-between px-1.5 py-1">
              <button
                type="button"
                onClick={() => toggleCollapsed('group-promo')}
                className="text-muted-foreground hover:text-foreground flex min-w-0 flex-1 items-center gap-1 text-left text-xs font-semibold tracking-wider uppercase cursor-pointer"
              >
                {collapsedIds.includes('group-promo') ? (
                  <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                )}
                <span className="truncate">{t('sidebar.groupPromo')}</span>
              </button>
              <button
                type="button"
                onClick={() => openNewChapterDialog('promo')}
                className="text-muted-foreground hover:text-foreground p-0.5 opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                title={t('sidebar.newChapter')}
              >
                <Plus className="size-3.5" />
              </button>
            </div>
            {!collapsedIds.includes('group-promo') &&
              (promoChapters.length === 0 ? (
                <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                  {t('sidebar.noChapters')}
                </p>
              ) : (
                promoChapters.map((ch, idx) => renderChapterRow(ch, promoChapters, idx))
              ))}
          </div>
        </div>
      </ScrollArea>

      {/* Novo Item (Pré-textual / Textual / Pós-textual / Convite) */}
      <AppDialog
        open={chapterDialogOpen}
        onOpenChange={setChapterDialogOpen}
        title={t('sidebar.newChapter')}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setChapterDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-chapter-form" disabled={!newChapterTitle.trim()}>
              {t('sidebar.createItemButton')}
            </Button>
          </>
        }
      >
        <form id="add-chapter-form" onSubmit={handleAddChapter} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t('sidebar.sectionGroupLabel')}</Label>
            <div className="bg-muted flex flex-wrap gap-1 rounded-md p-1">
              {(
                [
                  { id: 'pre', label: t('sidebar.groupPre') },
                  { id: 'text', label: t('sidebar.groupText') },
                  { id: 'post', label: t('sidebar.groupPost') },
                  { id: 'promo', label: t('sidebar.groupPromo') },
                ] as const
              ).map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => handleSelectNewGroup(grp.id)}
                  className={cn(
                    'h-7 flex-1 whitespace-nowrap rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer',
                    newChapterGroup === grp.id
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {grp.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t('sidebar.sectionPresetLabel')}</Label>
            <Select
              value={newChapterPresetId}
              onValueChange={(v) => handleSelectNewPreset(v as SectionPresetId)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getPresetsByGroup(newChapterGroup).map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {t(`presets.${preset.id}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-ch-title">{t('sidebar.titleLabel')}</Label>
            <Input
              id="new-ch-title"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              required
            />
          </div>

          {newChapterGroup === 'text' && bodyParts.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t('sidebar.partLabel')}</Label>
              <Select value={newChapterPartId} onValueChange={setNewChapterPartId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bodyParts.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={newChapterHideChrome}
              onChange={(e) => setNewChapterHideChrome(e.target.checked)}
              className="rounded border"
            />
            <span>{t('sidebar.hideChromeLabel')}</span>
          </label>
        </form>
      </AppDialog>

      {/* Editar Item da Estrutura */}
      <AppDialog
        open={Boolean(editingChapter)}
        onOpenChange={(open) => !open && setEditingChapter(null)}
        title={t('sidebar.editItemTitle')}
        footer={
          <div className="flex w-full items-center justify-between">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDeleteChapterOpen(true)}
            >
              <Trash2 className="size-3.5" />
              {t('common.delete')}
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditingChapter(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" form="edit-chapter-form" disabled={!editChTitle.trim()}>
                {t('common.save')}
              </Button>
            </div>
          </div>
        }
      >
        <form id="edit-chapter-form" onSubmit={handleSaveChapterEdit} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="edit-ch-title">{t('sidebar.titleLabel')}</Label>
            <Input
              id="edit-ch-title"
              value={editChTitle}
              onChange={(e) => setEditChTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {getChapterSectionGroup(editChKind) === 'text' && bodyParts.length > 0 && (
              <div className="space-y-1.5">
                <Label>{t('sidebar.partLabel')}</Label>
                <Select value={editChPartId} onValueChange={setEditChPartId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {bodyParts.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>{t('sidebar.kindLabel')}</Label>
              <Select value={editChKind} onValueChange={(v) => setEditChKind(v as ChapterKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cover">{t('sidebar.kindCover')}</SelectItem>
                  <SelectItem value="toc">{t('sidebar.kindToc')}</SelectItem>
                  <SelectItem value="frontmatter">{t('sidebar.kindFrontmatter')}</SelectItem>
                  <SelectItem value="chapter">{t('sidebar.kindChapter')}</SelectItem>
                  <SelectItem value="backmatter">{t('sidebar.kindBackmatter')}</SelectItem>
                  <SelectItem value="promo">{t('sidebar.groupPromo')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={editChHideChrome}
              onChange={(e) => setEditChHideChrome(e.target.checked)}
              className="rounded border"
            />
            <span>{t('sidebar.hideChromeLabel')}</span>
          </label>
        </form>
      </AppDialog>

      {/* Nova Parte (apenas no Corpo / Textual) */}
      <AppDialog
        open={partDialogOpen}
        onOpenChange={setPartDialogOpen}
        title={t('sidebar.newPartDialogTitle')}
        footer={
          <>
            <Button variant="outline" onClick={() => setPartDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-part-form" disabled={!newPartTitle.trim()}>
              {t('sidebar.createPartButton')}
            </Button>
          </>
        }
      >
        <form id="add-part-form" onSubmit={handleAddPart} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-part-title">{t('sidebar.partNameLabel')}</Label>
            <Input
              id="new-part-title"
              placeholder={t('sidebar.partNamePh')}
              value={newPartTitle}
              onChange={(e) => setNewPartTitle(e.target.value)}
              required
            />
          </div>
        </form>
      </AppDialog>

      {/* Editar Parte */}
      <AppDialog
        open={Boolean(editingPart)}
        onOpenChange={(open) => !open && setEditingPart(null)}
        title={t('sidebar.editPartDialogTitle')}
        footer={
          <div className="flex w-full items-center justify-between">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={
                editingPart ? meta.chapters.some((ch) => ch.partId === editingPart.id) : true
              }
              title={t('sidebar.deletePartHint')}
              onClick={() => setConfirmDeletePartOpen(true)}
            >
              <Trash2 className="size-3.5" />
              {t('common.delete')}
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditingPart(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" form="edit-part-form" disabled={!editPartTitle.trim()}>
                {t('common.save')}
              </Button>
            </div>
          </div>
        }
      >
        <form id="edit-part-form" onSubmit={handleSavePartEdit} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="edit-part-title">{t('sidebar.partNameLabel')}</Label>
            <Input
              id="edit-part-title"
              value={editPartTitle}
              onChange={(e) => setEditPartTitle(e.target.value)}
              required
            />
          </div>
        </form>
      </AppDialog>

      <AppConfirmDialog
        open={confirmDeleteChapterOpen}
        onOpenChange={setConfirmDeleteChapterOpen}
        title={t('sidebar.deleteChapterConfirmTitle')}
        description={t('sidebar.deleteChapterConfirmDesc', {
          title: editingChapter?.title || '',
        })}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          setConfirmDeleteChapterOpen(false)
          void handleDeleteEditingChapter()
        }}
      />

      <AppConfirmDialog
        open={confirmDeletePartOpen}
        onOpenChange={setConfirmDeletePartOpen}
        title={t('sidebar.deletePartConfirmTitle')}
        description={t('sidebar.deletePartConfirmDesc', {
          title: editingPart?.title || '',
        })}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          setConfirmDeletePartOpen(false)
          void handleDeleteEditingPart()
        }}
      />
    </div>
  )
}
