import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  LayoutDashboard,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import {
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
import {
  getChapterSectionGroup,
  getPresetsByGroup,
  getSectionPreset,
  type SectionGroup,
  type SectionPresetId,
} from '@/lib/editorial-sections'
import { CHAPTER_STATUS_META, countWords, formatNumber } from '@/lib/text-metrics'
import { useI18n } from '@/i18n'
import { cn, createId } from '@/lib/utils'
import type { BookChapter, BookMeta, ChapterKind } from '@/types/book'

interface BookStructureSidebarProps {
  meta: BookMeta
  chaptersContent: Record<string, string>
  illustrationsCount: number
  activeView: 'overview' | 'illustrations' | 'chapter'
  activeChapterId: string | null
  onSelectOverview: () => void
  onSelectIllustrations: () => void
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
  illustrationsCount,
  activeView,
  activeChapterId,
  onSelectOverview,
  onSelectIllustrations,
  onSelectChapter,
  onUpdateMeta,
  onCreateChapterContent,
  onDeleteChapter,
}: BookStructureSidebarProps) {
  const { t } = useI18n()
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false)
  const [newChapterGroup, setNewChapterGroup] = useState<SectionGroup>('text')
  const [newChapterPresetId, setNewChapterPresetId] = useState<SectionPresetId>('capitulo')
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [newChapterPartId, setNewChapterPartId] = useState(meta.parts[0]?.id || '')
  const [newChapterHideChrome, setNewChapterHideChrome] = useState(false)

  // Edit chapter dialog
  const [editingChapter, setEditingChapter] = useState<BookChapter | null>(null)
  const [editChTitle, setEditChTitle] = useState('')
  const [editChPartId, setEditChPartId] = useState('')
  const [editChKind, setEditChKind] = useState<ChapterKind>('chapter')
  const [editChHideChrome, setEditChHideChrome] = useState(false)

  const [collapsedPartIds, setCollapsedPartIds] = useState<string[]>(() =>
    readCollapsedParts(meta.id),
  )

  useEffect(() => {
    setCollapsedPartIds(readCollapsedParts(meta.id))
  }, [meta.id])

  function togglePart(partId: string) {
    setCollapsedPartIds((prev) => {
      const next = prev.includes(partId)
        ? prev.filter((id) => id !== partId)
        : [...prev, partId]
      try {
        window.localStorage.setItem(`atelie:collapsed-parts:${meta.id}`, JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      return next
    })
  }

  const orderedParts = [...meta.parts].sort((a, b) => a.order - b.order)
  const totalWords = meta.chapters.reduce(
    (sum, ch) => sum + countWords(chaptersContent[ch.id] || ''),
    0,
  )

  function handleSelectNewGroup(group: SectionGroup) {
    setNewChapterGroup(group)
    const firstPreset = getPresetsByGroup(group)[0]
    if (firstPreset) {
      setNewChapterPresetId(firstPreset.id)
      setNewChapterTitle(firstPreset.id === 'capitulo' ? '' : firstPreset.defaultTitle)
      setNewChapterHideChrome(firstPreset.hideChrome)
    }
  }

  function handleSelectNewPreset(presetId: SectionPresetId) {
    setNewChapterPresetId(presetId)
    const preset = getSectionPreset(presetId)
    if (preset) {
      setNewChapterTitle(preset.id === 'capitulo' ? '' : preset.defaultTitle)
      setNewChapterHideChrome(preset.hideChrome)
    }
  }

  async function handleAddChapter(event: React.FormEvent) {
    event.preventDefault()
    if (!newChapterTitle.trim()) return
    const preset = getSectionPreset(newChapterPresetId)
    const kind: ChapterKind = preset?.kind || 'chapter'
    const partId = newChapterPartId || meta.parts[0]?.id || 'parte-1'
    const idPrefix = kind === 'frontmatter' || kind === 'cover' || kind === 'toc' ? 'pre' : kind === 'backmatter' ? 'pos' : 'cap'
    const id = createId(idPrefix)
    const order = meta.chapters.length + 1
    const cleanTitle = newChapterTitle.trim()
    const nextMeta: BookMeta = {
      ...meta,
      chapters: [
        ...meta.chapters,
        {
          id,
          partId,
          kind,
          hideChrome: newChapterHideChrome || undefined,
          title: cleanTitle,
          status: 'rascunho',
          order,
          file: `chapters/${id}.md`,
        },
      ],
    }
    const initialContent = preset ? preset.template(cleanTitle) : `# ${cleanTitle}\n\n`
    onCreateChapterContent(id, initialContent)
    await onUpdateMeta(nextMeta)
    setNewChapterTitle('')
    setNewChapterGroup('text')
    setNewChapterPresetId('capitulo')
    setNewChapterHideChrome(false)
    setChapterDialogOpen(false)
    onSelectChapter(id)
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
    const nextChapters = meta.chapters.map((ch) =>
      ch.id === editingChapter.id
        ? {
            ...ch,
            title: editChTitle.trim(),
            partId: editChPartId,
            kind: editChKind,
            hideChrome: editChHideChrome || undefined,
          }
        : ch,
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

  async function moveChapterInGroup(group: SectionGroup, chapterId: string, direction: -1 | 1) {
    const groupChapters = meta.chapters
      .filter((ch) => getChapterSectionGroup(ch.kind) === group)
      .sort((a, b) => a.order - b.order)
    const idx = groupChapters.findIndex((ch) => ch.id === chapterId)
    const targetIdx = idx + direction
    if (idx === -1 || targetIdx < 0 || targetIdx >= groupChapters.length) return

    const swapped = [...groupChapters]
    const [moved] = swapped.splice(idx, 1)
    swapped.splice(targetIdx, 0, moved)

    const orderById = new Map<string, number>()
    const existingOrders = groupChapters.map((c) => c.order).sort((a, b) => a - b)
    swapped.forEach((ch, i) => orderById.set(ch.id, existingOrders[i] ?? i + 1))

    const nextChapters = meta.chapters.map((ch) =>
      orderById.has(ch.id) ? { ...ch, order: orderById.get(ch.id)! } : ch,
    )
    await onUpdateMeta({ ...meta, chapters: nextChapters })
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
            {t('sidebar.illustrations')}
          </span>
          <span className="text-xs tabular-nums opacity-80">
            {illustrationsCount}
          </span>
        </button>
      </div>

      <div className="flex items-center justify-between px-3.5 pt-3 pb-1">
        <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          {t('sidebar.structure')}
        </span>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="size-6"
            title={t('sidebar.newChapter')}
            onClick={() => {
              setNewChapterPartId(meta.parts[0]?.id || '')
              setChapterDialogOpen(true)
            }}
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2 py-2">
        <div className="space-y-4">
          {(
            [
              { id: 'pre', label: t('sidebar.groupPre') },
              { id: 'text', label: t('sidebar.groupText') },
              { id: 'post', label: t('sidebar.groupPost') },
            ] as const
          ).map((group) => {
            const chapters = meta.chapters
              .filter((ch) => getChapterSectionGroup(ch.kind) === group.id)
              .sort((a, b) => a.order - b.order)
            const isCollapsed = collapsedPartIds.includes(group.id)

            return (
              <div key={group.id} className="space-y-0.5">
                <div className="group flex items-center justify-between gap-1 px-1.5 py-1">
                  <button
                    type="button"
                    onClick={() => togglePart(group.id)}
                    aria-expanded={!isCollapsed}
                    className="text-muted-foreground/90 hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-medium transition-colors cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                    ) : (
                      <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                    )}
                    <span className="truncate">{group.label}</span>
                    {isCollapsed && (
                      <span className="ml-auto shrink-0 text-[11px] tabular-nums opacity-60">
                        {chapters.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectNewGroup(group.id)
                      setChapterDialogOpen(true)
                    }}
                    className="text-muted-foreground hover:text-foreground p-0.5 opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                    title={t('sidebar.newChapter')}
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>

                {!isCollapsed &&
                  (chapters.length === 0 ? (
                    <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                      {t('sidebar.noChapters')}
                    </p>
                  ) : (
                    chapters.map((chapter, chIdx) => {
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

                          <div className="flex shrink-0 items-center gap-0.5">
                            <div className="hidden items-center gap-0.5 group-hover:flex">
                              {chIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => void moveChapterInGroup(group.id, chapter.id, -1)}
                                  className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
                                >
                                  <ArrowUp className="size-3" />
                                </button>
                              )}
                              {chIdx < chapters.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => void moveChapterInGroup(group.id, chapter.id, 1)}
                                  className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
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
                    })
                  ))}
              </div>
            )
          })}
        </div>
      </ScrollArea>

      {/* Novo Capítulo */}
      <AppDialog
        open={chapterDialogOpen}
        onOpenChange={setChapterDialogOpen}
        title={t('sidebar.newChapter')}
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
            <div className="bg-muted grid grid-cols-3 gap-1 rounded-md p-0.5">
              {(
                [
                  { id: 'pre', label: t('sidebar.groupPre') },
                  { id: 'text', label: t('sidebar.groupText') },
                  { id: 'post', label: t('sidebar.groupPost') },
                ] as const
              ).map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => handleSelectNewGroup(grp.id)}
                  className={cn(
                    'h-7 rounded-sm text-xs font-medium transition-colors cursor-pointer',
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
                    {preset.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-ch-title">{t('sidebar.titleLabel')}</Label>
            <Input
              id="new-ch-title"
              placeholder="Ex: Capítulo 12 — O Retorno"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              required
            />
          </div>

          {orderedParts.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t('sidebar.partLabel')}</Label>
              <Select value={newChapterPartId} onValueChange={setNewChapterPartId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {orderedParts.map((p) => (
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

      {/* Editar Capítulo / Seção */}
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
              onClick={() => void handleDeleteEditingChapter()}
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
            <Label htmlFor="edit-ch-title">Título</Label>
            <Input
              id="edit-ch-title"
              value={editChTitle}
              onChange={(e) => setEditChTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Parte</Label>
              <Select value={editChPartId} onValueChange={setEditChPartId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {orderedParts.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
    </div>
  )
}
