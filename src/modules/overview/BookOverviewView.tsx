import {hasStudio} from '@/lib/manuscript'
import {Studio} from '../narrative/Studio'
import {BibliographyButton} from '../research/ResearchPanel'
import { sectionFrom, visibleSection, workArea, type BookSection } from '@/lib/writer-navigation'
import { CoauthorTools } from '@/modules/agent/CoauthorTools'
import { ReviewDesk } from '@/modules/review/ReviewDesk'
import { ClipboardCheck, ArrowLeft, GitBranch, ExternalLink } from 'lucide-react'
import { useBookProgress } from '@/lib/use-book-progress'
import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  BookOpen,
  ChevronDown,
  Cpu,
  FileDown,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Settings2,
  Sparkles,
  Users,
} from 'lucide-react'
import {
  AppSelect,
  AppPresenceMatrix,
  AppSectionHeader,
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
import { estimateReadingMinutes, formatNumber } from '@/lib/text-metrics'
import { CoverConfigDialog } from '@/modules/editor/CoverConfigDialog'
import { CharacterDossierDialog } from '@/modules/inspector/CharacterDossierDialog'
import { KnowledgeWorkspace } from '../research/KnowledgeWorkspace'
import { editorialContext } from '@/lib/editorial-context'
import { AGENT_CONTEXT_FIELDS } from './EditorialFields'
import { BookSettingsDialog, type BookSettingsTab } from './BookSettingsDialog'
import { ExportWebReaderDialog } from './ExportWebReaderDialog'
import { BookPacingSection } from './BookPacingSection'
import { StoryMapSection } from './StoryMapSection'
import { VectorAnalysisPanel } from './VectorAnalysisPanel'
import type { BookBundle, BookMeta, CharacterProfile } from '@/types/book'

export type OverviewTarget =
  | BookSection
  | { research?:string }
  | 'semantic-search'
  | 'cover'
  | 'reader'
  | 'general'
  | 'images'
  | 'layout'
  | 'taxonomy'

interface BookOverviewViewProps {
  section: BookSection
  changeSection: (section: BookSection) => void
  onRead: () => void
  onResume?: () => void
  onArea: (view: 'characters' | 'threads' | 'illustrations') => void
  onCatalog: (id: string) => void
  onIssues: (id?: string) => void
  agentBusy:boolean
  rememberScene?:(target:{book:string;id:string})=>void
  sceneTarget?:string
  gameFocus:(label:string)=>void
  ask: (prompt: string) => void
  beforeExport: () => Promise<boolean>
  target?: OverviewTarget
  onTargetHandled?: () => void
  bundle: BookBundle
  onOpenChapter: (chapterId: string) => void
  onUpdateMeta: (nextMeta: BookMeta) => Promise<void>
  onOpenPdfPreview: () => void
}

export function BookOverviewView({
  target,
  onTargetHandled,
  beforeExport,
  onIssues,
  ask,
  rememberScene,sceneTarget,gameFocus,agentBusy,
  section,
  changeSection,
  onResume,
  onRead,
  onArea,
  onCatalog,
  bundle,
  onOpenChapter,
  onUpdateMeta,
  onOpenPdfPreview,
}: BookOverviewViewProps) {
  const { t, locale } = useI18n()
  const { meta, characters, tags, chaptersContent } = bundle
  const context=editorialContext(meta.agentContext,bundle.collection?.agentContext)
  const bookKind = resolveBookKind(meta)
  const kindLabels = getBookKindLabels(bookKind, t)
  const en = locale === 'en'
  const [knowledgeView,setKnowledgeView]=useState('materials')
  const [focusResearch,setFocusResearch]=useState<string>()
  const [searchOpen, setSearchOpen] = useState(false)
  const series = section === 'series'
  const tab = series ? 'review' : visibleSection(section, bookKind === 'nonfiction', true)
  const setTab = (value: string) => changeSection(sectionFrom(value))
  const area = workArea(tab)
  useEffect(() => {
    if (!target) return
    if(typeof target==='object'){
      setFocusResearch(target.research)
      setKnowledgeView('research')
      changeSection('knowledge')
      onTargetHandled?.()
      return
    }
    switch (target) {
      case 'knowledge':setKnowledgeView('materials');changeSection('knowledge');break
      case 'semantic-search':
        setSearchOpen(true)
        changeSection('vectors')
        break
      case 'reader':
        setExportReaderOpen(true)
        break
      case 'cover':
        setCoverConfigOpen(true)
        break
      case 'layout':
      case 'general':
      case 'images':
      case 'taxonomy':
        openSettings(target)
        break
      default:
        changeSection(target)
    }
    onTargetHandled?.()
  }, [target, changeSection, onTargetHandled])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [coverConfigOpen, setCoverConfigOpen] = useState(false)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportReaderOpen, setExportReaderOpen] = useState(false)
  const [dossierCharacter, setDossierCharacter] = useState<CharacterProfile | null>(null)
  const [settingsTab, setSettingsTab] = useState<BookSettingsTab>('general')

  const {
    ordered: orderedChapters,
    bodyChapters,
    preChapters,
    postChapters,
  } = useMemo(() => partitionChapters(meta.chapters), [meta.chapters])
  const sideMatterCount = preChapters.length + postChapters.length

  const { totalWords, hasTarget, progress } = useBookProgress(meta, chaptersContent)

  const nonfictionTaxonomy = useMemo(
    () =>
      bookKind === 'nonfiction'
        ? resolveNonfictionTaxonomy(meta.nonfictionTaxonomy, characters)
        : undefined,
    [bookKind, meta.nonfictionTaxonomy, characters],
  )

  // The map includes front/back matter. Coverage and pacing measure the body only.
  const presenceChapters =
    tab === 'story-map' || tab === 'characters'
      ? orderedChapters
      : tab === 'vectors' || tab === 'pacing'
        ? bodyChapters
        : null
  const presenceRows = useMemo(() => {
    if (!presenceChapters) return []
    const map = buildCharacterMap(
      presenceChapters,
      chaptersContent,
      characters,
      tags.ignoredMentions || [],
    )
    return buildEntityPresenceRows(bodyChapters, map, bookKind)
  }, [presenceChapters, bodyChapters, chaptersContent, characters, tags.ignoredMentions, bookKind])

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

  const navigation = [
    { value: 'review', label: t('desk.title'), icon: ClipboardCheck },
    { value: 'story-map', label: t('desk.map'), icon: BookOpen },
    { value: 'pacing', label: t('desk.pacing'), icon: Activity },
    bookKind === 'fiction'
      ? { value: 'characters', label: t('desk.presence'), icon: Users }
      : { value: 'vectors', label: t('desk.coverage'), icon: Cpu },
    { value: 'agents', label: t('desk.agents'), icon: Sparkles },
    { value: 'knowledge', label: t('knowledge.tabLabel'), icon: FolderOpen },
  ].filter((item) => workArea(sectionFrom(item.value)) === area && (meta.format!=='interactive'||['agents','knowledge'].includes(item.value)))

  const settingsDialog=<BookSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} initialTab={settingsTab}
    meta={meta} shared={bundle.collection?.agentContext} existingEntities={characters} sampleBookImageUrl={sampleBookImageUrl} onSave={onUpdateMeta}/>
  if (section==='narrative') return <ScrollArea className="book-space h-full">
    <div className="mx-auto max-w-6xl min-w-0 px-3 pb-6 [overflow-wrap:anywhere] sm:px-6">
      <Studio rememberScene={rememberScene} sceneTarget={sceneTarget} openThreads={()=>onArea("threads")} openLayout={()=>openSettings('layout')} agentBusy={agentBusy} focus={gameFocus} key={meta.id} bundle={bundle} en={en} close={meta.format==='interactive'?undefined:()=>changeSection('story-map')} ask={ask}/>
      {settingsDialog}
    </div>
  </ScrollArea>
  return (
    <ScrollArea className="book-space h-full">
      <div className="studio-page mx-auto max-w-5xl space-y-8 p-6 md:p-8">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(String(value))}
          className="overview-tabs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-serif text-2xl font-semibold">
              {t(('desk.' + area) as 'desk.organize' | 'desk.revise' | 'desk.publish')}
            </h1>
            {hasStudio(meta)&&<Button size="sm" variant="outline" onClick={()=>changeSection('narrative')}>
              <GitBranch />{en?'Interactive fiction':'Ficção interativa'}
            </Button>}
            {onResume && (
              <Button variant="ghost" size="sm" onClick={onResume}>
                <ArrowLeft />
                {en ? 'Back to writing' : 'Voltar à escrita'}
              </Button>
            )}
          </div>
          {area === 'organize' && (
            <nav className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onArea('characters')}>
                <Users />
                {kindLabels.castNav} · {characters.length}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onArea('threads')}>
                <GitBranch />
                {kindLabels.threadsNav}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onArea('illustrations')}>
                <ImageIcon />
                {kindLabels.illustrationsNav}
              </Button>
              {bookKind === 'nonfiction' && (
                <Button size="sm" variant="ghost" onClick={() => openSettings('taxonomy')}>
                  {en ? 'Editorial structure' : 'Estrutura editorial'}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => openSettings('general')}>
                <Settings2 />
                {t('overview.configureBook')}
              </Button>
            </nav>
          )}
          {area !== 'publish' && (
            <div className="overview-picker">
              <AppSelect
                ariaLabel={t('sidebar.overview')}
                value={tab}
                onValueChange={setTab}
                options={navigation.map(({ value, label }) => ({ value, label }))}
              />
            </div>
          )}
          {area !== 'publish' && (
            <TabsList className="flex h-auto w-full flex-wrap">
              {navigation.map(({ value, label, icon: Icon }) => (
                <TabsTrigger key={value} value={value} className="gap-1.5">
                  <Icon className="size-4" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          )}
          <TabsContent value="publish" className="space-y-5">
            <div className="book-hero space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="font-serif text-3xl font-semibold tracking-tight">{meta.title}</h1>
                  {meta.subtitle && (
                    <p className="text-muted-foreground mt-1 text-sm">{meta.subtitle}</p>
                  )}
                  {meta.author && <p className="mt-2 font-serif text-lg italic">{meta.author}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Popover open={exportMenuOpen} onOpenChange={(next) => setExportMenuOpen(next)}>
                    <PopoverTrigger render={<Button variant="default" size="sm" className="gap-1.5" />}>
                      <FileDown className="size-4" />
                      <span>{locale === 'en' ? 'Export' : 'Exportar'}</span>
                      <ChevronDown className="size-3.5 opacity-80" />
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
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                <span>
                  <strong className="text-foreground font-medium">{formatNumber(totalWords)}</strong>{' '}
                  {t('common.words')}
                </span>
                <span>·</span>
                <span>{t('overview.statReadMin', { min: estimateReadingMinutes(totalWords) })}</span>
                <span>·</span>
                <span>
                  <strong className="text-foreground font-medium">{bodyChapters.length}</strong>{' '}
                  {locale === 'en' ? 'chapters' : 'capítulos'}
                  {sideMatterCount > 0 ? ` (+${sideMatterCount})` : ''}
                </span>
                <span>·</span>
                <span>
                  <strong className="text-foreground font-medium">{characters.length}</strong>{' '}
                  {bookKind === 'nonfiction'
                    ? kindLabels.castNav.toLowerCase()
                    : t('overview.statCharacters').toLowerCase()}
                </span>
                {tags.marks.length > 0 && (
                  <>
                    <span>·</span>
                    <span>
                      <strong className="text-foreground font-medium">{tags.marks.length}</strong>{' '}
                      {t('overview.statMarks').toLowerCase()}
                    </span>
                  </>
                )}
              </div>
              {hasTarget && (
                <div className="max-w-md space-y-1.5 pt-1">
                  <Progress value={progress} className="h-1.5" />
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
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="p-5">
                <h2 className="font-serif text-xl">
                  {en ? 'Prepare the edition' : 'Preparar a edição'}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => openSettings('layout')}>
                    {t('overview.settingsTabLayout')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openSettings('images')}>
                    {t('overview.settingsTabImages')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={onRead}>
                    <ExternalLink />
                    {t('app.openReader')}
                  </Button>
                </div>
              </Card>
              <Card className="p-5">
                <h2 className="font-serif text-xl">
                  {en ? 'Check before exporting' : 'Conferir antes de exportar'}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {en
                    ? 'Export saves a local file. It does not publish your book online.'
                    : 'A exportação salva arquivos locais. Seu livro continua privado até você compartilhar os arquivos.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setTab('review')}>
                    {t('desk.title')}
                  </Button>
                  <BibliographyButton bookId={meta.id}/>
                  <Button size="sm" onClick={onOpenPdfPreview}>
                    {en ? 'Preview PDF / Word' : 'Conferir PDF / Word'}
                  </Button>
                </div>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value="review">
            <ReviewDesk
              key={meta.id + String(series)}
              bookId={meta.id}
              kind={bookKind}
              initialScope={series ? 'collection' : 'book'}
              onScope={(scope) => changeSection(scope === 'collection' ? 'series' : 'review')}
              flush={beforeExport}
              onOpen={(id) =>
                meta.chapters.some((ch) => ch.id === id) ? onOpenChapter(id) : onIssues()
              }
              ask={ask}
              onResearch={()=>{setKnowledgeView('research');changeSection('knowledge')}}
              onIssues={onIssues}
            />
          </TabsContent>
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
                key={meta.id}
                searchOpen={searchOpen}
                setSearchOpen={setSearchOpen}
                bookId={meta.id}
                bodyChapters={bodyChapters}
                presenceRows={presenceRows}
                taxonomy={nonfictionTaxonomy}
                onOpenChapter={onOpenChapter}
                onInspectEntity={(entity) => onCatalog(entity.id)}
                ask={ask}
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
                <div className="mb-4">
                  <CoauthorTools bookId={meta.id} />
                </div>
                {AGENT_CONTEXT_FIELDS.every((f) => !context[f.key]) ? (
                  <p className="text-muted-foreground text-sm">{t('overview.agentsEmpty')}</p>
                ) : (
                  <div className="space-y-4">
                    {AGENT_CONTEXT_FIELDS.map((field) => {
                      const value = context[field.key]
                      if (!value) return null
                      return (
                        <div key={field.key} className="space-y-1.5 rounded-lg border bg-muted/15 p-4">
                          <p className="font-serif text-sm font-semibold">{bookKind==='nonfiction' && field.key==='worldRules'?(en?'Terms and methodology':'Terminologia e método'):t(field.labelKey)}
                            {!meta.agentContext?.[field.key]?.trim() && <span className="ml-2 text-xs font-normal text-muted-foreground">{en?'Collection':'Coleção'}</span>}</p>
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
                    collectionId={bundle.collection?.id}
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
            <KnowledgeWorkspace target={meta.id} view={knowledgeView}
              change={id => { setKnowledgeView(id); setFocusResearch(undefined) }}
              chapters={meta.chapters} ask={ask} onChapter={onOpenChapter} focus={focusResearch} />
          </TabsContent>
        </Tabs>
      </div>

      <CoverConfigDialog
        open={coverConfigOpen}
        onOpenChange={setCoverConfigOpen}
        bookMeta={meta}
        onSave={(coverConfig) => onUpdateMeta({ ...meta, coverConfig })}
      />

      {settingsDialog}
      <ExportWebReaderDialog
        beforeExport={beforeExport}
        bundle={bundle}
        open={exportReaderOpen}
        onOpenChange={setExportReaderOpen}
      />

      <CharacterDossierDialog
        collectionId={bundle.collection?.id}
        open={Boolean(dossierCharacter)}
        onOpenChange={(next) => !next && setDossierCharacter(null)}
        bookId={meta.id}
        character={dossierCharacter}
        onEdit={(entity) => onCatalog(entity.id)}
      />
    </ScrollArea>
  )
}
