import { normalizeProfiles, profiles } from '@/lib/evaluation'
import { useEffect, useState } from 'react'
import { AlignLeft, BookOpen, Globe, Image as ImageIcon, Layers, Sparkles } from 'lucide-react'
import {
  AppConfirmDialog,
  AppDialog,
  Badge,
  Button,
  Input,
  Label,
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
import { BOOK_LANGUAGE_OPTIONS, findBookLanguageOption } from '@/lib/book-languages'
import { resolveBookKind } from '@/lib/book-kind'
import { resolveBookImageStyle } from '@/lib/image-filter-engine'
import {
  buildEditableNonfictionEntityTypes,
  type EditableNonfictionEntityType,
} from '@/lib/nonfiction-taxonomy'
import { DocumentLayoutSettingsForm } from '@ghost/ui/base'
import {
  BOOK_LAYOUT_FEATURES,
  DEFAULT_BOOK_DOCUMENT_LAYOUT,
  applyDocumentLayoutToBookLayout,
  bookLayoutToDocumentLayout,
} from '@/lib/book-layout'
import { BookImageStyleSettings } from '@/modules/editorial/BookImageStyleSettings'
import { NonfictionTaxonomySettings } from './NonfictionTaxonomySettings'
import { DEFAULT_PAGE_TEMPLATE_ID, PAGE_TEMPLATES } from '@/modules/editorial/page-templates'
import {
  DEFAULT_BOOK_LAYOUT,
  type BookAgentContext,
  type BookImageStyleConfig,
  type BookKind,
  type BookLayoutConfig,
  type BookMeta,
  type BookTranslationMeta,
  type PageTemplateId,
} from '@/types/book'

export type BookSettingsTab = 'general' | 'layout' | 'images' | 'agents' | 'taxonomy'

export const AGENT_CONTEXT_FIELDS: Array<{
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
  spanFull?: boolean
}> = [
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
    rows: 2,
  },
  {
    key: 'imageStyleGuide',
    labelKey: 'overview.fieldImageStyle',
    placeholderKey: 'overview.fieldImageStylePh',
    rows: 3,
    spanFull: true,
  },
  {
    key: 'worldRules',
    labelKey: 'overview.fieldWorld',
    placeholderKey: 'overview.fieldWorldPh',
    rows: 3,
    spanFull: true,
  },
  {
    key: 'editorialGuidelines',
    labelKey: 'overview.fieldEditorial',
    placeholderKey: 'overview.fieldEditorialPh',
    rows: 2,
    spanFull: true,
  },
]

interface BookSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab: BookSettingsTab
  meta: BookMeta
  existingEntities?: Array<{ entityKind?: string }>
  sampleBookImageUrl?: string | null
  onSave: (nextMeta: BookMeta) => Promise<void>
}

export function BookSettingsDialog({
  open,
  onOpenChange,
  initialTab,
  meta,
  existingEntities,
  sampleBookImageUrl,
  onSave,
}: BookSettingsDialogProps) {
  const { t, locale } = useI18n()
  const [tab, setTab] = useState<BookSettingsTab>(initialTab)
  const [title, setTitle] = useState(meta.title)
  const [subtitle, setSubtitle] = useState(meta.subtitle)
  const [author, setAuthor] = useState(meta.author)
  const [bookKind, setBookKind] = useState<BookKind>(resolveBookKind(meta))
  const [pendingBookKind, setPendingBookKind] = useState<BookKind | null>(null)
  const [targetWords, setTargetWords] = useState(String(meta.targetWords || 0))
  const [pageTemplate, setPageTemplate] = useState<PageTemplateId>(
    meta.pageTemplate || DEFAULT_PAGE_TEMPLATE_ID,
  )
  const [description, setDescription] = useState(meta.description)
  const [language, setLanguage] = useState(meta.language || 'pt-BR')
  const [translations, setTranslations] = useState<BookTranslationMeta[]>(meta.translations || [])
  const [newLangCode, setNewLangCode] = useState('')
  const [newLangTitle, setNewLangTitle] = useState('')
  const [agentContext, setAgentContext] = useState<BookAgentContext>(meta.agentContext || {})
  const [layoutConfig, setLayoutConfig] = useState<BookLayoutConfig>(() => ({
    ...DEFAULT_BOOK_LAYOUT,
    ...(meta.layoutConfig || {}),
  }))
  const [imageStyle, setImageStyle] = useState<BookImageStyleConfig>(() =>
    resolveBookImageStyle(meta.layoutConfig),
  )
  const [taxonomyTypes, setTaxonomyTypes] = useState<EditableNonfictionEntityType[]>(() =>
    buildEditableNonfictionEntityTypes(meta.nonfictionTaxonomy, existingEntities),
  )
  const [selectedProfiles, setProfiles] = useState(() => normalizeProfiles(meta.editorialProfiles))
  const [verificationCriteria, setVerificationCriteria] = useState<string[]>(
    meta.nonfictionTaxonomy?.verificationCriteria || [],
  )

  useEffect(() => {
    if (!open) return
    setTab(initialTab)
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
    setNewLangTitle('')
    setAgentContext(meta.agentContext || {})
    setLayoutConfig({
      ...DEFAULT_BOOK_LAYOUT,
      ...(meta.layoutConfig || {}),
    })
    setImageStyle(resolveBookImageStyle(meta.layoutConfig))
    setTaxonomyTypes(buildEditableNonfictionEntityTypes(meta.nonfictionTaxonomy, existingEntities))
    setProfiles(normalizeProfiles(meta.editorialProfiles))
    setVerificationCriteria(meta.nonfictionTaxonomy?.verificationCriteria || [])
  }, [open, initialTab, meta, existingEntities])

  function updateAgentField(key: keyof BookAgentContext, value: string) {
    setAgentContext((prev) => ({ ...prev, [key]: value }))
  }

  const primaryLangOptions = findBookLanguageOption(language)
    ? BOOK_LANGUAGE_OPTIONS
    : [{ code: language, label: language }, ...BOOK_LANGUAGE_OPTIONS]

  const availableTranslationOptions = BOOK_LANGUAGE_OPTIONS.filter(
    (opt) =>
      opt.code.toLowerCase() !== language.toLowerCase() &&
      !translations.some((tr) => tr.code.toLowerCase() === opt.code.toLowerCase()),
  )

  function handleAddTranslation() {
    const code = newLangCode.trim()
    if (!code) return
    if (translations.some((tr) => tr.code.toLowerCase() === code.toLowerCase())) return
    const found = findBookLanguageOption(code)
    setTranslations((prev) => [
      ...prev,
      {
        code: found?.code || code,
        label: found?.label || code,
        title: newLangTitle.trim() || undefined,
      },
    ])
    setNewLangCode('')
    setNewLangTitle('')
  }

  function handleRemoveTranslation(code: string) {
    setTranslations((prev) => prev.filter((tr) => tr.code !== code))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    const cleanedAgentContext: BookAgentContext = {}
    for (const field of AGENT_CONTEXT_FIELDS) {
      const val = agentContext[field.key]?.trim()
      if (val) cleanedAgentContext[field.key] = val
    }
    await onSave({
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
        ...layoutConfig,
        imageStyle,
      },
      description: description.trim(),
      agentContext: Object.keys(cleanedAgentContext).length > 0 ? cleanedAgentContext : undefined,
      editorialProfiles: bookKind === 'nonfiction' ? selectedProfiles : undefined,
      nonfictionTaxonomy:
        bookKind === 'nonfiction'
          ? {
              entityTypes: taxonomyTypes.map((item) => ({
                id: item.id,
                label: item.label.trim() || item.id,
                ...(item.description?.trim() ? { description: item.description.trim() } : {}),
                ...(item.criteria?.trim() ? { criteria: item.criteria.trim() } : {}),
                enabled: item.enabled,
              })),
              ...(verificationCriteria.length > 0 ? { verificationCriteria } : {}),
            }
          : meta.nonfictionTaxonomy,
    })
    onOpenChange(false)
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('overview.settingsTitle')}
      description={t('overview.settingsDesc')}
      maxWidthClass="max-w-5xl"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="book-settings-form" disabled={!title.trim()}>
            {t('common.saveChanges')}
          </Button>
        </>
      }
    >
      <form id="book-settings-form" onSubmit={handleSubmit} className="space-y-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as BookSettingsTab)}>
          <TabsList className="settings-nav">
            <TabsTrigger value="general" className="gap-1.5 text-xs">
              <BookOpen className="size-3.5 shrink-0" />
              <span className="truncate">{t('overview.settingsTabGeneral')}</span>
            </TabsTrigger>
            <TabsTrigger value="layout" className="gap-1.5 text-xs">
              <AlignLeft className="size-3.5 shrink-0" />
              <span className="truncate">{t('overview.settingsTabLayout')}</span>
            </TabsTrigger>
            <TabsTrigger value="images" className="gap-1.5 text-xs">
              <ImageIcon className="size-3.5 shrink-0" />
              <span className="truncate">{t('overview.settingsTabImages')}</span>
            </TabsTrigger>
            <TabsTrigger value="agents" className="gap-1.5 text-xs">
              <Sparkles className="size-3.5 shrink-0" />
              <span className="truncate">{t('overview.settingsTabAgents')}</span>
            </TabsTrigger>
            {bookKind === 'nonfiction' && (
              <TabsTrigger value="taxonomy" className="gap-1.5 text-xs">
                <Layers className="size-3.5 shrink-0" />
                <span className="truncate">{locale === 'en' ? 'Taxonomy' : 'Estrutura'}</span>
              </TabsTrigger>
            )}
          </TabsList>

          <div className="mt-4">
            {/* TAB 1: General Book Info */}
            <TabsContent value="general" className="m-0 space-y-4">
              {/* Identity card */}
              <div className="bg-surface/40 space-y-3.5 rounded-xl border p-4">
                <p className="text-xs font-semibold tracking-wide uppercase opacity-75">
                  {t('overview.settingsSectionIdentity')}
                </p>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-book-title" className="text-xs">
                      {t('overview.fieldTitle')}
                    </Label>
                    <Input
                      id="edit-book-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-book-author" className="text-xs">
                      {t('overview.fieldAuthor')}
                    </Label>
                    <Input
                      id="edit-book-author"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-book-subtitle" className="text-xs">
                    {t('overview.fieldSubtitle')}
                  </Label>
                  <Input
                    id="edit-book-subtitle"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-book-desc" className="text-xs">
                    {t('overview.fieldSynopsis')}
                  </Label>
                  <Textarea
                    id="edit-book-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              {/* Format & Goal card */}
              <div className="bg-surface/40 space-y-3.5 rounded-xl border p-4">
                <p className="text-xs font-semibold tracking-wide uppercase opacity-75">
                  {t('overview.settingsSectionFormat')}
                </p>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('overview.fieldBookKind')}</Label>
                    <Select
                      value={bookKind}
                      onValueChange={(v) => {
                        const next = v as BookKind
                        if (next !== bookKind) setPendingBookKind(next)
                      }}
                    >
                      <SelectTrigger className="w-full [&>span]:truncate">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fiction">{t('overview.bookKindFiction')}</SelectItem>
                        <SelectItem value="nonfiction">{t('overview.bookKindNonfiction')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('overview.fieldPageTemplate')}</Label>
                    <Select
                      value={pageTemplate}
                      onValueChange={(v) => setPageTemplate(v as PageTemplateId)}
                    >
                      <SelectTrigger className="w-full [&>span]:truncate">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <div className="text-muted-foreground px-2 py-1 text-xs font-semibold tracking-wider uppercase">
                          {t('overview.bookKindFiction')}
                        </div>
                        {Object.values(PAGE_TEMPLATES)
                          .filter((tpl) => tpl.category === 'fiction')
                          .map((tpl) => (
                            <SelectItem key={tpl.id} value={tpl.id}>
                              {tpl.name}
                            </SelectItem>
                          ))}
                        <div className="text-muted-foreground mt-1 border-t px-2 pt-2 pb-1 text-xs font-semibold tracking-wider uppercase">
                          {t('overview.bookKindNonfiction')}
                        </div>
                        {Object.values(PAGE_TEMPLATES)
                          .filter((tpl) => tpl.category === 'nonfiction')
                          .map((tpl) => (
                            <SelectItem key={tpl.id} value={tpl.id}>
                              {tpl.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    {PAGE_TEMPLATES[pageTemplate]?.description && (
                      <p className="text-muted-foreground text-xs leading-snug">
                        {PAGE_TEMPLATES[pageTemplate].description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="edit-book-target" className="text-xs">
                      {t('overview.fieldTargetWords')}
                    </Label>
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
              </div>

              {/* Language & Translations card */}
              <div className="bg-surface/40 space-y-3.5 rounded-xl border p-4">
                <div className="flex items-center gap-1.5">
                  <Globe className="text-muted-foreground size-3.5" />
                  <p className="text-xs font-semibold tracking-wide uppercase opacity-75">
                    {t('overview.settingsSectionLanguages')}
                  </p>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('overview.fieldLanguage')}</Label>
                    <Select value={language} onValueChange={(v) => v !== null && setLanguage(v)}>
                      <SelectTrigger className="w-full [&>span]:truncate">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {primaryLangOptions.map((opt) => (
                          <SelectItem key={opt.code} value={opt.code}>
                            {opt.label} ({opt.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <p className="text-muted-foreground pb-2 text-xs leading-relaxed">
                      {t('overview.fieldTranslationsHint')}
                    </p>
                  </div>
                </div>

                {translations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {translations.map((tr) => (
                      <Badge key={tr.code} variant="secondary" className="gap-1.5 pr-1">
                        <span>
                          {tr.label} ({tr.code}){tr.title ? ` — ${tr.title}` : ''}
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

                <div className="grid gap-2 sm:grid-cols-[1.15fr_1.35fr_auto]">
                  <Select value={newLangCode} onValueChange={(v) => v !== null && setNewLangCode(v)}>
                    <SelectTrigger className="w-full [&>span]:truncate">
                      <SelectValue placeholder={t('overview.translationLabelPh')} />
                    </SelectTrigger>
                    <SelectContent>
                      {availableTranslationOptions.map((opt) => (
                        <SelectItem key={opt.code} value={opt.code}>
                          {opt.label} ({opt.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                    disabled={!newLangCode.trim()}
                  >
                    {t('overview.addTranslation')}
                  </Button>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: Typography & Paragraph Layout */}
            <TabsContent value="layout" className="m-0">
              <DocumentLayoutSettingsForm
                value={bookLayoutToDocumentLayout(layoutConfig)}
                onChange={(next) =>
                  setLayoutConfig((prev) => applyDocumentLayoutToBookLayout(next, prev))
                }
                features={meta.format === 'interactive'
                  ? { margins:false, alignmentAndHyphenation:false, editorialRules:false, imageStyle:false, paperColor:false }
                  : BOOK_LAYOUT_FEATURES}
                defaultValue={DEFAULT_BOOK_DOCUMENT_LAYOUT}
              />
              {meta.format === 'interactive' && (
                <div className="mt-4 space-y-3 rounded-xl border p-4 text-sm">
                  <p>{locale === 'en'
                    ? 'Applies to the A5 edition. Set paragraph spacing to zero for continuous prose with indented paragraphs.'
                    : 'Estes ajustes valem para o PDF A5. Para um miolo corrido, use 0 px entre parágrafos e mantenha o recuo da primeira linha.'}</p>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={layoutConfig.textAlign !== 'left'}
                      onChange={(e) => setLayoutConfig(prev=>({...prev,textAlign:e.target.checked?'justify':'left'}))}/>
                    {locale==='en'?'Justify paragraphs':'Justificar parágrafos'}
                  </label>
                </div>
              )}
            </TabsContent>

            {/* TAB 3: Editorial Image Style */}
            <TabsContent value="images" className="m-0">
              <BookImageStyleSettings
                value={imageStyle}
                onChange={setImageStyle}
                previewImageUrl={sampleBookImageUrl}
                paperColor={layoutConfig.paperColor}
              />
            </TabsContent>

            {/* TAB 4: AI Agents Editorial Context */}
            <TabsContent value="agents" className="m-0">
              <div className="bg-surface/40 space-y-4 rounded-xl border p-4">
                <p className="text-muted-foreground text-xs leading-relaxed">
                  {t('overview.settingsAgentsIntro')}
                </p>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {AGENT_CONTEXT_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className={`space-y-1.5 ${field.spanFull ? 'sm:col-span-2' : ''}`}
                    >
                      <Label htmlFor={`agent-ctx-${field.key}`} className="text-xs">
                        {t(field.labelKey)}
                      </Label>
                      <Textarea
                        id={`agent-ctx-${field.key}`}
                        rows={field.rows}
                        value={agentContext[field.key] || ''}
                        onChange={(e) => updateAgentField(field.key, e.target.value)}
                        placeholder={t(field.placeholderKey)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            {bookKind === 'nonfiction' && (
              <TabsContent value="taxonomy" className="m-0">
                <fieldset className="mb-5 space-y-2">
                  <legend className="font-medium">
                    {locale === 'en' ? 'Editorial profiles' : 'Perfis de avaliação'}
                  </legend>
                  <p className="text-sm text-muted-foreground">
                    {locale === 'en'
                      ? 'Combine profiles or leave empty for a general review.'
                      : 'Combine perfis ou deixe em branco para uma leitura geral.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {normalizeProfiles(Object.keys(profiles)).map((id) => {
                      const active = selectedProfiles.includes(id)
                      return (
                        <Button
                          key={id}
                          type="button"
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          aria-pressed={active}
                          onClick={() =>
                            setProfiles((prev) =>
                              active ? prev.filter((x) => x !== id) : [...prev, id],
                            )
                          }
                        >
                          {profiles[id][locale === 'en' ? 1 : 0]}
                        </Button>
                      )
                    })}
                  </div>
                </fieldset>
                <NonfictionTaxonomySettings
                  entityTypes={taxonomyTypes}
                  verificationCriteria={verificationCriteria}
                  isEn={locale === 'en'}
                  onChangeEntityTypes={setTaxonomyTypes}
                  onChangeVerificationCriteria={setVerificationCriteria}
                />
              </TabsContent>
            )}
          </div>
        </Tabs>
      </form>

      <AppConfirmDialog
        open={Boolean(pendingBookKind)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPendingBookKind(null)
        }}
        title={
          locale === 'en'
            ? `Switch work mode to ${pendingBookKind === 'nonfiction' ? 'Non-Fiction' : 'Fiction'}?`
            : `Alterar modo da obra para ${pendingBookKind === 'nonfiction' ? 'Não-Ficção' : 'Ficção'}?`
        }
        description={
          locale === 'en'
            ? 'This switches the editorial workspace, terminology, audits, and templates. Existing Fiction (characters.json) and Non-Fiction (concepts.json) files coexist safely and will NOT be overwritten or deleted.'
            : 'Isso altera os módulos editoriais, nomenclatura, auditorias e templates da interface. Os arquivos de Ficção (characters.json) e Não-Ficção (concepts.json) coexistem com segurança e NÃO serão sobrescritos nem apagados.'
        }
        confirmLabel={locale === 'en' ? 'Switch mode' : 'Alterar modo'}
        cancelLabel={t('common.cancel')}
        confirmMatchText={locale === 'en' ? 'confirm' : 'confirmo'}
        onConfirm={async () => {
          if (pendingBookKind) {
            setBookKind(pendingBookKind)
            setPendingBookKind(null)
          }
        }}
      />
    </AppDialog>
  )
}
