import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileDown,
  Globe,
  History,
  Layers,
  PenTool,
  Sparkles,
} from 'lucide-react'
import {
  AppThemeToggle,
  Badge,
  BrandLogo,
  Button,
  Card,
  CardContent,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components'
import type { ThemeMode } from '@/hooks/use-theme'
import { AppLanguageToggle, useI18n } from '@/i18n'
import {
  fetchPublishedCatalog,
  type PublishedCatalogItem,
  resolvePublishedAssetUrl,
} from '@/lib/published-stories'
import { formatNumber } from '@/lib/text-metrics'

interface PublicHomeViewProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onOpenStory: (storyId: string) => void
  onOpenStudio: () => void
}

const GITHUB_REPO_URL = 'https://github.com/colabcolibri/ghost-writer'
const CREATOR_SITE_URL = 'https://sergioluciano.com'

export function PublicHomeView({
  theme,
  onToggleTheme,
  onOpenStory,
  onOpenStudio,
}: PublicHomeViewProps) {
  const { t, locale } = useI18n()
  const [catalog, setCatalog] = useState<PublishedCatalogItem[]>([])

  useEffect(() => {
    void fetchPublishedCatalog().then(setCatalog)
  }, [])

  const featuredStory =
    catalog.find((s) => s.id === 'a-arte-da-escuta') || catalog[0] || null

  const pillars = [
    {
      id: 'writing',
      label: t('home.pillarWritingLabel'),
      icon: PenTool,
      badge: t('home.pillarWritingBadge'),
      title: t('home.pillarWritingTitle'),
      description: t('home.pillarWritingDesc'),
      bullets: [t('home.pillarWritingB1'), t('home.pillarWritingB2'), t('home.pillarWritingB3')],
      previewLabel: t('home.pillarWritingPreviewLabel'),
      previewItems:
        locale === 'en'
          ? [
              { title: 'Front, Body & Backmatter', meta: 'Fixed editorial sections + grouped Parts' },
              { title: 'Mapped Sequence Mode', meta: 'Continuous scroll across parts with scroll-spy' },
              { title: 'Character Tracking', meta: 'Automatic mentions mapped across scenes' },
              { title: 'Instant Search', meta: 'Jump to any passage across the whole book' },
            ]
          : [
              { title: 'Pré, Corpo & Pós-textual', meta: 'Seções fixas + Partes agrupadas no centro' },
              { title: 'Modo Mapeado em Sequência', meta: 'Rolagem contínua com scroll-spy no sumário' },
              { title: 'Elenco Mapeado', meta: 'Aparições detectadas automaticamente' },
              { title: 'Busca na Obra', meta: 'Encontre e salte para qualquer trecho' },
            ],
    },
    {
      id: 'agents',
      label: t('home.pillarAgentsLabel'),
      icon: Sparkles,
      badge: t('home.pillarAgentsBadge'),
      title: t('home.pillarAgentsTitle'),
      description: t('home.pillarAgentsDesc'),
      bullets: [t('home.pillarAgentsB1'), t('home.pillarAgentsB2'), t('home.pillarAgentsB3')],
      previewLabel: t('home.pillarAgentsPreviewLabel'),
      previewItems:
        locale === 'en'
          ? [
              { title: 'Genre & Narrative Voice', meta: 'Keeps tone consistent in every chapter' },
              { title: 'World Rules & Setting', meta: 'Locations, terms, and logic preserved' },
              { title: 'Visual & Art Direction', meta: 'Unified style and character references' },
              { title: 'Scene Briefings', meta: 'One-click context ready for any AI agent' },
            ]
          : [
              { title: 'Gênero & Voz Narrativa', meta: 'Mantém o tom firme do início ao fim' },
              { title: 'Regras do Mundo', meta: 'Lugares, termos e lógica sempre preservados' },
              { title: 'Guia Visual do Livro', meta: 'Estilo único e referências de personagens' },
              { title: 'Briefing por Cena', meta: 'Contexto completo pronto com 1 clique' },
            ],
    },
    {
      id: 'editorial',
      label: t('home.pillarEditorialLabel'),
      icon: FileDown,
      badge: t('home.pillarEditorialBadge'),
      title: t('home.pillarEditorialTitle'),
      description: t('home.pillarEditorialDesc'),
      bullets: [
        t('home.pillarEditorialB1'),
        t('home.pillarEditorialB2'),
        t('home.pillarEditorialB3'),
      ],
      previewLabel: t('home.pillarEditorialPreviewLabel'),
      previewItems:
        locale === 'en'
          ? [
              { title: 'A5 Book Format', meta: '14.8 × 21.0 cm ready for print or digital' },
              { title: 'Editorial Typography', meta: 'Customizable font size, spacing, and indent' },
              { title: 'Visual Cover Editor', meta: 'Multiple layouts with light or dark text' },
              { title: 'Clean Frontmatter', meta: 'Cover and acknowledgments without clutter' },
            ]
          : [
              { title: 'Formato Livro A5', meta: '14,8 × 21,0 cm pronto para ler ou imprimir' },
              { title: 'Tipografia Ajustável', meta: 'Fonte, entrelinha e recuo sob medida' },
              { title: 'Editor de Capa', meta: '4 composições com contraste claro ou escuro' },
              { title: 'Páginas Iniciais Limpas', meta: 'Capa e agradecimentos sem cabeçalhos extras' },
            ],
    },
    {
      id: 'viewer',
      label: t('home.pillarViewerLabel'),
      icon: Globe,
      badge: t('home.pillarViewerBadge'),
      title: t('home.pillarViewerTitle'),
      description: t('home.pillarViewerDesc'),
      bullets: [t('home.pillarViewerB1'), t('home.pillarViewerB2'), t('home.pillarViewerB3')],
      previewLabel: t('home.pillarViewerPreviewLabel'),
      previewItems:
        locale === 'en'
          ? [
              { title: 'Paper, Sepia & Night', meta: 'Three comfortable reading themes' },
              { title: 'Interactive Contents', meta: 'Jump cleanly between chapters anytime' },
              { title: 'Multiple Book Languages', meta: 'Switch story text independently from UI' },
              { title: 'Automatic Progress', meta: 'Picks up right where you left off' },
            ]
          : [
              { title: 'Papel, Sépia e Noturno', meta: 'Três modos confortáveis de leitura' },
              { title: 'Sumário Interativo', meta: 'Navegue entre seções a qualquer momento' },
              { title: 'Idiomas do Texto', meta: 'Troque o idioma da história sem mudar o menu' },
              { title: 'Progresso Contínuo', meta: 'Retoma exatamente do ponto em que parou' },
            ],
    },
    {
      id: 'mcp',
      label: t('home.pillarMcpLabel'),
      icon: Cpu,
      badge: t('home.pillarMcpBadge'),
      title: t('home.pillarMcpTitle'),
      description: t('home.pillarMcpDesc'),
      bullets: [t('home.pillarMcpB1'), t('home.pillarMcpB2'), t('home.pillarMcpB3')],
      previewLabel: t('home.pillarMcpPreviewLabel'),
      previewItems:
        locale === 'en'
          ? [
              { title: 'Collections & Tomes', meta: 'Sequential volumes with shared cast' },
              { title: 'Safe Book Promotion', meta: 'Convert any standalone book into Tome I' },
              { title: 'Surgical MCP Tools', meta: '25+ tools via HTTP (127.0.0.1:6010/mcp)' },
              { title: 'Visual Git Rollback', meta: 'Auto-snapshots & 1-click safe restore' },
            ]
          : [
              { title: 'Coleções & Tomos', meta: 'Livros em sequência com elenco compartilhado' },
              { title: 'Migração Segura', meta: 'Promova um livro avulso para Tomo I sem perder nada' },
              { title: 'Tools MCP Cirúrgicas', meta: '25+ tools via HTTP (127.0.0.1:6010/mcp)' },
              { title: 'Rollback Visual no Estúdio', meta: 'Snapshots automáticos com restauração segura' },
            ],
    },
  ]

  return (
    <div className="bg-background relative flex h-full flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,color-mix(in_oklab,var(--primary)_12%,transparent),transparent)]"
      />

      <header className="border-border/60 bg-background/85 sticky top-0 z-30 shrink-0 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <BrandLogo />

          <nav className="text-muted-foreground hidden items-center gap-6 text-xs font-medium md:flex">
            <a href="#pilares" className="hover:text-foreground transition-colors">
              {t('home.navResources')}
            </a>
            <a href="#historia-exemplo" className="hover:text-foreground transition-colors">
              {t('home.navExample')}
            </a>
            <a href="#roadmap" className="hover:text-foreground transition-colors">
              {t('home.roadmapTitle')}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild>
              <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
                {t('home.githubLabel')}
                <ExternalLink className="size-3" />
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={onOpenStudio}
            >
              {t('home.openStudio')}
            </Button>
            <AppLanguageToggle showLabel={false} />
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <main className="relative mx-auto max-w-6xl space-y-24 px-4 py-12 sm:px-6 md:py-20">
          {/* HERO — EDITORIAL PURO E LIMPO */}
          <section className="mx-auto flex max-w-3xl flex-col items-center space-y-6 pt-6 pb-4 text-center md:pt-12">
            <img
              src="./gw-logo.jpg"
              alt="GW — Ghost Writer"
              className="size-20 rounded-2xl border border-border/70 object-cover shadow-md sm:size-24"
            />

            <Badge variant="secondary" className="rounded-full px-3.5 py-1 text-xs font-medium">
              <Sparkles className="mr-1.5 size-3.5" />
              {t('home.heroBadge')}
            </Badge>

            <h1 className="font-serif text-[clamp(2.4rem,5.4vw,4.35rem)] leading-[1.05] font-medium tracking-tight text-balance">
              {t('home.heroTitle')}
            </h1>

            <p className="text-muted-foreground max-w-xl text-base leading-relaxed text-pretty sm:text-lg">
              {t('home.heroSubtitle')}
            </p>

            <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row">
              {featuredStory && (
                <Button
                  size="lg"
                  className="h-12 w-full rounded-full px-8 text-sm shadow-sm sm:w-auto"
                  onClick={() => onOpenStory(featuredStory.id)}
                >
                  <BookOpen className="size-4" />
                  {t('home.heroCtaPrimary')}
                  <ArrowRight className="size-4" />
                </Button>
              )}
              <Button
                variant="outline"
                size="lg"
                className="h-12 w-full rounded-full px-7 text-sm sm:w-auto"
                onClick={onOpenStudio}
              >
                <PenTool className="size-4" />
                {t('home.openStudioLocal')}
              </Button>
            </div>

            <p className="text-muted-foreground max-w-lg text-xs leading-relaxed">
              {t('home.heroMicroNote')}
            </p>

            <div className="grid w-full max-w-3xl grid-cols-2 gap-2.5 pt-4 sm:grid-cols-4">
              {[
                { icon: Cpu, label: t('home.heroStrip1') },
                { icon: Layers, label: t('home.heroStrip2') },
                { icon: History, label: t('home.heroStrip3') },
                { icon: FileDown, label: t('home.heroStrip4') },
              ].map((item) => {
                const StripIcon = item.icon
                return (
                  <div
                    key={item.label}
                    className="bg-card/70 border-border/70 flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium shadow-2xs"
                  >
                    <StripIcon className="text-primary size-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                )
              })}
            </div>
          </section>

          {/* PILARES */}
          <section id="pilares" className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
                {t('home.pillarsTitle')}
              </h2>
              <p className="text-muted-foreground text-sm md:text-base">
                {t('home.pillarsSubtitle')}
              </p>
            </div>

            <Tabs defaultValue="writing" className="space-y-6">
              <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 md:grid-cols-5">
                {pillars.map((pillar) => {
                  const Icon = pillar.icon
                  return (
                    <TabsTrigger
                      key={pillar.id}
                      value={pillar.id}
                      className="gap-2 py-2.5 text-xs sm:text-sm"
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{pillar.label}</span>
                    </TabsTrigger>
                  )
                })}
              </TabsList>

              {pillars.map((pillar) => {
                const Icon = pillar.icon
                return (
                  <TabsContent key={pillar.id} value={pillar.id}>
                    <Card className="editorial-sheet">
                      <CardContent className="grid gap-8 p-6 md:grid-cols-2 md:p-8">
                        <div className="space-y-5">
                          <div className="flex items-center gap-2">
                            <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
                              <Icon className="size-4.5" />
                            </div>
                            <Badge variant="secondary">{pillar.badge}</Badge>
                          </div>

                          <div className="space-y-2">
                            <h3 className="font-serif text-2xl font-semibold">{pillar.title}</h3>
                            <p className="text-muted-foreground text-sm leading-relaxed">
                              {pillar.description}
                            </p>
                          </div>

                          <ul className="space-y-2.5 pt-1">
                            {pillar.bullets.map((bullet) => (
                              <li key={bullet} className="flex items-start gap-2.5 text-sm">
                                <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-muted/25 flex flex-col justify-between space-y-4 rounded-xl border p-5">
                          <div className="flex items-center justify-between border-b pb-3">
                            <span className="text-xs font-semibold tracking-wider uppercase opacity-75">
                              {pillar.previewLabel}
                            </span>
                            <Layers className="text-muted-foreground size-4" />
                          </div>
                          <div className="space-y-2.5">
                            {pillar.previewItems.map((item) => (
                              <div
                                key={item.title}
                                className="bg-background flex flex-col gap-0.5 rounded-lg border px-3.5 py-2.5"
                              >
                                <span className="text-sm font-medium">{item.title}</span>
                                <span className="text-muted-foreground text-xs">{item.meta}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                )
              })}
            </Tabs>
          </section>

          {/* FLUXO DE TRABALHO */}
          <section className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <Badge variant="outline" className="text-xs">
                {t('home.workflowBadge')}
              </Badge>
              <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
                {t('home.workflowTitle')}
              </h2>
              <p className="text-muted-foreground text-sm md:text-base">
                {t('home.workflowSubtitle')}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {[
                { num: '01', title: t('home.workflow1Title'), desc: t('home.workflow1Desc') },
                { num: '02', title: t('home.workflow2Title'), desc: t('home.workflow2Desc') },
                { num: '03', title: t('home.workflow3Title'), desc: t('home.workflow3Desc') },
              ].map((step) => (
                <Card key={step.num} className="editorial-sheet">
                  <CardContent className="space-y-3 p-6">
                    <div className="bg-primary/10 text-primary inline-flex size-8 items-center justify-center rounded-lg font-mono text-xs font-semibold">
                      {step.num}
                    </div>
                    <h3 className="font-serif text-xl font-semibold">{step.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{step.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* HISTÓRIA DE EXEMPLO (ÚNICA VEZ NA PÁGINA) */}
          {catalog.length > 0 && (
            <section id="historia-exemplo" className="space-y-8">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
                  {t('home.catalogTitle')}
                </h2>
              </div>

              <div className={catalog.length === 1 ? 'max-w-3xl' : 'grid gap-6 md:grid-cols-2'}>
                {catalog.map((story) => {
                  const coverUrl = story.coverImage
                    ? resolvePublishedAssetUrl(story.id, story.coverImage)
                    : null
                  const localized = story.localizedMeta?.[locale]
                  const displayTitle = localized?.title || story.title
                  const displaySubtitle = localized?.subtitle || story.subtitle
                  const displayDescription = localized?.description || story.description
                  return (
                    <Card
                      key={story.id}
                      className="editorial-sheet group overflow-hidden transition-all hover:border-primary/40"
                    >
                      <CardContent className="flex flex-col gap-5 p-6 sm:flex-row">
                        {coverUrl && (
                          <img
                            src={coverUrl}
                            alt={displayTitle}
                            className="aspect-[3/4] w-full shrink-0 rounded-lg border object-cover shadow-sm sm:w-40"
                          />
                        )}
                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="secondary">{t('home.featuredBadge')}</Badge>
                              {story.author && (
                                <span className="text-muted-foreground text-xs">
                                  {t('common.byAuthor', { author: story.author })}
                                </span>
                              )}
                            </div>
                            <h3 className="font-serif text-2xl font-semibold">{displayTitle}</h3>
                            {displaySubtitle && (
                              <p className="text-muted-foreground font-serif text-sm italic">
                                {displaySubtitle}
                              </p>
                            )}
                            {displayDescription && (
                              <p className="text-muted-foreground line-clamp-3 text-xs leading-relaxed">
                                {displayDescription}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-3 border-t pt-3">
                            <span className="text-muted-foreground text-xs">
                              {story.chapterCount} {t('common.sections')} ·{' '}
                              {formatNumber(story.totalWords)} {t('common.words')}
                            </span>
                            <Button size="sm" onClick={() => onOpenStory(story.id)}>
                              {t('home.readFullStory')}
                              <ArrowRight className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </section>
          )}
          {/* PRÓXIMOS PASSOS (ROADMAP) */}
          <section id="roadmap" className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
                {t('home.roadmapTitle')}
              </h2>
              <p className="text-muted-foreground text-sm md:text-base">
                {t('home.roadmapSubtitle')}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {[
                { num: '01', live: true, title: t('home.roadmap1Title'), desc: t('home.roadmap1Desc') },
                { num: '02', live: true, title: t('home.roadmap2Title'), desc: t('home.roadmap2Desc') },
                { num: '03', live: true, title: t('home.roadmap3Title'), desc: t('home.roadmap3Desc') },
                { num: '04', live: false, title: t('home.roadmap4Title'), desc: t('home.roadmap4Desc') },
              ].map((step) => (
                <Card key={step.num} className="editorial-sheet">
                  <CardContent className="space-y-2.5 p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-primary font-mono text-xs font-semibold">
                        {step.num}
                      </span>
                      {step.live && (
                        <CheckCircle2 className="text-primary size-4 shrink-0" />
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-semibold">{step.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{step.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </main>

        <footer className="border-border/60 border-t py-8">
          <div className="text-muted-foreground mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs">
            <div className="flex items-center gap-3">
              <BrandLogo showWordmark={false} />
              <span>{t('home.footerLeft')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
              >
                {t('home.githubLabel')}
                <ExternalLink className="size-3" />
              </a>
              <span className="opacity-40">·</span>
              <span>
                {t('home.footerRight')}{' '}
                <a
                  href={CREATOR_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground font-medium underline-offset-4 hover:underline"
                >
                  {t('home.creatorName')}
                </a>
              </span>
            </div>
          </div>
        </footer>
      </ScrollArea>
    </div>
  )
}
