import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Globe,
  Layers,
  PenTool,
  Sparkles,
  Terminal,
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
      previewItems: [
        { title: '01 · Capa & Pré-textuais', meta: 'A5' },
        { title: '04 · Introdução — A Arte Perdida', meta: '342 palavras' },
        { title: '09 · Cap. 1 — O Festival das Luzes', meta: 'Aria, Cadenza · Café das Folhas' },
        { title: '11 · Cap. 3 — O Teatro dos Sussurros', meta: 'Sylas, Eco, Cadenza, Nilo' },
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
      previewItems: [
        { title: 'imageStyleGuide', meta: 'Tecno-Antigo · Pintura Editorial & Nanquim Sépia' },
        { title: 'Cap. 1 — Aria & Cadenza', meta: '3:4 · Café das Folhas' },
        { title: 'Cap. 3 — Teatro dos Sussurros', meta: '6 chars + local-03-teatro-sussurros.jpg' },
        { title: 'Capa — Nilo diante de Nexália', meta: 'capa-nilo-nexalia.jpg' },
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
      previewItems: [
        { title: 'A5', meta: '14,8 × 21,0 cm' },
        { title: 'Tipografia', meta: '15px · Entrelinha 1.38' },
        { title: 'Capa', meta: 'imagem-topo' },
        { title: 'Pré-textuais', meta: 'Paginação limpa' },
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
      previewItems: [
        {
          title: `${t('viewer.themePaper')} · ${t('viewer.themeSepia')} · ${t('viewer.themeNight')}`,
          meta: '14px–24px',
        },
        { title: t('viewer.toc'), meta: 'localStorage' },
        { title: 'Idiomas do texto', meta: 'PT-BR · EN' },
        { title: 'Rota', meta: '?story=a-arte-da-escuta' },
      ],
    },
  ]

  const deploySteps = [
    {
      step: '01',
      title: t('home.step1Title'),
      description: t('home.step1Desc'),
      code: 'git clone <repo-url> && cd ghost-writer',
    },
    {
      step: '02',
      title: t('home.step2Title'),
      description: t('home.step2Desc'),
      code: 'pnpm install',
    },
    {
      step: '03',
      title: t('home.step3Title'),
      description: t('home.step3Desc'),
      code: 'pnpm start',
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
            <a href="#publicar" className="hover:text-foreground transition-colors">
              {t('home.navPublish')}
            </a>
            <a href="#historia-exemplo" className="hover:text-foreground transition-colors">
              {t('home.navExample')}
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
          {/* HERO — EDITORIAL STATEMENT + AUTHENTIC PRODUCT CANVAS */}
          <section className="space-y-12">
            <div className="mx-auto flex max-w-3xl flex-col items-center space-y-6 text-center">
              <div className="inline-flex items-center gap-3">
                <img
                  src="./gw-logo.jpg"
                  alt="GW — Ghost Writer"
                  className="size-11 rounded-xl border border-border/70 object-cover shadow-xs"
                />
                <div className="text-left leading-tight">
                  <p className="font-serif text-base font-semibold tracking-tight">GW</p>
                  <p className="text-muted-foreground text-xs">{t('home.whyGwNote')}</p>
                </div>
              </div>

              <h1 className="font-serif text-[clamp(2.25rem,5vw,3.9rem)] leading-[1.06] font-semibold tracking-tight text-balance">
                {t('home.heroTitle')}
              </h1>

              <p className="text-muted-foreground max-w-2xl text-base leading-relaxed text-pretty sm:text-lg">
                {t('home.heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {featuredStory && (
                  <Button
                    size="lg"
                    className="h-11 px-7 shadow-sm"
                    onClick={() => onOpenStory(featuredStory.id)}
                  >
                    <BookOpen className="size-4" />
                    {t('home.heroCtaPrimary')}
                    <ArrowRight className="size-4" />
                  </Button>
                )}
                <Button variant="ghost" size="lg" className="h-11 px-5" onClick={onOpenStudio}>
                  <PenTool className="size-4" />
                  {t('home.openStudioLocal')}
                </Button>
              </div>

              <p className="text-muted-foreground text-xs">
                {t('home.heroMicroNote')}
              </p>
            </div>

            {/* AUTHENTIC PRODUCT CANVAS (1PX EDITORIAL RULE GRID) */}
            <div className="editorial-sheet bg-card/70 overflow-hidden rounded-2xl border">
              <div className="grid divide-y md:grid-cols-[0.95fr_1.05fr] md:divide-x md:divide-y-0">
                <div className="space-y-4 p-6 sm:p-8">
                  <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                    {t('home.canvasLeftTitle')}
                  </p>
                  <div className="space-y-2.5">
                    <div className="bg-background rounded-lg border px-3.5 py-2.5">
                      <p className="font-serif text-sm font-semibold">{t('home.canvasItem1Title')}</p>
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {t('home.canvasItem1Desc')}
                      </p>
                    </div>
                    <div className="bg-background rounded-lg border px-3.5 py-2.5">
                      <p className="font-serif text-sm font-semibold">{t('home.canvasItem2Title')}</p>
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {t('home.canvasItem2Desc')}
                      </p>
                    </div>
                    <div className="bg-background rounded-lg border px-3.5 py-2.5">
                      <p className="font-serif text-sm font-semibold">{t('home.canvasItem3Title')}</p>
                      <p className="text-muted-foreground mt-0.5 text-xs">
                        {t('home.canvasItem3Desc')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-muted/20 flex flex-col justify-between gap-5 p-6 sm:p-8">
                  <div className="flex items-start gap-5">
                    {featuredStory?.coverImage && (
                      <img
                        src={resolvePublishedAssetUrl(featuredStory.id, featuredStory.coverImage)}
                        alt={featuredStory.title}
                        className="aspect-[3/4] w-24 shrink-0 rounded-lg border object-cover shadow-sm sm:w-28"
                      />
                    )}
                    <div className="space-y-2">
                      <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                        {t('home.pillarEditorialBadge')}
                      </p>
                      <p className="font-serif text-lg leading-relaxed italic">
                        &ldquo;Num mundo onde as conversas muitas vezes se transformam em uma
                        cacofonia de ruído, a preciosa arte de escutar torna-se rara...&rdquo;
                      </p>
                    </div>
                  </div>
                  <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                    <span>
                      {featuredStory
                        ? `${featuredStory.chapterCount} ${t('common.sections')} · ${formatNumber(featuredStory.totalWords)} ${t('common.words')}`
                        : 'A5 · 14,8 × 21 cm'}
                    </span>
                    <span className="font-mono">PT-BR · EN</span>
                  </div>
                </div>
              </div>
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
              <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 md:grid-cols-4">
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

          {/* COMO RODAR */}
          <section id="publicar" className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
                {t('home.publishTitle')}
              </h2>
              <p className="text-muted-foreground text-sm md:text-base">
                {t('home.publishSubtitle')}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {deploySteps.map((item) => (
                <Card key={item.step} className="editorial-sheet">
                  <CardContent className="flex h-full flex-col justify-between space-y-5 p-6">
                    <div className="space-y-2.5">
                      <span className="text-primary font-mono text-xs font-semibold">
                        {t('home.stepLabel', { step: item.step })}
                      </span>
                      <h3 className="font-serif text-xl font-semibold">{item.title}</h3>
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <div className="bg-muted/60 flex items-center gap-2 rounded-md border px-3 py-2 font-mono text-xs">
                      <Terminal className="text-muted-foreground size-3.5 shrink-0" />
                      <span className="truncate">{item.code}</span>
                    </div>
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

              <div className="grid gap-6 md:grid-cols-2">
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
          <section className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
                {t('home.roadmapTitle')}
              </h2>
              <p className="text-muted-foreground text-sm md:text-base">
                {t('home.roadmapSubtitle')}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {[
                { num: '01', title: t('home.roadmap1Title'), desc: t('home.roadmap1Desc') },
                { num: '02', title: t('home.roadmap2Title'), desc: t('home.roadmap2Desc') },
                { num: '03', title: t('home.roadmap3Title'), desc: t('home.roadmap3Desc') },
              ].map((step) => (
                <Card key={step.num} className="editorial-sheet">
                  <CardContent className="space-y-2.5 p-6">
                    <span className="text-primary font-mono text-xs font-semibold">
                      {step.num}
                    </span>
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
