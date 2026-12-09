import { useState } from 'react'
import { BookOpen, Bookmark, Eye, FileDown, FileText, FolderOpen, Settings2, Sparkles, Users } from 'lucide-react'
import {
  AppDialog,
  AppSectionHeader,
  AppStatCard,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Progress,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import { buildCharacterMap } from '@/lib/character-detector'
import { getChapterSectionGroup } from '@/lib/editorial-sections'
import { resolveBookImageStyle } from '@/lib/image-filter-engine'
import { parseImageBlock, resolveBookAssetUrl } from '@/lib/markdown-utils'
import {
  CHAPTER_STATUS_META,
  countWords,
  estimateReadingMinutes,
  formatNumber,
} from '@/lib/text-metrics'
import { BookImageStyleSettings } from '@/modules/editorial/BookImageStyleSettings'
import { DEFAULT_PAGE_TEMPLATE_ID, PAGE_TEMPLATES } from '@/modules/editorial/page-templates'
import { CharacterDossierDialog } from '@/modules/inspector/CharacterDossierDialog'
import { BookKnowledgeSection } from './BookKnowledgeSection'
import {
  DEFAULT_BOOK_LAYOUT,
  type BookAgentContext,
  type BookBundle,
  type BookImageStyleConfig,
  type BookKind,
  type BookMeta,
  type BookTranslationMeta,
  type CharacterProfile,
  type PageTemplateId,
} from '@/types/book'

const AGENT_CONTEXT_FIELDS: Array<{
  key: keyof BookAgentContext
  labelKey:
    | 'overview.fieldImageStyle'
    | 'overview.fieldGenre'
    | 'overview.fieldVoice'
    | 'overview.fieldWorld'
    | 'overview.fieldEditorial'
  placeholderKey:
    | 'overview.fieldImageStylePh'
    | 'overview.fieldGenrePh'
    | 'overview.fieldVoicePh'
    | 'overview.fieldWorldPh'
    | 'overview.fieldEditorialPh'
  rows: number
}> = [
  {
    key: 'imageStyleGuide',
    labelKey: 'overview.fieldImageStyle',
    placeholderKey: 'overview.fieldImageStylePh',
    rows: 3,
  },
  {
    key: 'genreAndAudience',
    labelKey: 'overview.fieldGenre',
    placeholderKey: 'overview.fieldGenrePh',
    rows: 2,
  },
  {
    key: 'writingVoice',
    labelKey: 'overview.fieldVoice',
    placeholderKey: 'overview.fieldVoicePh',
    rows: 3,
  },
  {
    key: 'worldRules',
    labelKey: 'overview.fieldWorld',
    placeholderKey: 'overview.fieldWorldPh',
    rows: 3,
  },
  {
    key: 'editorialGuidelines',
    labelKey: 'overview.fieldEditorial',
    placeholderKey: 'overview.fieldEditorialPh',
    rows: 2,
  },
]

interface BookOverviewViewProps {
  bundle: BookBundle
  onOpenChapter: (chapterId: string) => void
  onUpdateMeta: (nextMeta: BookMeta) => Promise<void>
  onOpenPdfPreview: () => void
}

export function BookOverviewView({
  bundle,
  onOpenChapter,
  onUpdateMeta,
  onOpenPdfPreview,
}: BookOverviewViewProps) {
  const { t } = useI18n()
  const { meta, characters, tags, chaptersContent } = bundle
  const kindLabels = getBookKindLabels(resolveBookKind(meta), t)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dossierCharacter, setDossierCharacter] = useState<CharacterProfile | null>(null)
  const [settingsTab, setSettingsTab] = useState<'general' | 'images' | 'agents'>('general')
  const [imageStyle, setImageStyle] = useState<BookImageStyleConfig>(() =>
    resolveBookImageStyle(meta.layoutConfig),
  )
  const [title, setTitle] = useState(meta.title)
  const [subtitle, setSubtitle] = useState(meta.subtitle)
  const [author, setAuthor] = useState(meta.author)
  const [bookKind, setBookKind] = useState<BookKind>(resolveBookKind(meta))
  const [targetWords, setTargetWords] = useState(String(meta.targetWords || 0))
  const [pageTemplate, setPageTemplate] = useState<PageTemplateId>(
    meta.pageTemplate || DEFAULT_PAGE_TEMPLATE_ID,
  )
  const [description, setDescription] = useState(meta.description)
  const [language, setLanguage] = useState(meta.language || 'pt-BR')
  const [translations, setTranslations] = useState<BookTranslationMeta[]>(meta.translations || [])
  const [newLangCode, setNewLangCode] = useState('')
  const [newLangLabel, setNewLangLabel] = useState('')
  const [newLangTitle, setNewLangTitle] = useState('')
  const [agentContext, setAgentContext] = useState<BookAgentContext>(meta.agentContext || {})
  const orderedChapters = [...meta.chapters].sort((a, b) => a.order - b.order)
  const totalChaptersCount = Math.max(1, orderedChapters.length)
  const heatmapRows = Math.ceil(totalChaptersCount / 12)
  const heatmapCols = Math.ceil(totalChaptersCount / heatmapRows)
  let textChapterSeq = 0
  const chapterBadges = orderedChapters.map((ch) => {
    const group = getChapterSectionGroup(ch.kind)
    if (group === 'text') {
      textChapterSeq += 1
      return { ch, group, short: `C${textChapterSeq}` }
    }
    const cleanWord = ch.title.replace(/^[\d.\s—-]+/, '').trim()
    const initials = cleanWord.slice(0, 3) || (group === 'pre' ? 'Pré' : 'Pós')
    return { ch, group, short: initials }
  })

  const chapterStats = orderedChapters.map((ch) => {
    const content = chaptersContent[ch.id] || ''
    const words = countWords(content)
    const marksCount = tags.marks.filter((m) => m.chapterId === ch.id).length
    return { chapter: ch, words, marksCount }
  })

  const totalWords = chapterStats.reduce((sum, s) => sum + s.words, 0)
  const hasTarget = meta.targetWords > 0
  const progress = hasTarget
    ? Math.min(100, Math.round((totalWords / meta.targetWords) * 100))
    : 0
  const maxChapterWords = Math.max(1, ...chapterStats.map((s) => s.words))
  const characterMap = buildCharacterMap(
    orderedChapters,
    chaptersContent,
    characters,
    tags.ignoredMentions || [],
  )

  function openSettings(tab: 'general' | 'images' | 'agents' = 'general') {
    setTitle(meta.title)
    setSubtitle(meta.subtitle)
    setAuthor(meta.author)
    setBookKind(resolveBookKind(meta))
    setTargetWords(String(meta.targetWords || 0))
    setPageTemplate(meta.pageTemplate || DEFAULT_PAGE_TEMPLATE_ID)
    setDescription(meta.description)
    setLanguage(meta.language || 'pt-BR')
    setTranslations(meta.translations || [])
    setNewLangCode('')
    setNewLangLabel('')
    setNewLangTitle('')
    setAgentContext(meta.agentContext || {})
    setImageStyle(resolveBookImageStyle(meta.layoutConfig))
    setSettingsTab(tab)
    setSettingsOpen(true)
  }

  const sampleBookImageUrl = (() => {
    for (const ch of orderedChapters) {
      const content = chaptersContent[ch.id] || ''
      for (const block of content.split(/\n{2,}/)) {
        const parsed = parseImageBlock(block)
        if (parsed) return resolveBookAssetUrl(meta.id, parsed.rawSrc)
      }
    }
    if (meta.coverConfig?.imageName) {
      return resolveBookAssetUrl(meta.id, meta.coverConfig.imageName)
    }
    return null
  })()

  function updateAgentField(key: keyof BookAgentContext, value: string) {
    setAgentContext((prev) => ({ ...prev, [key]: value }))
  }

  function handleAddTranslation() {
    const code = newLangCode.trim()
    const label = newLangLabel.trim()
    if (!code || !label) return
    if (translations.some((tr) => tr.code === code)) return
    setTranslations((prev) => [
      ...prev,
      {
        code,
        label,
        title: newLangTitle.trim() || undefined,
      },
    ])
    setNewLangCode('')
    setNewLangLabel('')
    setNewLangTitle('')
  }

  function handleRemoveTranslation(code: string) {
    setTranslations((prev) => prev.filter((tr) => tr.code !== code))
  }

  async function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    const cleanedAgentContext: BookAgentContext = {}
    for (const field of AGENT_CONTEXT_FIELDS) {
      const val = agentContext[field.key]?.trim()
      if (val) cleanedAgentContext[field.key] = val
    }
    await onUpdateMeta({
      ...meta,
      title: title.trim(),
      subtitle: subtitle.trim(),
      author: author.trim(),
      bookKind,
      language: language.trim() || 'pt-BR',
      translations: translations.length > 0 ? translations : undefined,
      targetWords: Math.max(0, Number(targetWords) || 0),
      pageTemplate,
      layoutConfig: {
        ...(meta.layoutConfig || DEFAULT_BOOK_LAYOUT),
        imageStyle,
      },
      description: description.trim(),
      agentContext: Object.keys(cleanedAgentContext).length > 0 ? cleanedAgentContext : undefined,
    })
    setSettingsOpen(false)
  }

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-5xl space-y-8 p-6 md:p-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl font-semibold tracking-tight">{meta.title}</h1>
              {meta.subtitle && <p className="text-muted-foreground mt-1 text-sm">{meta.subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenPdfPreview}
              >
                <FileDown className="size-4" />
                {t('overview.exportPdf')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => openSettings('general')}>
                <Settings2 className="size-4" />
                {t('overview.configureBook')}
              </Button>
            </div>
          </div>
          {hasTarget && (
            <div className="max-w-md space-y-1.5">
              <Progress value={progress} className="h-2" />
              <p className="text-muted-foreground text-xs">
                {t('overview.goalProgress', {
                  progress,
                  total: formatNumber(totalWords),
                  target: formatNumber(meta.targetWords),
                })}
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AppStatCard
            label={t('overview.statWords')}
            value={formatNumber(totalWords)}
            hint={
              hasTarget
                ? t('overview.statGoalPct', { progress })
                : t('overview.statNoGoal')
            }
            icon={<FileText className="size-4" />}
          />
          <AppStatCard
            label={t('overview.statChapters')}
            value={orderedChapters.length}
            hint={t('overview.statReadMin', { min: estimateReadingMinutes(totalWords) })}
            icon={<BookOpen className="size-4" />}
          />
          <AppStatCard
            label={t('overview.statCharacters')}
            value={characters.length}
            hint={t('overview.statCited', {
              count: characterMap.filter((c) => c.totalMentions > 0).length,
            })}
            icon={<Users className="size-4" />}
          />
          <AppStatCard
            label={t('overview.statMarks')}
            value={tags.marks.length}
            hint={t('overview.statCategories', { count: tags.categories.length })}
            icon={<Bookmark className="size-4" />}
          />
        </div>

        <Tabs defaultValue="story-map" className="space-y-6">
          <TabsList className="flex h-auto w-full flex-wrap sm:inline-flex sm:w-auto">
            <TabsTrigger value="story-map" className="gap-1.5">
              <BookOpen className="size-3.5" />
              {kindLabels.storyMapTab}
            </TabsTrigger>
            <TabsTrigger value="agents" className="gap-1.5">
              <Sparkles className="size-3.5" />
              {t('overview.tabAgents')}
            </TabsTrigger>
            <TabsTrigger value="characters" className="gap-1.5">
              <Users className="size-3.5" />
              {kindLabels.charactersTab}
            </TabsTrigger>
            <TabsTrigger value="knowledge" className="gap-1.5">
              <FolderOpen className="size-3.5" />
              {t('knowledge.tabLabel')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="story-map" className="space-y-6">
            {[...meta.parts]
              .sort((a, b) => a.order - b.order)
              .map((part) => {
                const partItems = chapterStats.filter((s) => s.chapter.partId === part.id)
                if (partItems.length === 0) return null
                const partWords = partItems.reduce((sum, s) => sum + s.words, 0)
                const finalCount = partItems.filter((s) => s.chapter.status === 'pronto').length

                return (
                  <Card key={part.id} className="editorial-sheet">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
                      <div className="flex items-center gap-2.5">
                        <CardTitle className="font-serif text-lg font-semibold">
                          {part.title}
                        </CardTitle>
                        {finalCount > 0 && (
                          <Badge variant="outline" className="text-xs font-normal tabular-nums">
                            {finalCount}/{partItems.length}
                          </Badge>
                        )}
                      </div>
                      <span className="text-muted-foreground text-xs tabular-nums">
                        {t('overview.partSummary', {
                          count: partItems.length,
                          words: formatNumber(partWords),
                        })}
                      </span>
                    </CardHeader>
                    <CardContent className="grid gap-3 md:grid-cols-2">
                      {partItems.map(({ chapter, words, marksCount }, idx) => {
                        const status = CHAPTER_STATUS_META[chapter.status]
                        const widthPct = Math.max(3, Math.round((words / maxChapterWords) * 100))
                        const readMin = estimateReadingMinutes(words)
                        const accentClass =
                          chapter.status === 'pronto'
                            ? 'border-l-emerald-500/80'
                            : chapter.status === 'revisao'
                              ? 'border-l-amber-500/80'
                              : chapter.status === 'rascunho'
                                ? 'border-l-sky-500/70'
                                : 'border-l-border'

                        return (
                          <button
                            key={chapter.id}
                            type="button"
                            onClick={() => onOpenChapter(chapter.id)}
                            className={`hover:bg-accent/50 bg-card/60 flex w-full flex-col justify-between gap-3 rounded-xl border border-l-4 p-4 text-left transition-colors cursor-pointer ${accentClass}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-muted-foreground font-mono text-xs tabular-nums">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="truncate font-serif text-base font-medium">
                                    {chapter.title}
                                  </span>
                                </div>
                              </div>
                              <Badge variant={status.badgeVariant} className="shrink-0">
                                {status.label}
                              </Badge>
                            </div>

                            <div className="space-y-2">
                              <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2.5">
                                  <span className="text-foreground font-medium tabular-nums">
                                    {formatNumber(words)} {t('common.words')}
                                  </span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {t('overview.chapterReadTime', { min: readMin })}
                                  </span>
                                </div>
                                {marksCount > 0 && (
                                  <Badge variant="secondary" className="px-1.5 py-0 text-xs font-normal">
                                    {t('overview.marksCount', { count: marksCount })}
                                  </Badge>
                                )}
                              </div>
                              <div className="bg-muted/60 h-1 w-full overflow-hidden rounded-full">
                                <div
                                  className="bg-primary/60 h-full rounded-full transition-all"
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </CardContent>
                  </Card>
                )
              })}
          </TabsContent>

          <TabsContent value="agents" className="space-y-4">
            <Card className="editorial-sheet">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <AppSectionHeader
                  title={t('overview.agentsTitle')}
                  subtitle={t('overview.agentsSubtitle')}
                />
                <Button variant="outline" size="sm" onClick={() => openSettings('agents')}>
                  {t('overview.editDeclarations')}
                </Button>
              </CardHeader>
              <CardContent>
                {AGENT_CONTEXT_FIELDS.every((f) => !meta.agentContext?.[f.key]?.trim()) ? (
                  <p className="text-muted-foreground text-sm">{t('overview.agentsEmpty')}</p>
                ) : (
                  <div className="space-y-4">
                    {AGENT_CONTEXT_FIELDS.map((field) => {
                      const value = meta.agentContext?.[field.key]?.trim()
                      if (!value) return null
                      return (
                        <div
                          key={field.key}
                          className="space-y-1.5 rounded-lg border bg-muted/15 p-4"
                        >
                          <p className="font-serif text-sm font-semibold">{t(field.labelKey)}</p>
                          <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
                            {value}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="characters">
            <Card className="editorial-sheet">
              <CardHeader>
                <AppSectionHeader
                  title={kindLabels.charactersTitle}
                  subtitle={kindLabels.charactersSubtitle}
                />
              </CardHeader>
              <CardContent>
                {characterMap.length === 0 ? (
                  <p className="text-muted-foreground text-sm">{t('overview.charactersEmpty')}</p>
                ) : (
                  <div className="divide-y rounded-xl border">
                    {characterMap.map(({ character, totalMentions, chapters }) => {
                      const countByChapterId = new Map(chapters.map((c) => [c.chapterId, c.count]))
                      const maxInChar = Math.max(1, ...chapters.map((c) => c.count))
                      const peak = chapters.reduce<(typeof chapters)[number] | null>(
                        (best, cur) => (!best || cur.count > best.count ? cur : best),
                        null,
                      )
                      const avatarFile = character.avatarImage || character.referenceImages?.[0]

                      return (
                        <div
                          key={character.id}
                          className="flex flex-col gap-4 p-4 transition-colors hover:bg-muted/20 lg:flex-row lg:items-center lg:gap-6"
                        >
                          {/* Identity & Summary */}
                          <div className="flex min-w-0 shrink-0 items-center gap-3 lg:w-64">
                            {avatarFile ? (
                              <img
                                src={`/api/books/${encodeURIComponent(meta.id)}/references/${encodeURIComponent(avatarFile)}`}
                                alt={character.name}
                                className="size-10 shrink-0 rounded-full border object-cover"
                                style={{ borderColor: `${character.color}66` }}
                              />
                            ) : (
                              <span
                                className="flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                                style={{ backgroundColor: character.color }}
                              >
                                {character.name.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-serif text-base font-semibold">
                                  {character.name}
                                </span>
                                <Badge variant="secondary" className="shrink-0 tabular-nums text-xs">
                                  {t('overview.citationsCount', { count: totalMentions })}
                                </Badge>
                              </div>
                              <p className="text-muted-foreground truncate text-xs">
                                {[character.role, `${chapters.length}/${orderedChapters.length} caps`]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          </div>

                          {/* Pure Visual Balanced Chapter Grid (max 12 per row, all sections) */}
                          <div className="min-w-0 flex-1">
                            <div
                              className="grid gap-1.5"
                              style={{
                                gridTemplateColumns: `repeat(${heatmapCols}, minmax(0, 1fr))`,
                              }}
                            >
                              {chapterBadges.map(({ ch, group, short }) => {
                                const count = countByChapterId.get(ch.id) || 0
                                const ratio = count > 0 ? Math.max(0.32, count / maxInChar) : 0
                                const isPeak = peak?.chapterId === ch.id && count > 0
                                const isSideMatter = group !== 'text'
                                return (
                                  <button
                                    key={ch.id}
                                    type="button"
                                    onClick={() => onOpenChapter(ch.id)}
                                    title={`${ch.title}: ${count}`}
                                    className={`flex flex-col items-center justify-center rounded-md border py-1 text-[10px] leading-tight tabular-nums transition-transform hover:scale-105 cursor-pointer ${
                                      isSideMatter ? 'border-dashed bg-muted/25' : ''
                                    } ${isPeak ? 'ring-1 ring-foreground/40 ring-offset-1' : ''}`}
                                    style={
                                      count > 0
                                        ? {
                                            backgroundColor: character.color,
                                            opacity: ratio,
                                            color: '#fff',
                                            borderColor: 'transparent',
                                          }
                                        : undefined
                                    }
                                  >
                                    <span className={count > 0 ? 'opacity-85' : 'text-muted-foreground/70'}>
                                      {short}
                                    </span>
                                    <span
                                      className={
                                        count > 0
                                          ? 'text-xs font-semibold'
                                          : 'text-muted-foreground/35 text-xs'
                                      }
                                    >
                                      {count > 0 ? count : '·'}
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>

                          {/* Single-line action */}
                          <div className="flex shrink-0 justify-end">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 whitespace-nowrap text-xs"
                              onClick={() => setDossierCharacter(character)}
                            >
                              <Eye className="size-3.5 shrink-0" />
                              {t('overview.viewDossierShort')}
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="knowledge" className="space-y-6">
            <BookKnowledgeSection bookId={meta.id} />
          </TabsContent>
        </Tabs>
      </div>

      <AppDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title={t('overview.settingsTitle')}
        description={t('overview.settingsDesc')}
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="book-settings-form" disabled={!title.trim()}>
              {t('common.saveChanges')}
            </Button>
          </>
        }
      >
        <form id="book-settings-form" onSubmit={handleSaveSettings} className="space-y-4">
          <Tabs
            value={settingsTab}
            onValueChange={(v) => setSettingsTab(v as 'general' | 'images' | 'agents')}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="general">{t('overview.settingsTabGeneral')}</TabsTrigger>
              <TabsTrigger value="images">{t('overview.settingsTabImages')}</TabsTrigger>
              <TabsTrigger value="agents">{t('overview.settingsTabAgents')}</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="mt-4 space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="edit-book-title">{t('overview.fieldTitle')}</Label>
                <Input
                  id="edit-book-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-book-subtitle">{t('overview.fieldSubtitle')}</Label>
                <Input
                  id="edit-book-subtitle"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-book-author">{t('overview.fieldAuthor')}</Label>
                  <Input
                    id="edit-book-author"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-book-target">{t('overview.fieldTargetWords')}</Label>
                  <Input
                    id="edit-book-target"
                    type="number"
                    min={0}
                    step={1000}
                    value={targetWords}
                    onChange={(e) => setTargetWords(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>{t('overview.fieldBookKind')}</Label>
                <Select
                  value={bookKind}
                  onValueChange={(v) => setBookKind(v as BookKind)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fiction">{t('overview.bookKindFiction')}</SelectItem>
                    <SelectItem value="nonfiction">{t('overview.bookKindNonfiction')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('overview.fieldPageTemplate')}</Label>
                <Select
                  value={pageTemplate}
                  onValueChange={(v) => setPageTemplate(v as PageTemplateId)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(PAGE_TEMPLATES).map((tpl) => (
                      <SelectItem key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-book-desc">{t('overview.fieldSynopsis')}</Label>
                <Textarea
                  id="edit-book-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2 border-t pt-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-book-lang">{t('overview.fieldLanguage')}</Label>
                    <Input
                      id="edit-book-lang"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      placeholder="pt-BR"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>{t('overview.fieldTranslations')}</Label>
                  <p className="text-muted-foreground text-xs">
                    {t('overview.fieldTranslationsHint')}
                  </p>
                  {translations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {translations.map((tr) => (
                        <Badge key={tr.code} variant="secondary" className="gap-1.5 pr-1">
                          <span>
                            {tr.label} ({tr.code})
                            {tr.title ? ` — ${tr.title}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTranslation(tr.code)}
                            className="hover:text-destructive px-1 text-xs cursor-pointer"
                            title={t('common.delete')}
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="grid gap-2 pt-1 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
                    <Input
                      value={newLangCode}
                      onChange={(e) => setNewLangCode(e.target.value)}
                      placeholder={t('overview.translationCodePh')}
                    />
                    <Input
                      value={newLangLabel}
                      onChange={(e) => setNewLangLabel(e.target.value)}
                      placeholder={t('overview.translationLabelPh')}
                    />
                    <Input
                      value={newLangTitle}
                      onChange={(e) => setNewLangTitle(e.target.value)}
                      placeholder={t('overview.translationTitlePh')}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddTranslation}
                      disabled={!newLangCode.trim() || !newLangLabel.trim()}
                    >
                      {t('overview.addTranslation')}
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="images" className="mt-4">
              <BookImageStyleSettings
                value={imageStyle}
                onChange={setImageStyle}
                previewImageUrl={sampleBookImageUrl}
              />
            </TabsContent>

            <TabsContent value="agents" className="mt-4 space-y-3.5">
              {AGENT_CONTEXT_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label htmlFor={`agent-ctx-${field.key}`}>{t(field.labelKey)}</Label>
                  <Textarea
                    id={`agent-ctx-${field.key}`}
                    rows={field.rows}
                    value={agentContext[field.key] || ''}
                    onChange={(e) => updateAgentField(field.key, e.target.value)}
                    placeholder={t(field.placeholderKey)}
                  />
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </form>
      </AppDialog>

      <CharacterDossierDialog
        open={Boolean(dossierCharacter)}
        onOpenChange={(next) => !next && setDossierCharacter(null)}
        bookId={meta.id}
        character={dossierCharacter}
      />
    </ScrollArea>
  )
}
