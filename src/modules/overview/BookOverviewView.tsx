import { useState } from 'react'
import { BookOpen, Bookmark, FileDown, FileText, Settings2, Sparkles, Users } from 'lucide-react'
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
import { buildCharacterMap } from '@/lib/character-detector'
import {
  CHAPTER_STATUS_META,
  countWords,
  estimateReadingMinutes,
  formatNumber,
} from '@/lib/text-metrics'
import { DEFAULT_PAGE_TEMPLATE_ID, PAGE_TEMPLATES } from '@/modules/editorial/page-templates'
import type { BookAgentContext, BookBundle, BookMeta, PageTemplateId } from '@/types/book'

const AGENT_CONTEXT_FIELDS: Array<{
  key: keyof BookAgentContext
  label: string
  placeholder: string
  rows: number
}> = [
  {
    key: 'imageStyleGuide',
    label: 'Estilo de geração de imagens do livro',
    placeholder:
      'Ex.: Estética Tecno-Antigo, pintura digital com textura de aquarela/guache, iluminação quente âmbar e latão...',
    rows: 3,
  },
  {
    key: 'genreAndAudience',
    label: 'Gênero e público-alvo',
    placeholder: 'Ex.: Ficção filosófica / fábula iniciática para adultos e jovens adultos...',
    rows: 2,
  },
  {
    key: 'writingVoice',
    label: 'Voz narrativa e estilo de escrita',
    placeholder: 'Ex.: Primeira pessoa poética e sensorial, ritmo contemplativo, metáforas de som e silêncio...',
    rows: 3,
  },
  {
    key: 'worldRules',
    label: 'Regras do mundo e ambientação',
    placeholder: 'Ex.: Nexália no encontro de três rios, Guilda dos Escutadores, tecnologia acústica antiga...',
    rows: 3,
  },
  {
    key: 'editorialGuidelines',
    label: 'Diretrizes editoriais e restrições',
    placeholder: 'Ex.: Formato A5, evitar jargão corporativo explícito no texto literário...',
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
  const { meta, characters, tags, chaptersContent } = bundle
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'general' | 'agents'>('general')
  const [title, setTitle] = useState(meta.title)
  const [subtitle, setSubtitle] = useState(meta.subtitle)
  const [author, setAuthor] = useState(meta.author)
  const [targetWords, setTargetWords] = useState(String(meta.targetWords || 0))
  const [pageTemplate, setPageTemplate] = useState<PageTemplateId>(
    meta.pageTemplate || DEFAULT_PAGE_TEMPLATE_ID,
  )
  const [description, setDescription] = useState(meta.description)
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
    setAgentContext(meta.agentContext || {})
    setSettingsTab(tab)
    setSettingsOpen(true)
  }

  function updateAgentField(key: keyof BookAgentContext, value: string) {
    setAgentContext((prev) => ({ ...prev, [key]: value }))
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
                Exportar Livro (PDF)
              </Button>
              <Button variant="outline" size="sm" onClick={() => openSettings('general')}>
                <Settings2 className="size-4" />
                Configurar livro
              </Button>
            </div>
          </div>
          {hasTarget && (
            <div className="max-w-md space-y-1.5">
              <Progress value={progress} className="h-2" />
              <p className="text-muted-foreground text-xs">
                {progress}% da meta ({formatNumber(totalWords)} de {formatNumber(meta.targetWords)} palavras)
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AppStatCard
            label="Palavras escritas"
            value={formatNumber(totalWords)}
            hint={hasTarget ? `${progress}% da meta` : 'Sem meta definida'}
            icon={<FileText className="size-4" />}
          />
          <AppStatCard
            label="Capítulos"
            value={orderedChapters.length}
            hint={`~${estimateReadingMinutes(totalWords)} min de leitura`}
            icon={<BookOpen className="size-4" />}
          />
          <AppStatCard
            label="Personagens"
            value={characters.length}
            hint={`${characterMap.filter((c) => c.totalMentions > 0).length} citados no texto`}
            icon={<Users className="size-4" />}
          />
          <AppStatCard
            label="Trechos marcados"
            value={tags.marks.length}
            hint={`${tags.categories.length} categorias ativas`}
            icon={<Bookmark className="size-4" />}
          />
        </div>

        <Card className="editorial-sheet">
          <CardHeader>
            <AppSectionHeader
              title="Mapa de Capítulos & Ritmo"
              subtitle="Clique em qualquer capítulo para abrir no editor"
            />
          </CardHeader>
          <CardContent className="space-y-3">
            {chapterStats.map(({ chapter, words, marksCount }) => {
              const status = CHAPTER_STATUS_META[chapter.status]
              const widthPct = Math.max(4, Math.round((words / maxChapterWords) * 100))

              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => onOpenChapter(chapter.id)}
                  className="hover:bg-accent/50 flex w-full flex-col gap-2 rounded-lg border p-3.5 text-left transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{chapter.title}</span>
                      <Badge variant={status.badgeVariant}>{status.label}</Badge>
                    </div>
                    <div className="text-muted-foreground flex items-center gap-3 text-xs">
                      {marksCount > 0 && <span>{marksCount} marcações</span>}
                      <span className="text-foreground font-medium">
                        {formatNumber(words)} palavras
                      </span>
                    </div>
                  </div>
                  <Progress value={widthPct} className="h-1.5" />
                </button>
              )
            })}
          </CardContent>
        </Card>

        <Card className="editorial-sheet">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="text-primary size-4" />
              <CardTitle className="text-base">Declarações Gerais (Contexto para Agentes)</CardTitle>
            </div>
            <Button variant="outline" size="sm" onClick={() => openSettings('agents')}>
              Editar declarações
            </Button>
          </CardHeader>
          <CardContent>
            {AGENT_CONTEXT_FIELDS.every((f) => !meta.agentContext?.[f.key]?.trim()) ? (
              <p className="text-muted-foreground text-xs">
                Nenhuma declaração geral definida ainda. Configure o estilo visual de imagens, voz
                narrativa e regras do mundo para orientar agentes que trabalharem neste livro.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {AGENT_CONTEXT_FIELDS.map((field) => {
                  const value = meta.agentContext?.[field.key]?.trim()
                  if (!value) return null
                  return (
                    <div
                      key={field.key}
                      className="space-y-1 rounded-lg border p-3.5"
                    >
                      <p className="text-xs font-medium">{field.label}</p>
                      <p className="text-muted-foreground text-xs leading-relaxed whitespace-pre-line">
                        {value}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="editorial-sheet">
          <CardHeader>
            <CardTitle className="text-base">Presença de Personagens no Livro</CardTitle>
          </CardHeader>
          <CardContent>
            {characterMap.length === 0 ? (
              <p className="text-muted-foreground text-xs">Nenhum personagem cadastrado ainda.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {characterMap.map(({ character, totalMentions, chapters }) => (
                  <div key={character.id} className="space-y-2 rounded-lg border p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: character.color }}
                        />
                        <span className="text-sm font-medium">{character.name}</span>
                      </div>
                      <Badge variant="outline">{totalMentions} citações</Badge>
                    </div>
                    <p className="text-muted-foreground text-xs">{character.role}</p>
                    {chapters.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {chapters.map((ch) => (
                          <button
                            key={ch.chapterId}
                            type="button"
                            onClick={() => onOpenChapter(ch.chapterId)}
                            className="bg-secondary hover:bg-accent rounded px-1.5 py-0.5 text-xs cursor-pointer"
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
      </div>

      <AppDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="Configurações do Livro"
        description="Ajuste dados gerais do livro e declarações de estilo usadas por agentes."
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="book-settings-form" disabled={!title.trim()}>
              Salvar alterações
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
              <TabsTrigger value="general">Dados do Livro</TabsTrigger>
              <TabsTrigger value="agents">Declarações & Estilo (Agentes)</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="mt-4 space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="edit-book-title">Título</Label>
                <Input
                  id="edit-book-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-book-subtitle">Subtítulo</Label>
                <Input
                  id="edit-book-subtitle"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-book-author">Autor</Label>
                  <Input
                    id="edit-book-author"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-book-target">Meta de palavras</Label>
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
                <Label>Template de Página (Prévia & PDF)</Label>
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
                <Label htmlFor="edit-book-desc">Sinopse / Premissa</Label>
                <Textarea
                  id="edit-book-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </TabsContent>

            <TabsContent value="agents" className="mt-4 space-y-3.5">
              {AGENT_CONTEXT_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label htmlFor={`agent-ctx-${field.key}`}>{field.label}</Label>
                  <Textarea
                    id={`agent-ctx-${field.key}`}
                    rows={field.rows}
                    value={agentContext[field.key] || ''}
                    onChange={(e) => updateAgentField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                  />
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </form>
      </AppDialog>
    </ScrollArea>
  )
}
