import { useMemo, useState } from 'react'
import { Activity, BookOpen, Bookmark, ChevronDown, Cpu, FileDown, FileText, FolderOpen, Globe, Image as ImageIcon, Settings2, Sparkles, Users } from 'lucide-react'
import {
  AppPresenceMatrix,
  AppSectionHeader,
  AppStatCard,
  Button,
  Card,
  CardContent,
  CardHeader,
  Popover,
  PopoverContent,
  PopoverTrigger,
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
import { buildEntityPresenceRows, partitionChapters } from '@/lib/editorial-metrics'
import { resolveNonfictionTaxonomy } from '@/lib/nonfiction-taxonomy'
import { parseImageBlock, resolveBookAssetUrl } from '@/lib/markdown-utils'
import {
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
import { BookPacingSection } from './BookPacingSection'
import { StoryMapSection } from './StoryMapSection'
import { VectorAnalysisPanel } from './VectorAnalysisPanel'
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
  const { t, locale } = useI18n()
  const { meta, characters, tags, chaptersContent } = bundle
  const bookKind = resolveBookKind(meta)
  const kindLabels = getBookKindLabels(bookKind, t)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [coverConfigOpen, setCoverConfigOpen] = useState(false)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportReaderOpen, setExportReaderOpen] = useState(false)
  const [dossierCharacter, setDossierCharacter] = useState<CharacterProfile | null>(null)
  const [settingsTab, setSettingsTab] = useState<BookSettingsTab>('general')

  const { ordered: orderedChapters, bodyChapters, preChapters, postChapters } = useMemo(
    () => partitionChapters(meta.chapters),
    [meta.chapters],
  )
  const sideMatterCount = preChapters.length + postChapters.length

  const totalWords = useMemo(
    () => orderedChapters.reduce((sum, ch) => sum + countWords(chaptersContent[ch.id] || ''), 0),
    [orderedChapters, chaptersContent],
  )
  const hasTarget = meta.targetWords > 0
  const progress = hasTarget
    ? Math.min(100, Math.round((totalWords / meta.targetWords) * 100))
    : 0

  const nonfictionTaxonomy = useMemo(
    () =>
      bookKind === 'nonfiction'
        ? resolveNonfictionTaxonomy(meta.nonfictionTaxonomy, characters)
        : undefined,
    [bookKind, meta.nonfictionTaxonomy, characters],
  )

  const presenceRows = useMemo(() => {
    const map = buildCharacterMap(
      orderedChapters,
      chaptersContent,
      characters,
      tags.ignoredMentions || [],
    )
    return buildEntityPresenceRows(bodyChapters, map, bookKind)
  }, [orderedChapters, bodyChapters, chaptersContent, characters, tags.ignoredMentions, bookKind])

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
              <Popover open={exportMenuOpen} onOpenChange={setExportMenuOpen}>
                <PopoverTrigger asChild>
                  <Button variant="default" size="sm" className="gap-1.5">
                    <FileDown className="size-4" />
                    <span>{locale === 'en' ? 'Export' : 'Exportar'}</span>
                    <ChevronDown className="size-3.5 opacity-80" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-60 space-y-1 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false)
                      onOpenPdfPreview()
                    }}
                    className="hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs font-medium transition-colors"
                  >
                    <FileDown className="text-primary size-3.5 shrink-0" />
                    <span>{t('overview.exportPdf')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false)
                      setExportReaderOpen(true)
                    }}
                    className="hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs transition-colors"
                  >
                    <Globe className="text-muted-foreground size-3.5 shrink-0" />
                    <span>{t('overview.exportWebReader')}</span>
                  </button>
                </PopoverContent>
              </Popover>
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
            value={bodyChapters.length}
            hint={
              sideMatterCount > 0
                ? `${t('overview.statReadMin', { min: estimateReadingMinutes(totalWords) })} · +${sideMatterCount} ${locale === 'en' ? 'front/back' : 'pré/pós'}`
                : t('overview.statReadMin', { min: estimateReadingMinutes(totalWords) })
            }
            icon={<BookOpen className="size-4" />}
          />
          <AppStatCard
            label={bookKind === 'nonfiction' ? kindLabels.castNav : t('overview.statCharacters')}
            value={characters.length}
            hint={t('overview.statCited', {
              count: presenceRows.filter((r) => r.bodyTotalMentions > 0).length,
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
            <TabsTrigger value="pacing" className="gap-1.5">
              <Activity className="size-3.5" />
              {bookKind === 'nonfiction'
                ? locale === 'en'
                  ? 'Pacing & Density'
                  : 'Ritmo & Densidade'
                : locale === 'en'
                  ? 'Narrative Pacing'
                  : 'Ritmo Narrativo'}
            </TabsTrigger>
            {bookKind === 'fiction' ? (
              <TabsTrigger value="characters" className="gap-1.5">
                <Users className="size-3.5" />
                {kindLabels.charactersTab}
              </TabsTrigger>
            ) : (
              <TabsTrigger value="vectors" className="gap-1.5">
                <Cpu className="size-3.5" />
                {locale === 'en' ? 'Coverage & Semantics' : 'Cobertura & Semântica'}
              </TabsTrigger>
            )}
            <TabsTrigger value="agents" className="gap-1.5">
              <Sparkles className="size-3.5" />
              {t('overview.tabAgents')}
            </TabsTrigger>
            <TabsTrigger value="knowledge" className="gap-1.5">
              <FolderOpen className="size-3.5" />
              {t('knowledge.tabLabel')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="story-map" className="space-y-6">
            <StoryMapSection
              meta={meta}
              bookKind={bookKind}
              orderedChapters={orderedChapters}
              chaptersContent={chaptersContent}
              tags={tags}
              presenceRows={presenceRows}
              onOpenChapter={onOpenChapter}
            />
          </TabsContent>

          <TabsContent value="pacing" className="space-y-6">
            <BookPacingSection
              bookKind={bookKind}
              bodyChapters={bodyChapters}
              chaptersContent={chaptersContent}
              presenceRows={presenceRows}
              onOpenChapter={onOpenChapter}
            />
          </TabsContent>

          {bookKind === 'nonfiction' && (
            <TabsContent value="vectors" className="space-y-6">
              <VectorAnalysisPanel
                bookId={meta.id}
                bodyChapters={bodyChapters}
                presenceRows={presenceRows}
                taxonomy={nonfictionTaxonomy}
                onOpenChapter={onOpenChapter}
                onInspectEntity={(entity) => setDossierCharacter(entity)}
              />
            </TabsContent>
          )}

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

          {bookKind === 'fiction' && (
            <TabsContent value="characters">
              <Card className="editorial-sheet">
                <CardHeader>
                  <AppSectionHeader
                    title={kindLabels.charactersTitle}
                    subtitle={kindLabels.charactersSubtitle}
                  />
                </CardHeader>
                <CardContent>
                  <AppPresenceMatrix
                    bookId={meta.id}
                    bookKind={bookKind}
                    chapters={orderedChapters}
                    totalBodyChapters={bodyChapters.length}
                    rows={presenceRows}
                    locale={locale}
                    showFilters
                    emptyMessage={t('overview.charactersEmpty')}
                    onOpenChapter={onOpenChapter}
                    onInspectEntity={(entity) => setDossierCharacter(entity)}
                  />
                </CardContent>
              </Card>
            </TabsContent>
          )}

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
        existingEntities={characters}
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
