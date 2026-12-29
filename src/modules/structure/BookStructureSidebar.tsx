import {hasStudio} from '@/lib/manuscript'
import { resolveEditorialRules } from '@/lib/book-layout'
import {workArea,type BookSection} from '@/lib/writer-navigation'
import {ClipboardCheck,Send} from 'lucide-react'
import { useBookProgress } from '@/lib/use-book-progress'
import { formatNumber } from '@/lib/text-metrics'
import { CommandMenu, Progress } from '@ghost/ui/base'
import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookA,
  BookCheck,
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Ellipsis,
  Feather,
  FileText,
  FolderPlus,
  GitBranch,
  Heart,
  HeartHandshake,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  ListTree,
  Megaphone,
  Pencil,
  Plus,
  Quote,
  Stamp,
  StickyNote,
  Trash2,
  User,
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
  inferChapterPresetId,
  normalizeBookChapterOrders,
  resolveDropCap,
  supportsDropCap,
  type SectionGroup,
  type SectionPresetId,
} from '@/lib/editorial-sections'
import { CHAPTER_STATUS_META } from '@/lib/text-metrics'
import { cn, createId } from '@ghost/ui/base'
import type {
  BookChapter,
  BookMeta,
  BookPart,
  ChapterKind,
  PageTextAlign,
  PageVerticalAlign,
} from '@/types/book'

interface BookStructureSidebarProps {
  meta: BookMeta
  chaptersContent: Record<string, string>
  charactersCount: number
  illustrationsCount: number
  activeView: 'overview' | 'characters' | 'illustrations' | 'threads' | 'chapter'
  activeChapterId: string | null
  section:BookSection
  onSection:(id:BookSection)=>void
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
    const raw =
      window.localStorage.getItem(`gw:collapsed-parts:${bookId}`) ??
      window.localStorage.getItem(`atelie:collapsed-parts:${bookId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function renderSectionIcon(
  presetId: SectionPresetId,
  className = 'size-3.5 shrink-0 opacity-75',
) {
  switch (presetId) {
    case 'capa':
      return <ImageIcon className={className} />
    case 'folha-rosto':
      return <FileText className={className} />
    case 'ficha-catalografica':
      return <BookMarked className={className} />
    case 'dedicatoria':
      return <Heart className={className} />
    case 'epigrafe':
      return <Quote className={className} />
    case 'agradecimentos':
      return <HeartHandshake className={className} />
    case 'prefacio':
      return <Feather className={className} />
    case 'sumario':
      return <ListTree className={className} />
    case 'posfacio':
      return <BookCheck className={className} />
    case 'notas':
      return <StickyNote className={className} />
    case 'glossario':
      return <BookA className={className} />
    case 'bibliografia':
      return <Library className={className} />
    case 'sobre-autor':
      return <User className={className} />
    case 'colofao':
      return <Stamp className={className} />
    case 'convite':
      return <Megaphone className={className} />
    default:
      return <BookOpen className={className} />
  }
}

function DropCapControl({ preset, bookEnabled, value, onChange }: {
  preset: SectionPresetId
  bookEnabled: boolean
  value?: boolean
  onChange: (value: boolean | undefined) => void
}) {
  const { t } = useI18n()
  const kind = getSectionPreset(preset)?.kind
  if (!supportsDropCap(kind)) return null
  const automatic = resolveDropCap({ kind }, bookEnabled)
  const options = {
    auto: automatic ? t('sidebar.dropCapAutoOn') : t('sidebar.dropCapAutoOff'),
    on: t('sidebar.dropCapOn'),
    off: t('sidebar.dropCapOff'),
  }
  const current = value === undefined ? 'auto' : value ? 'on' : 'off'
  return (
    <div className="space-y-1.5">
      <Label>{t('sidebar.dropCap')}</Label>
      <Select value={current} onValueChange={v => onChange(v === 'auto' ? undefined : v === 'on')}>
        <SelectTrigger aria-label={t('sidebar.dropCap')}>
          <SelectValue>{options[current]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {Object.entries(options).map(([id, label]) => (
            <SelectItem key={id} value={id}>{label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function PageAlignmentControls({
  verticalAlign,
  textAlign,
  onChangeVertical,
  onChangeText,
}: {
  verticalAlign: PageVerticalAlign
  textAlign: PageTextAlign
  onChangeVertical: (next: PageVerticalAlign) => void
  onChangeText: (next: PageTextAlign) => void
}) {
  const { t: labelText } = useI18n()
  return (
    <div className="bg-muted/35 space-y-3 rounded-lg border p-3">
      <div className="space-y-1.5">
        <Label className="text-xs">{labelText('labels.verticalAlignmentOnThePage')}</Label>
        <div className="bg-muted grid grid-cols-3 gap-1 rounded-md p-1">
          {(
            [
              { id: 'top', label: 'Topo' },
              { id: 'center', label: 'Centro' },
              { id: 'bottom', label: 'Base' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeVertical(opt.id)}
              className={cn(
                'h-7 rounded-sm text-xs font-medium transition-colors cursor-pointer',
                verticalAlign === opt.id
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">{labelText('labels.horizontalContentAlignment')}</Label>
        <div className="bg-muted grid grid-cols-4 gap-1 rounded-md p-1">
          {(
            [
              { id: 'default', label: 'Padrão' },
              { id: 'left', label: 'Esquerda' },
              { id: 'center', label: 'Centro' },
              { id: 'right', label: 'Direita' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeText(opt.id)}
              className={cn(
                'h-7 rounded-sm text-xs font-medium transition-colors cursor-pointer',
                textAlign === opt.id
                  ? 'bg-background text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function BookStructureSidebar({
  meta,
  chaptersContent,
  charactersCount,
  illustrationsCount,
  activeView,
  activeChapterId,
  onSelectOverview, section,onSection,
  onSelectCharacters,
  onSelectIllustrations,
  onSelectThreads,
  onSelectChapter,
  onUpdateMeta,
  onCreateChapterContent,
  onDeleteChapter,
}: BookStructureSidebarProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const { totalWords, hasTarget, progress } = useBookProgress(meta, chaptersContent)
  const [bookExpanded, setBookExpanded] = useState(true)
  const kindLabels = getBookKindLabels(resolveBookKind(meta), t)
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false)
  const [partDialogOpen, setPartDialogOpen] = useState(false)

  const [newChapterGroup, setNewChapterGroup] = useState<SectionGroup>('text')
  const [newChapterPresetId, setNewChapterPresetId] = useState<SectionPresetId>('capitulo')
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [newChapterPartId, setNewChapterPartId] = useState('')
  const [newChapterHideChrome, setNewChapterHideChrome] = useState(false)
  const [newChapterVerticalAlign, setNewChapterVerticalAlign] = useState<PageVerticalAlign>('top')
  const [newDropCap, setNewDropCap] = useState<boolean>()
  const [editDropCap, setEditDropCap] = useState<boolean>()
  const bookDropCap = resolveEditorialRules(meta.layoutConfig).dropCap
  const [newChapterTextAlign, setNewChapterTextAlign] = useState<PageTextAlign>('default')
  const [newPartTitle, setNewPartTitle] = useState('')

  const [editingChapter, setEditingChapter] = useState<BookChapter | null>(null)
  const [editChTitle, setEditChTitle] = useState('')
  const [editChPartId, setEditChPartId] = useState('')
  const [editChGroup, setEditChGroup] = useState<SectionGroup>('text')
  const [editChPresetId, setEditChPresetId] = useState<SectionPresetId>('capitulo')
  const [editChHideChrome, setEditChHideChrome] = useState(false)
  const [editChVerticalAlign, setEditChVerticalAlign] = useState<PageVerticalAlign>('top')
  const [editChTextAlign, setEditChTextAlign] = useState<PageTextAlign>('default')

  const [editingPart, setEditingPart] = useState<BookPart | null>(null)
  const [editPartTitle, setEditPartTitle] = useState('')
  const [confirmDeleteChapterOpen, setConfirmDeleteChapterOpen] = useState(false)
  const [confirmDeletePartOpen, setConfirmDeletePartOpen] = useState(false)

  const [collapsedIds, setCollapsedIds] = useState<string[]>(() => readCollapsedParts(meta.id))

  useEffect(() => {
    setCollapsedIds(readCollapsedParts(meta.id))
  }, [meta.id])

  function saveCollapsedIds(next: string[]) {
    try {
      window.localStorage.setItem(`gw:collapsed-parts:${meta.id}`, JSON.stringify(next))
    } catch {
      // Ignore storage quota errors
    }
  }

  function toggleCollapsed(id: string) {
    setCollapsedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      saveCollapsedIds(next)
      return next
    })
  }

  const orderedParts = [...meta.parts].sort((a, b) => a.order - b.order)
  // Parts dedicated to the Body (exclude reserved pre/post container IDs)
  const bodyParts = orderedParts.filter(
    (p) => p.id !== 'pre-textuais' && p.id !== 'pos-textuais',
  )

  const allCollapsibleIds = [
    'group-pre',
    'group-text',
    'group-post',
    'group-promo',
    ...bodyParts.map((p) => p.id),
  ]
  const hasAnyExpanded = allCollapsibleIds.some((id) => !collapsedIds.includes(id))

  function toggleAllCollapsed() {
    const next = hasAnyExpanded ? allCollapsibleIds : []
    setCollapsedIds(next)
    saveCollapsedIds(next)
  }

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

  function openNewChapterDialog(group: SectionGroup, preferredPartId?: string) {
    setNewDropCap(undefined)
    setNewChapterGroup(group)
    const firstPreset = getPresetsByGroup(group)[0]
    if (firstPreset) {
      setNewChapterPresetId(firstPreset.id)
      setNewChapterTitle(
        firstPreset.id === 'capitulo' ? '' : t(`presets.${firstPreset.id}`),
      )
      setNewChapterHideChrome(firstPreset.hideChrome)
      setNewChapterVerticalAlign(firstPreset.defaultVerticalAlign || 'top')
      setNewChapterTextAlign(firstPreset.defaultTextAlign || 'default')
    }
    setNewChapterPartId(preferredPartId || bodyParts[0]?.id || 'textual')
    setChapterDialogOpen(true)
  }

  function handleSelectNewGroup(group: SectionGroup) {
    setNewDropCap(undefined)
    setNewChapterGroup(group)
    const firstPreset = getPresetsByGroup(group)[0]
    if (firstPreset) {
      setNewChapterPresetId(firstPreset.id)
      setNewChapterTitle(
        firstPreset.id === 'capitulo' ? '' : t(`presets.${firstPreset.id}`),
      )
      setNewChapterHideChrome(firstPreset.hideChrome)
      setNewChapterVerticalAlign(firstPreset.defaultVerticalAlign || 'top')
      setNewChapterTextAlign(firstPreset.defaultTextAlign || 'default')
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
      setNewChapterVerticalAlign(preset.defaultVerticalAlign || 'top')
      setNewChapterTextAlign(preset.defaultTextAlign || 'default')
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

    const isMatter = kind === 'frontmatter' || kind === 'backmatter'

    const nextMeta: BookMeta = {
      ...meta,
      chapters: normalizeBookChapterOrders(meta.parts, [
        ...meta.chapters,
        {
          id,
          partId,
          kind,
          presetId: newChapterPresetId,
          dropCap: supportsDropCap(kind) ? newDropCap : undefined,
          hideChrome: newChapterHideChrome || undefined,
          pageVerticalAlign:
            isMatter && newChapterVerticalAlign !== 'top' ? newChapterVerticalAlign : undefined,
          pageTextAlign:
            isMatter && newChapterTextAlign !== 'default' ? newChapterTextAlign : undefined,
          ...(kind === 'promo' ? { promoEnabled: true } : {}),
          title: cleanTitle,
          status: 'rascunho',
          order: Number.MAX_SAFE_INTEGER,
          file: `chapters/${id}.md`,
        },
      ]),
    }

    onCreateChapterContent(id, preset ? preset.template(cleanTitle) : '')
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
    const inferredPreset = inferChapterPresetId(chapter)
    setEditingChapter(chapter)
    setEditDropCap(chapter.dropCap)
    setEditChTitle(chapter.title)
    setEditChPartId(chapter.partId)
    setEditChGroup(getChapterSectionGroup(chapter.kind))
    setEditChPresetId(inferredPreset)
    setEditChHideChrome(Boolean(chapter.hideChrome))
    setEditChVerticalAlign(chapter.pageVerticalAlign || 'top')
    setEditChTextAlign(chapter.pageTextAlign || 'default')
  }

  function handleSelectEditGroup(group: SectionGroup) {
    setEditChGroup(group)
    const firstPreset = getPresetsByGroup(group)[0]
    if (firstPreset) {
      setEditChPresetId(firstPreset.id)
    }
    if (group === 'text' && !editChPartId) {
      setEditChPartId(bodyParts[0]?.id || 'textual')
    }
  }

  async function handleSaveChapterEdit(event: React.FormEvent) {
    event.preventDefault()
    if (!editingChapter || !editChTitle.trim()) return
    const preset = getSectionPreset(editChPresetId)
    const resolvedKind: ChapterKind = preset?.kind || 'chapter'
    const isMatter = resolvedKind === 'frontmatter' || resolvedKind === 'backmatter'
    const resolvedPartId =
      editChGroup === 'pre'
        ? 'pre-textuais'
        : editChGroup === 'post' || editChGroup === 'promo'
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
              kind: resolvedKind,
              presetId: editChPresetId,
              dropCap: supportsDropCap(resolvedKind) ? editDropCap : undefined,
              hideChrome: editChHideChrome || undefined,
              pageVerticalAlign:
                isMatter && editChVerticalAlign !== 'top' ? editChVerticalAlign : undefined,
              pageTextAlign:
                isMatter && editChTextAlign !== 'default' ? editChTextAlign : undefined,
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
    const status = CHAPTER_STATUS_META[chapter.status]
    const isActive = activeView === 'chapter' && activeChapterId === chapter.id
    const isPromoDisabled = chapter.kind === 'promo' && chapter.promoEnabled === false

    return (
      <div
        key={chapter.id}
        className={cn(
          'group relative flex min-h-10 items-center gap-1.5 rounded-lg px-2 py-1 text-sm transition-colors',
          isActive
            ? 'bg-primary/10 text-primary font-medium'
            : 'text-foreground/85 hover:bg-accent/60 hover:text-foreground',
          isPromoDisabled && 'opacity-55',
        )}
      >
        <button
          type="button"
          onClick={() => onSelectChapter(chapter.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
        >
          <span
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-md transition-colors',
              isPromoDisabled ? 'bg-muted text-muted-foreground' : status.iconChipClass,
            )}
            title={
              chapter.kind === 'promo'
                ? `${t(`status.${chapter.status}`)} · ${isPromoDisabled ? 'Oculto no PDF' : 'Visível no PDF'}`
                : t(`status.${chapter.status}`)
            }
          >
            {renderSectionIcon(inferChapterPresetId(chapter), 'size-3.5 shrink-0')}
          </span>
          <span className="truncate">{chapter.title}</span>
        </button>

        <CommandMenu title={chapter.title}
          trigger={
            <Button size="icon" variant="ghost"
              aria-label={isEn ? `Actions for ${chapter.title}` : `Ações de ${chapter.title}`}
              className={cn('size-7 max-sm:size-9', !isActive && 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100')}>
              <Ellipsis />
            </Button>
          }
          sections={[
            { items: [
              { label: t('common.edit'), icon: <Pencil />, run: () => openEditChapter(chapter) },
              chIdx > 0 && { label: t('sidebar.moveUp'), icon: <ArrowUp />, run: () => void swapChapterOrder(list, chapter.id, -1) },
              chIdx < list.length - 1 && { label: t('sidebar.moveDown'), icon: <ArrowDown />, run: () => void swapChapterOrder(list, chapter.id, 1) },
              chapter.kind === 'promo' && {
                label: isPromoDisabled ? (isEn ? 'Include in PDF' : 'Incluir no PDF') : (isEn ? 'Hide from PDF' : 'Ocultar no PDF'),
                icon: <BookOpen />, run: () => void onUpdateMeta({
                  ...meta,
                  chapters: meta.chapters.map(item => item.id === chapter.id ? { ...item, promoEnabled: isPromoDisabled } : item),
                }),
              },
            ] },
          ]}
        />
      </div>
    )
  }

  function renderSectionGroupHeader(params: {
    groupId: string
    label: string
    count: number
    onAddChapter: () => void
    extraAction?: React.ReactNode
  }) {
    const isCollapsed = collapsedIds.includes(params.groupId)
    return (
      <div className="group border-border/40 flex items-center justify-between gap-1 border-b pb-1">
        <button
          type="button"
          onClick={() => toggleCollapsed(params.groupId)}
          className="text-muted-foreground hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs font-semibold tracking-wide uppercase transition-colors cursor-pointer"
        >
          {isCollapsed ? (
            <ChevronRight className="size-3.5 shrink-0 opacity-70" />
          ) : (
            <ChevronDown className="size-3.5 shrink-0 opacity-70" />
          )}
          <span className="truncate">{params.label}</span>
          <span className="text-muted-foreground/75 text-xs font-medium tabular-nums">
            {params.count}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
          <button
            type="button"
            onClick={params.onAddChapter}
            className="text-muted-foreground hover:text-foreground hover:bg-accent rounded p-0.5 cursor-pointer"
            title={t('sidebar.newChapter')}
          >
            <Plus className="size-3.5" />
          </button>
          {params.extraAction}
        </div>
      </div>
    )
  }

  if(meta.format==='interactive') return <div className="desk-library flex h-full flex-col gap-1 overflow-y-auto p-3">
    <button className="library-heading" onClick={()=>onSection('narrative')}><span className="book-spine"><GitBranch className="size-5"/></span><span className="min-w-0"><strong className="block truncate font-serif">{meta.title}</strong><span className="text-xs text-muted-foreground">{isEn?'Gamebook':'Livro-jogo'}</span></span></button>
    <Button className="justify-start" variant={activeView==='overview'&&section==='narrative'?'secondary':'ghost'} onClick={()=>onSection('narrative')}><Feather/>{isEn?'Writing studio':'Estúdio de escrita'}</Button>
    <p className="mt-5 px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{isEn?'Story world':'Universo da obra'}</p>
    <Button className="justify-start" variant="ghost" onClick={onSelectCharacters}><Users/>{kindLabels.castNav}</Button>
    <Button className="justify-start" variant="ghost" onClick={onSelectThreads}><GitBranch/>{kindLabels.threadsNav}</Button>
    <Button className="justify-start" variant="ghost" onClick={onSelectIllustrations}><ImageIcon/>{kindLabels.illustrationsNav}</Button>
    <Button className="justify-start" variant="ghost" onClick={()=>onSection('knowledge')}>{t('knowledge.tabLabel')}</Button>
    <Button className="justify-start" variant="ghost" onClick={()=>onSection('agents')}>{t('overview.agentsTitle')}</Button>
    {meta.adaptedFrom && <p className="mt-auto break-all px-3 text-xs text-muted-foreground">{isEn?'Adapted from · ':'Adaptado de · '}{meta.adaptedFrom}</p>}
  </div>
  return (
    <div className="desk-library flex h-full flex-col">
      <div className="border-border/50 flex shrink-0 flex-col gap-0.5 border-b px-3 py-3">
        <button type="button" className="library-heading" onClick={onSelectOverview} title={t('sidebar.overview')}>
          <span className="book-spine"><Feather className="size-5" /></span>
          <span className="min-w-0">
            <strong className="truncate font-serif">{meta.title}</strong>
            <span className="text-muted-foreground mt-1 block truncate text-xs">{meta.author}</span>
          </span>
        </button>
        <button type="button" aria-expanded={bookExpanded}
          onClick={() => setBookExpanded(value => !value)}
          className="text-muted-foreground hover:text-foreground flex h-7 cursor-pointer items-center justify-between px-2.5 text-xs font-semibold tracking-wide uppercase">
          {isEn ? 'Book' : 'Livro'}
          {bookExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
        {bookExpanded && [
          {
            id: 'organize',icon:<LayoutDashboard className="size-4"/>,label:t('desk.organize'),badge:null,onClick:onSelectOverview,
          },
          ...(hasStudio(meta)?[{id:'narrative',icon:<GitBranch className="size-4"/>,label:isEn?'Interactive fiction':'Ficção interativa',badge:null,onClick:()=>onSection('narrative')}]:[]),
          {id:'revise',icon:<ClipboardCheck className="size-4"/>,label:t('desk.revise'),badge:null,onClick:()=>onSection('review')},
          {id:'publish',icon:<Send className="size-4"/>,label:t('desk.publish'),badge:null,onClick:()=>onSection('publish')},
          ...((activeView!=='overview' && activeView!=='chapter') ? [{
            id: 'characters' as const,
            icon: <Users className="size-3.5 shrink-0" />,
            label: kindLabels.castNav,
            badge: charactersCount > 0 ? String(charactersCount) : null,
            onClick: onSelectCharacters,
          },
          {
            id: 'illustrations' as const,
            icon: <ImageIcon className="size-3.5 shrink-0" />,
            label: kindLabels.illustrationsNav,
            badge: illustrationsCount > 0 ? String(illustrationsCount) : null,
            onClick: onSelectIllustrations,
          },
          {
            id: 'threads' as const,
            icon: <GitBranch className="size-3.5 shrink-0" />,
            label: kindLabels.threadsNav,
            badge: null,
            onClick: onSelectThreads,
          }] : []),
        ].map((nav) => {
          const active = (activeView==='overview'?workArea(section):activeView) === nav.id
          return (
            <button
              key={nav.id} aria-current={active?"page":undefined}
              type="button"
              onClick={nav.onClick}
              className={cn(
                'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                {nav.icon}
                <span className="truncate">{nav.label}</span>
              </span>
              {nav.badge !== null && (
                <span
                  className={cn(
                    'shrink-0 rounded-full px-1.5 py-px text-xs tabular-nums',
                    active
                      ? 'bg-primary/15 text-primary'
                      : 'bg-muted/80 text-muted-foreground',
                  )}
                >
                  {nav.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="border-border/40 flex shrink-0 items-center justify-between border-b px-3 py-2">
        <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {t('sidebar.structure')}
        </span>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="size-6"
            title={hasAnyExpanded ? 'Recolher todos' : 'Expandir todos'}
            aria-label={hasAnyExpanded ? 'Recolher todos' : 'Expandir todos'}
            onClick={toggleAllCollapsed}
          >
            {hasAnyExpanded ? (
              <ChevronsDownUp className="size-3.5" />
            ) : (
              <ChevronsUpDown className="size-3.5" />
            )}
          </Button>
          <CommandMenu title={t('sidebar.structure')}
            trigger={
              <Button variant="secondary" size="sm" className="h-7 px-2 text-xs">
                <Plus />{isEn ? 'Add' : 'Novo'}
              </Button>
            }
            sections={[{ items: [
              { label: t('sidebar.newChapter'), icon: <Feather />, run: () => openNewChapterDialog('text') },
              { label: t('sidebar.newPart'), icon: <FolderPlus />, run: () => setPartDialogOpen(true) },
            ] }, { items: [
              { label: t('sidebar.groupPre'), icon: <BookMarked />, run: () => openNewChapterDialog('pre') },
              { label: t('sidebar.groupPost'), icon: <BookCheck />, run: () => openNewChapterDialog('post') },
              { label: t('sidebar.groupPromo'), icon: <Megaphone />, run: () => openNewChapterDialog('promo') },
            ] }]} />
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-2.5 py-2.5">
        <div className="space-y-4">
          {/* 1. PRÉ-TEXTUAL (recolhido visualmente quando vazio) */}
          {preChapters.length > 0 ? (
            <div className="space-y-1.5">
              {renderSectionGroupHeader({
                groupId: 'group-pre',
                label: t('sidebar.groupPre'),
                count: preChapters.length,
                onAddChapter: () => openNewChapterDialog('pre'),
              })}
              {!collapsedIds.includes('group-pre') && (
                <div className="border-border/60 ml-2 space-y-0.5 border-l pl-2">
                  {preChapters.map((ch, idx) => renderChapterRow(ch, preChapters, idx))}
                </div>
              )}
            </div>
          ) : null}

          {/* 2. TEXTUAL / CORPO (Partes gerenciáveis) */}
          <div className="space-y-2">
            {renderSectionGroupHeader({
              groupId: 'group-text',
              label: t('sidebar.groupText'),
              count: textChapters.length,
              onAddChapter: () => openNewChapterDialog('text'),
              extraAction: (
                <button
                  type="button"
                  onClick={() => setPartDialogOpen(true)}
                  className="text-muted-foreground hover:text-foreground hover:bg-accent rounded p-0.5 cursor-pointer"
                  title={t('sidebar.newPart')}
                >
                  <FolderPlus className="size-3.5" />
                </button>
              ),
            })}

            {!collapsedIds.includes('group-text') && (
              <div className="space-y-2.5 pl-1">
                {bodyParts.map((part, partIdx) => {
                  const chapters = textChapters.filter((ch) => ch.partId === part.id)
                  const isCollapsed = collapsedIds.includes(part.id)
                  return (
                    <div key={part.id} className="space-y-1">
                      <div className="group flex items-center justify-between gap-1 rounded-md px-1 py-0.5 hover:bg-accent/40">
                        <button
                          type="button"
                          onClick={() => toggleCollapsed(part.id)}
                          className="text-foreground/90 hover:text-foreground flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="size-3.5 shrink-0 opacity-70" />
                          ) : (
                            <ChevronDown className="size-3.5 shrink-0 opacity-70" />
                          )}
                          <span className="truncate">{part.title}</span>
                          <span className="text-muted-foreground text-xs font-normal tabular-nums">
                            ({chapters.length})
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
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
                      {!isCollapsed && (
                        <div className="border-border/60 ml-2.5 space-y-0.5 border-l pl-2">
                          {chapters.length === 0 ? (
                            <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                              {t('sidebar.noChapters')}
                            </p>
                          ) : (
                            chapters.map((ch, idx) => renderChapterRow(ch, chapters, idx))
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}

                {orphanTextChapters.length > 0 && (
                  <div className="border-border/60 ml-2.5 space-y-0.5 border-l pl-2">
                    {orphanTextChapters.map((ch, idx) => renderChapterRow(ch, orphanTextChapters, idx))}
                  </div>
                )}

                {bodyParts.length === 0 && textChapters.length === 0 && (
                  <p className="text-muted-foreground/60 px-2 py-1 text-xs italic">
                    {t('sidebar.noChapters')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. PÓS-TEXTUAL (só exibe árvore quando houver itens) */}
          {postChapters.length > 0 ? (
            <div className="space-y-1.5">
              {renderSectionGroupHeader({
                groupId: 'group-post',
                label: t('sidebar.groupPost'),
                count: postChapters.length,
                onAddChapter: () => openNewChapterDialog('post'),
              })}
              {!collapsedIds.includes('group-post') && (
                <div className="border-border/60 ml-2 space-y-0.5 border-l pl-2">
                  {postChapters.map((ch, idx) => renderChapterRow(ch, postChapters, idx))}
                </div>
              )}
            </div>
          ) : null}

          {/* 4. DIVULGAÇÃO / CONVITE (só exibe árvore quando houver itens) */}
          {promoChapters.length > 0 ? (
            <div className="space-y-1.5">
              {renderSectionGroupHeader({
                groupId: 'group-promo',
                label: t('sidebar.groupPromo'),
                count: promoChapters.length,
                onAddChapter: () => openNewChapterDialog('promo'),
              })}
              {!collapsedIds.includes('group-promo') && (
                <div className="border-border/60 ml-2 space-y-0.5 border-l pl-2">
                  {promoChapters.map((ch, idx) => renderChapterRow(ch, promoChapters, idx))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </ScrollArea>
      {hasTarget && activeView !== 'overview' && (
        <button type="button" onClick={onSelectOverview} title={t('sidebar.overview')}
          className="border-border/50 hover:bg-accent/50 shrink-0 cursor-pointer space-y-2 border-t px-4 py-4 text-left">
          <span className="text-muted-foreground block text-xs tabular-nums">
            {t('overview.goalProgress', {
              progress,
              total: formatNumber(totalWords),
              target: formatNumber(meta.targetWords),
            })}
          </span>
          <Progress value={progress} className="h-1.5" />
        </button>
      )}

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
                    <span className="inline-flex items-center gap-2">
                      {renderSectionIcon(preset.id)}
                      <span>{t(`presets.${preset.id}`)}</span>
                    </span>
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
              <Select value={newChapterPartId} onValueChange={(v) => v !== null && setNewChapterPartId(v)}>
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
          <DropCapControl
            preset={newChapterPresetId}
            bookEnabled={bookDropCap}
            value={newDropCap}
            onChange={setNewDropCap}
          />
          {(() => {
            const presetKind = getSectionPreset(newChapterPresetId)?.kind
            if (presetKind !== 'frontmatter' && presetKind !== 'backmatter') return null
            return (
              <PageAlignmentControls
                verticalAlign={newChapterVerticalAlign}
                textAlign={newChapterTextAlign}
                onChangeVertical={setNewChapterVerticalAlign}
                onChangeText={setNewChapterTextAlign}
              />
            )
          })()}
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
        <form id="edit-chapter-form" onSubmit={handleSaveChapterEdit} className="space-y-4">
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
                  onClick={() => handleSelectEditGroup(grp.id)}
                  className={cn(
                    'h-7 flex-1 whitespace-nowrap rounded-sm px-2.5 text-xs font-medium transition-colors cursor-pointer',
                    editChGroup === grp.id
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
              value={editChPresetId}
              onValueChange={(v) => setEditChPresetId(v as SectionPresetId)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getPresetsByGroup(editChGroup).map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    <span className="inline-flex items-center gap-2">
                      {renderSectionIcon(preset.id)}
                      <span>{t(`presets.${preset.id}`)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-ch-title">{t('sidebar.titleLabel')}</Label>
            <Input
              id="edit-ch-title"
              value={editChTitle}
              onChange={(e) => setEditChTitle(e.target.value)}
              required
            />
          </div>

          {editChGroup === 'text' && bodyParts.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t('sidebar.partLabel')}</Label>
              <Select value={editChPartId} onValueChange={(v) => v !== null && setEditChPartId(v)}>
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
              checked={editChHideChrome}
              onChange={(e) => setEditChHideChrome(e.target.checked)}
              className="rounded border"
            />
            <span>{t('sidebar.hideChromeLabel')}</span>
          </label>
          <DropCapControl
            preset={editChPresetId}
            bookEnabled={bookDropCap}
            value={editDropCap}
            onChange={setEditDropCap}
          />
          {(() => {
            const presetKind = getSectionPreset(editChPresetId)?.kind
            if (presetKind !== 'frontmatter' && presetKind !== 'backmatter') return null
            return (
              <PageAlignmentControls
                verticalAlign={editChVerticalAlign}
                textAlign={editChTextAlign}
                onChangeVertical={setEditChVerticalAlign}
                onChangeText={setEditChTextAlign}
              />
            )
          })()}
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
