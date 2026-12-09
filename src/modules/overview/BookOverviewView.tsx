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
import { buildCharacterMap } from '@/lib/character-detector'
import {
  CHAPTER_STATUS_META,
  countWords,
  estimateReadingMinutes,
  formatNumber,
} from '@/lib/text-metrics'
import { DEFAULT_PAGE_TEMPLATE_ID, PAGE_TEMPLATES } from '@/modules/editorial/page-templates'
import { CharacterDossierDialog } from '@/modules/inspector/CharacterDossierDialog'
import { BookKnowledgeSection } from './BookKnowledgeSection'
import type {
  BookAgentContext,
  BookBundle,
  BookMeta,
  BookTranslationMeta,
  CharacterProfile,
  PageTemplateId,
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
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dossierCharacter, setDossierCharacter] = useState<CharacterProfile | null>(null)
  const [settingsTab, setSettingsTab] = useState<'general' | 'agents'>('general')
  const [title, setTitle] = useState(meta.title)
  const [subtitle, setSubtitle] = useState(meta.subtitle)
  const [author, setAuthor] = useState(meta.author)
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

  function openSettings(tab: 'general' | 'agents' = 'general') {
    setTitle(meta.title)
    setSubtitle(meta.subtitle)
    setAuthor(meta.author)
    setTargetWords(String(meta.targetWords || 0))
    setPageTemplate(meta.pageTemplate || DEFAULT_PAGE_TEMPLATE_ID)
    setDescription(meta.description)
    setLanguage(meta.language || 'pt-BR')
    setTranslations(meta.translations || [])
    setNewLangCode('')
    setNewLangLabel('')
    setNewLangTitle('')
    setAgentContext(meta.agentContext || {})
    setSettingsTab(tab)
    setSettingsOpen(true)
  }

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
      language: language.trim() || 'pt-BR',
      translations: translations.length > 0 ? translations : undefined,
      targetWords: Math.max(0, Number(targetWords) || 0),
      pageTemplate,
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
          <TabsList className="grid w-full grid-cols-4 sm:w-auto sm:inline-grid">
            <TabsTrigger value="story-map" className="gap-1.5">
              <BookOpen className="size-3.5" />
              {t('overview.tabStoryMap')}
            </TabsTrigger>
            <TabsTrigger value="agents" className="gap-1.5">
              <Sparkles className="size-3.5" />
              {t('overview.tabAgents')}
            </TabsTrigger>
            <TabsTrigger value="characters" className="gap-1.5">
              <Users className="size-3.5" />
              {t('overview.tabCharacters')}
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

                return (
                  <Card key={part.id} className="editorial-sheet">
                    <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                      <CardTitle className="font-serif text-lg font-semibold">
                        {part.title}
                      </CardTitle>
                      <span className="text-muted-foreground text-xs">
                        {t('overview.partSummary', {
                          count: partItems.length,
                          words: formatNumber(partWords),
                        })}
                      </span>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {partItems.map(({ chapter, words, marksCount }) => {
                        const status = CHAPTER_STATUS_META[chapter.status]
                        const widthPct = Math.max(3, Math.round((words / maxChapterWords) * 100))

                        return (
                          <button
                            key={chapter.id}
                            type="button"
                            onClick={() => onOpenChapter(chapter.id)}
                            className="hover:bg-accent/50 flex w-full flex-col gap-2 rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">{chapter.title}</span>
                                <Badge variant={status.badgeVariant}>{status.label}</Badge>
                              </div>
                              <div className="text-muted-foreground flex items-center gap-3 text-xs">
                                {marksCount > 0 && (
                                  <span>{t('overview.marksCount', { count: marksCount })}</span>
                                )}
                                <span className="text-foreground font-medium tabular-nums">
                                  {formatNumber(words)} {t('common.words')}
                                </span>
                              </div>
                            </div>
                            <Progress value={widthPct} className="h-1.5" />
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
                  title={t('overview.charactersTitle')}
                  subtitle={t('overview.charactersSubtitle')}
                />
              </CardHeader>
              <CardContent>
                {characterMap.length === 0 ? (
                  <p className="text-muted-foreground text-sm">{t('overview.charactersEmpty')}</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {characterMap.map(({ character, totalMentions, chapters }) => (
                      <div key={character.id} className="space-y-2.5 rounded-lg border p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: character.color }}
                            />
                            <span className="font-serif text-base font-semibold">
                              {character.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="outline">
                              {t('overview.citationsCount', { count: totalMentions })}
                            </Badge>
                            <button
                              type="button"
                              onClick={() => setDossierCharacter(character)}
                              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs transition-colors cursor-pointer"
                              title={t('inspector.viewFullDossier')}
                            >
                              <Eye className="size-3" />
                              {t('inspector.viewFullDossier')}
                            </button>
                          </div>
                        </div>
                        <p className="text-muted-foreground text-xs">{character.role}</p>
                        {chapters.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {chapters.map((ch) => (
                              <button
                                key={ch.chapterId}
                                type="button"
                                onClick={() => onOpenChapter(ch.chapterId)}
                                className="bg-secondary hover:bg-accent rounded px-2 py-0.5 text-xs transition-colors cursor-pointer"
                              >
                                {ch.chapterTitle.split('—')[0].trim()} ({ch.count})
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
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
            onValueChange={(v) => setSettingsTab(v as 'general' | 'agents')}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="general">{t('overview.settingsTabGeneral')}</TabsTrigger>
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
