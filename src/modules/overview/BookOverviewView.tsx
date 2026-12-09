import { useState } from 'react'
import { BookOpen, Bookmark, Eye, FileDown, FileText, FolderOpen, Globe, Image as ImageIcon, Settings2, Sparkles, Users } from 'lucide-react'
import {
  AppSectionHeader,
  AppStatCard,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Progress,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import { buildCharacterMap } from '@/lib/character-detector'
import { getChapterSectionGroup } from '@/lib/editorial-sections'
import { parseImageBlock, resolveBookAssetUrl } from '@/lib/markdown-utils'
import {
  CHAPTER_STATUS_META,
  countWords,
  estimateReadingMinutes,
  formatNumber,
} from '@/lib/text-metrics'
import { CoverConfigDialog } from '@/modules/editor/CoverConfigDialog'
import { CharacterDossierDialog } from '@/modules/inspector/CharacterDossierDialog'
import { BookKnowledgeSection } from './BookKnowledgeSection'
import {
  AGENT_CONTEXT_FIELDS,
  BookSettingsDialog,
  type BookSettingsTab,
} from './BookSettingsDialog'
import { ExportWebReaderDialog } from './ExportWebReaderDialog'
import type {
  BookBundle,
  BookMeta,
  CharacterProfile,
} from '@/types/book'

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
  const bookKind = resolveBookKind(meta)
  const kindLabels = getBookKindLabels(bookKind, t)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [coverConfigOpen, setCoverConfigOpen] = useState(false)
  const [exportReaderOpen, setExportReaderOpen] = useState(false)
  const [dossierCharacter, setDossierCharacter] = useState<CharacterProfile | null>(null)
  const [settingsTab, setSettingsTab] = useState<BookSettingsTab>('general')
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

  function openSettings(tab: BookSettingsTab = 'general') {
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

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-5xl space-y-8 p-6 md:p-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl font-semibold tracking-tight">{meta.title}</h1>
              {meta.subtitle && <p className="text-muted-foreground mt-1 text-sm">{meta.subtitle}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setExportReaderOpen(true)}
              >
                <Globe className="size-4" />
                {t('overview.exportWebReader')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenPdfPreview}
              >
                <FileDown className="size-4" />
                {t('overview.exportPdf')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCoverConfigOpen(true)}>
                <ImageIcon className="size-4" />
                {t('editor.configureCover')}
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
            label={bookKind === 'nonfiction' ? kindLabels.castNav : t('overview.statCharacters')}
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
                  <p className="text-muted-foreground text-sm">
                    {bookKind === 'nonfiction'
                      ? 'Nenhum conceito, prática ou estudo de caso cadastrado ainda.'
                      : t('overview.charactersEmpty')}
                  </p>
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

      <CoverConfigDialog
        open={coverConfigOpen}
        onOpenChange={setCoverConfigOpen}
        bookMeta={meta}
        onSave={(coverConfig) => onUpdateMeta({ ...meta, coverConfig })}
      />

      <BookSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialTab={settingsTab}
        meta={meta}
        sampleBookImageUrl={sampleBookImageUrl}
        onSave={onUpdateMeta}
      />

      <ExportWebReaderDialog
        open={exportReaderOpen}
        onOpenChange={setExportReaderOpen}
        bookId={meta.id}
        bookTitle={meta.title}
      />

      <CharacterDossierDialog
        open={Boolean(dossierCharacter)}
        onOpenChange={(next) => !next && setDossierCharacter(null)}
        bookId={meta.id}
        character={dossierCharacter}
      />
    </ScrollArea>
  )
}
