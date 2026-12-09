import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Feather,
  PenTool,
} from 'lucide-react'
import {
  Badge,
  BrandLogo,
  Button,
  ScrollArea,
} from '@/components'
import { AppLanguageToggle, useI18n } from '@/i18n'
import {
  fetchPublishedCatalog,
  type PublishedCatalogItem,
  resolvePublishedAssetUrl,
} from '@/lib/published-stories'
import { formatNumber } from '@/lib/text-metrics'
import { HomeStudioShowcase } from '@/modules/home/HomeStudioShowcase'
import { getHomeTrackContent, type HomeTrack } from '@/modules/home/home-tracks'

interface PublicHomeViewProps {
  onOpenStory: (storyId: string) => void
  onOpenStudio: () => void
}

const GITHUB_REPO_URL = 'https://github.com/colabcolibri/ghost-writer'
const CREATOR_SITE_URL = 'https://sergioluciano.com'

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}`

export function PublicHomeView({
  onOpenStory,
  onOpenStudio,
}: PublicHomeViewProps) {
  const { t, locale } = useI18n()
  const [catalog, setCatalog] = useState<PublishedCatalogItem[]>([])
  const [copiedMcp, setCopiedMcp] = useState(false)
  const [track, setTrack] = useState<HomeTrack>('fiction')

  useEffect(() => {
    void fetchPublishedCatalog().then(setCatalog)
  }, [])

  const featuredStory =
    catalog.find((s) => s.id === 'a-arte-da-escuta') || catalog[0] || null
  const isEn = locale === 'en'
  const trackContent = getHomeTrackContent(track, isEn)
  const fictionMeta = getHomeTrackContent('fiction', isEn)
  const nonfictionMeta = getHomeTrackContent('nonfiction', isEn)

  function selectTrack(next: HomeTrack, scrollToAtelier = false) {
    setTrack(next)
    if (scrollToAtelier) {
      document.getElementById('atelie')?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  async function handleCopyMcpConfig() {
    try {
      await navigator.clipboard.writeText(MCP_CONFIG_SNIPPET)
      setCopiedMcp(true)
      window.setTimeout(() => setCopiedMcp(false), 2000)
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  return (
    <div className="dark bg-background text-foreground relative flex h-full flex-col overflow-hidden">
      {/* Subtle tactile paper grain + warm top light */}
      <div aria-hidden className="paper-grain pointer-events-none fixed inset-0 z-40" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(ellipse_65%_50%_at_72%_18%,color-mix(in_oklab,var(--primary)_13%,transparent),transparent_72%)]"
      />

      {/* Minimal Editorial Header */}
      <header className="border-border/50 bg-background/75 sticky top-0 z-30 shrink-0 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <BrandLogo />

          <nav className="text-muted-foreground hidden items-center gap-8 text-xs tracking-wider uppercase md:flex">
            <a href="#atelie" className="hover:text-foreground transition-colors">
              {t('home.studioSectionEyebrow')}
            </a>
            <a href="#galeria" className="hover:text-foreground transition-colors">
              {t('home.navResources')}
            </a>
            <a href="#mcp" className="hover:text-foreground transition-colors">
              MCP
            </a>
            <a href="#edicao" className="hover:text-foreground transition-colors">
              {t('home.navExample')}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground hidden text-xs sm:inline-flex"
              asChild
            >
              <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
                {t('home.githubLabel')}
                <ArrowUpRight className="size-3.5" />
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="hidden rounded-full px-4 text-xs sm:inline-flex"
              onClick={onOpenStudio}
            >
              {t('home.openStudio')}
            </Button>
            <AppLanguageToggle showLabel={false} />
          </div>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <main className="relative mx-auto max-w-6xl px-5 sm:px-8">
          {/* ACT I — ARTISTIC EDITORIAL HERO (SPACIOUS, SCULPTURAL, ZERO CLUTTER) */}
          <section className="grid min-h-[calc(100vh-5rem)] items-center gap-12 py-14 lg:grid-cols-12 lg:gap-10 lg:py-20">
            <div className="animate-gw-fade-up space-y-8 lg:col-span-7">
              <div className="flex items-center gap-3">
                <span className="bg-primary/60 h-px w-8" aria-hidden />
                <span className="text-muted-foreground text-xs font-medium tracking-[0.2em] uppercase">
                  {t('home.heroBadge')}
                </span>
              </div>

              <h1 className="font-serif text-[clamp(2.5rem,4.6vw,4.4rem)] leading-[1.02] font-normal tracking-[-0.025em]">
                <span className="block sm:whitespace-nowrap">{t('home.heroTitle')}</span>
                <span className="text-primary block italic sm:whitespace-nowrap">
                  {t('home.heroTitleAccent')}
                </span>
              </h1>

              <p className="text-muted-foreground max-w-md text-base leading-[1.7] text-pretty sm:text-lg">
                {t('home.heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {featuredStory && (
                  <Button
                    size="lg"
                    className="h-12 rounded-full px-7 text-sm shadow-md"
                    onClick={() => onOpenStory(featuredStory.id)}
                  >
                    <BookOpen className="size-4" />
                    {t('home.heroCtaPrimary')}
                    <ArrowRight className="size-4" />
                  </Button>
                )}
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="text-foreground/85 hover:text-primary group inline-flex cursor-pointer items-center gap-2 px-2 py-2 text-sm font-medium transition-colors"
                >
                  <PenTool className="size-4" />
                  <span className="underline-offset-6 group-hover:underline">
                    {t('home.openStudioLocal')}
                  </span>
                </button>
              </div>

              {/* Track invitation: Fiction vs Non-Fiction */}
              <div className="space-y-2.5 pt-4">
                <p className="text-muted-foreground text-xs font-medium tracking-[0.16em] uppercase">
                  {isEn ? 'Choose your path to explore' : 'Escolha sua trilha para explorar'}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { item: fictionMeta, icon: Feather },
                    { item: nonfictionMeta, icon: Compass },
                  ].map(({ item, icon: Icon }) => {
                    const active = track === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTrack(item.id, true)}
                        className={`group flex cursor-pointer flex-col gap-2 rounded-2xl border p-4 text-left transition-all ${
                          active
                            ? 'border-primary/60 bg-primary/8 shadow-sm'
                            : 'border-border/70 bg-card/55 hover:border-border hover:bg-card'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-serif text-base font-medium">
                            <Icon className={`size-4 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
                            {item.label}
                          </span>
                          <ArrowRight
                            className={`size-3.5 transition-transform group-hover:translate-x-0.5 ${
                              active ? 'text-primary' : 'text-muted-foreground'
                            }`}
                          />
                        </div>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {item.tagline}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Right — Artistic Diptych Composition (Artwork + Physical Book Edition) */}
            <div className="animate-gw-fade-up relative mx-auto w-full max-w-lg lg:col-span-5 lg:max-w-none">
              <div className="relative pl-6 pb-8 sm:pl-14 sm:pb-10">
                {/* Main atmospheric artwork frame */}
                <div className="gallery-frame border-border/70 relative overflow-hidden rounded-2xl border">
                  <img
                    src="./published/a-arte-da-escuta/assets/cap04-nilo-porta-teatro.webp"
                    alt="Nexália — A Arte da Escuta"
                    className="aspect-[4/5] w-full object-cover transition-transform duration-1000 hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10"
                  />
                  <div className="absolute right-5 bottom-4 left-5 flex items-end justify-between text-white/90">
                    <span className="font-serif text-xs italic tracking-wide opacity-90">
                      {t('home.heroArtCaption')}
                    </span>
                    <span className="font-mono text-xs tracking-[0.16em] uppercase opacity-80">
                      A5 · GW
                    </span>
                  </div>
                </div>

                {/* Floating 3D physical book cover */}
                <button
                  type="button"
                  onClick={() => featuredStory && onOpenStory(featuredStory.id)}
                  className="group absolute bottom-0 left-0 w-32 cursor-pointer text-left transition-transform duration-700 hover:-translate-y-1.5 hover:rotate-0 sm:w-44 -rotate-3"
                  aria-label={t('home.heroCtaPrimary')}
                >
                  <img
                    src="./published/a-arte-da-escuta/assets/capa-nilo-nexalia.webp"
                    alt="Capa — A Arte da Escuta"
                    className="book-cover-3d border-white/15 aspect-[3/4] w-full rounded-lg border object-cover"
                  />
                </button>
              </div>
            </div>
          </section>

          {/* ACT II — EDITORIAL MANIFESTO QUOTE */}
          <section className="border-border/60 border-y py-20 text-center md:py-28">
            <blockquote className="font-serif mx-auto max-w-3xl text-2xl leading-[1.35] font-normal italic text-balance sm:text-3xl md:text-[2.15rem]">
              {t('home.editorialQuote')}
            </blockquote>
          </section>

          {/* ACT III — THE ATELIER (LIVE INTERACTIVE STUDIO STAGE) */}
          <section id="atelie" className="space-y-12 py-24 md:py-32">
            <div className="mx-auto max-w-2xl space-y-5 text-center">
              <div className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-card/70 p-1">
                {(['fiction', 'nonfiction'] as const).map((id) => {
                  const selected = track === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTrack(id)}
                      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                        selected
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {id === 'fiction'
                        ? isEn
                          ? 'Fiction'
                          : 'Ficção'
                        : isEn
                          ? 'Non-Fiction'
                          : 'Não-Ficção'}
                    </button>
                  )
                })}
              </div>

              <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                {trackContent.studioEyebrow}
              </p>
              <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight text-balance sm:text-4xl md:text-5xl">
                {trackContent.studioTitle}
              </h2>
              <p className="text-muted-foreground mx-auto max-w-xl text-base leading-relaxed">
                {trackContent.studioSubtitle}
              </p>
            </div>

            <HomeStudioShowcase track={track} />
          </section>

          {/* ACT IV — FICTION GALLERY OR NON-FICTION BLUEPRINT */}
          {track === 'fiction' ? (
            <section id="galeria" className="space-y-12 py-20 md:py-28">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-xl space-y-3">
                <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                  {t('home.galleryEyebrow')}
                </p>
                <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
                  {t('home.galleryTitle')}
                </h2>
              </div>
              <p className="text-muted-foreground max-w-md text-base leading-relaxed">
                {t('home.galleryDesc')}
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-12">
              <figure className="group space-y-3 md:col-span-7">
                <div className="gallery-frame border-border/70 overflow-hidden rounded-2xl border">
                  <img
                    src="./published/a-arte-da-escuta/assets/mundo-nexalia.webp"
                    alt="Nexália"
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                  <span className="font-serif italic">
                    {isEn
                      ? 'Example · The Art of Listening — The Confluence of Three Rivers'
                      : 'Exemplo · A Arte da Escuta — A Confluência dos Três Rios'}
                  </span>
                  <span className="shrink-0 text-xs opacity-75">
                    {isEn ? 'World art' : 'Arte de universo'}
                  </span>
                </figcaption>
              </figure>

              <figure className="group space-y-3 md:col-span-5">
                <div className="gallery-frame border-border/70 overflow-hidden rounded-2xl border">
                  <img
                    src="./published/a-arte-da-escuta/assets/guilda-artistas-escuta.webp"
                    alt="Guilda"
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] md:aspect-[4/3.55]"
                  />
                </div>
                <figcaption className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                  <span className="font-serif italic">
                    {isEn
                      ? 'Example · The Art of Listening — The Listening Guild'
                      : 'Exemplo · A Arte da Escuta — A Guilda da Escuta'}
                  </span>
                  <span className="shrink-0 text-xs opacity-75">
                    {isEn ? 'Cast study' : 'Estudo de elenco'}
                  </span>
                </figcaption>
              </figure>

              <figure className="group space-y-3 md:col-span-5">
                <div className="gallery-frame border-border/70 overflow-hidden rounded-2xl border">
                  <img
                    src="./published/a-arte-da-escuta/assets/cap01-festival-das-luzes.webp"
                    alt="Festival"
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                  <span className="font-serif italic">
                    {isEn
                      ? 'Example · The Art of Listening — Festival of Lanterns'
                      : 'Exemplo · A Arte da Escuta — O Festival das Luzes'}
                  </span>
                  <span className="shrink-0 text-xs opacity-75">
                    {isEn ? 'Chapter 1' : 'Capítulo 1'}
                  </span>
                </figcaption>
              </figure>

              <figure className="group space-y-3 md:col-span-7">
                <div className="gallery-frame border-border/70 overflow-hidden rounded-2xl border">
                  <img
                    src="./published/a-arte-da-escuta/assets/cap03-teatro-sussurros.webp"
                    alt="Teatro"
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                  <span className="font-serif italic">
                    {isEn
                      ? 'Example · The Art of Listening — The Theater of Whispers'
                      : 'Exemplo · A Arte da Escuta — O Teatro dos Sussurros'}
                  </span>
                  <span className="shrink-0 text-xs opacity-75">
                    {isEn ? 'Chapter 3' : 'Capítulo 3'}
                  </span>
                </figcaption>
              </figure>
            </div>
          </section>
          ) : (
            <section id="galeria" className="space-y-12 py-20 md:py-28">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="max-w-xl space-y-3">
                  <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                    {trackContent.nonfictionEyebrow}
                  </p>
                  <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
                    {trackContent.nonfictionTitle}
                  </h2>
                </div>
                <p className="text-muted-foreground max-w-md text-base leading-relaxed">
                  {trackContent.nonfictionDesc}
                </p>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                {(trackContent.nonfictionCards || []).map((card) => (
                  <div
                    key={card.title}
                    className="editorial-sheet bg-card/85 flex flex-col justify-between gap-5 rounded-2xl border p-6"
                  >
                    <div className="space-y-3">
                      <p className="text-primary text-xs font-medium tracking-[0.16em] uppercase">
                        {card.eyebrow}
                      </p>
                      <h3 className="font-serif text-xl leading-snug font-normal">
                        {card.title}
                      </h3>
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 border-t pt-4">
                      {card.tags.map((tg) => (
                        <Badge key={tg} variant="outline" className="text-xs font-normal">
                          {tg}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ACT V — EDITORIAL CHAPTERS (MAGAZINE TYPOGRAPHIC LIST, ROMAN NUMERALS) */}
          <section className="py-20 md:py-28">
            <div className="mb-12 max-w-xl space-y-3">
              <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                {trackContent.chaptersEyebrow}
              </p>
              <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
                {trackContent.chaptersTitle}
              </h2>
            </div>

            <div className="border-border/70 divide-border/70 divide-y border-y">
              {trackContent.chapters.map((item) => (
                <div
                  key={item.roman}
                  className="grid gap-6 py-10 md:grid-cols-12 md:items-baseline"
                >
                  <div className="flex items-baseline gap-4 md:col-span-4">
                    <span className="font-serif text-primary/80 text-3xl italic">
                      {item.roman}
                    </span>
                    <span className="text-muted-foreground text-xs tracking-[0.18em] uppercase">
                      {item.eyebrow}
                    </span>
                  </div>
                  <div className="space-y-3 md:col-span-8">
                    <h3 className="font-serif text-2xl font-normal tracking-tight sm:text-3xl">
                      {item.title}
                    </h3>
                    <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">
                      {item.desc}
                    </p>
                    <p className="text-primary/85 font-serif pt-1 text-base italic">
                      {item.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ACT VI — MCP BRIDGE (CLEAN, QUIET, TECHNICAL ELEGANCE) */}
          <section id="mcp" className="py-20 md:py-28">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                  {t('home.mcpEyebrow')}
                </p>
                <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
                  {t('home.mcpTitle')}
                </h2>
                <p className="text-muted-foreground text-base leading-relaxed">
                  {t('home.mcpSubtitle')}
                </p>
                <div className="text-muted-foreground space-y-2 border-l pl-4 text-sm">
                  <p>
                    {t('home.mcpPoint1')}
                    <sup className="text-primary ml-1 font-semibold">*</sup>
                  </p>
                  <p>
                    {t('home.mcpPoint2')}
                    <sup className="text-primary ml-1 font-semibold">*</sup>
                  </p>
                  <p>
                    {t('home.mcpPoint3')}
                    <sup className="text-primary ml-1 font-semibold">*</sup>
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="editorial-sheet bg-card overflow-hidden rounded-2xl border">
                  <div className="border-border/70 flex items-center justify-between border-b px-5 py-3">
                    <span className="text-muted-foreground font-mono text-xs">
                      mcp.json · 127.0.0.1:6010/mcp
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyMcpConfig}
                      className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-xs transition-colors"
                    >
                      {copiedMcp ? (
                        <>
                          <Check className="size-3.5 text-emerald-500" />
                          {t('home.mcpCopied')}
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          {t('home.mcpCopyConfig')}
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-foreground/90 overflow-x-auto p-6 font-mono text-xs leading-relaxed">
                    <code>{MCP_CONFIG_SNIPPET}</code>
                  </pre>
                  <div className="border-border/60 bg-surface/60 text-muted-foreground flex items-center justify-between border-t px-5 py-3 text-xs">
                    <span>Antigravity · Cursor · Claude · Codex · VS Code</span>
                    <span className="font-mono">40+ tools · HTTP &amp; --stdio</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-border/60 bg-surface/50 mt-10 rounded-2xl border px-6 py-5">
              <p className="text-muted-foreground text-base leading-relaxed">
                <span className="text-primary font-serif mr-1.5 font-semibold italic">
                  * {t('home.mcpFootnoteLabel')}
                </span>
                {t('home.mcpFootnoteBody')}
              </p>
            </div>
          </section>

          {/* ACT VII — COLLECTOR'S EDITION EXAMPLE STORY (FICTION TRACK) */}
          {track === 'fiction' && featuredStory && (
            <section id="edicao" className="border-border/60 border-t py-24 md:py-32">
              {(() => {
                const coverUrl = featuredStory.coverImage
                  ? resolvePublishedAssetUrl(featuredStory.id, featuredStory.coverImage)
                  : null
                const localized = featuredStory.localizedMeta?.[locale]
                const displayTitle = localized?.title || featuredStory.title
                const displaySubtitle = localized?.subtitle || featuredStory.subtitle
                const displayDescription = localized?.description || featuredStory.description
                return (
                  <div className="grid items-center gap-12 md:grid-cols-12">
                    <div className="flex justify-center md:col-span-5">
                      {coverUrl && (
                        <button
                          type="button"
                          onClick={() => onOpenStory(featuredStory.id)}
                          className="group w-56 cursor-pointer sm:w-64"
                        >
                          <img
                            src={coverUrl}
                            alt={displayTitle}
                            className="book-cover-3d aspect-[3/4] w-full rounded-xl object-cover transition-transform duration-700 group-hover:-translate-y-2"
                          />
                        </button>
                      )}
                    </div>

                    <div className="space-y-6 md:col-span-7">
                      <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                        {t('home.featuredBadge')} · {t('home.exampleBilingual')}
                      </p>
                      <div className="space-y-2">
                        <h2 className="font-serif text-4xl leading-[1.08] font-normal tracking-tight sm:text-5xl">
                          {displayTitle}
                        </h2>
                        {displaySubtitle && (
                          <p className="text-muted-foreground font-serif text-xl italic">
                            {displaySubtitle}
                          </p>
                        )}
                      </div>
                      {displayDescription && (
                        <p className="text-muted-foreground max-w-xl text-sm leading-relaxed sm:text-base">
                          {displayDescription}
                        </p>
                      )}
                      <div className="text-muted-foreground flex flex-wrap items-center gap-5 font-mono text-xs">
                        <span>
                          {featuredStory.chapterCount} {t('common.sections')}
                        </span>
                        <span>·</span>
                        <span>
                          {formatNumber(featuredStory.totalWords)} {t('common.words')}
                        </span>
                        {featuredStory.author && (
                          <>
                            <span>·</span>
                            <span>{t('common.byAuthor', { author: featuredStory.author })}</span>
                          </>
                        )}
                      </div>
                      <div className="pt-2">
                        <Button
                          size="lg"
                          className="h-12 rounded-full px-8"
                          onClick={() => onOpenStory(featuredStory.id)}
                        >
                          <BookOpen className="size-4" />
                          {t('home.readFullStory')}
                          <ArrowRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })()}
            </section>
          )}

          {/* AUTHOR'S NOTE — EXPERIMENTAL & OPEN SOURCE */}
          <section className="border-border/60 border-t py-24 md:py-28">
            <div className="grid gap-10 md:grid-cols-12 md:items-start">
              <div className="space-y-4 md:col-span-5">
                <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                  {t('home.authorNoteEyebrow')}
                </p>
                <h2 className="font-serif text-3xl leading-[1.14] font-normal tracking-tight text-balance">
                  {t('home.authorNoteTitle')}
                </h2>
              </div>

              <div className="border-border/70 space-y-5 md:col-span-7 md:border-l md:pl-10">
                <p className="text-foreground/90 text-base leading-[1.8]">
                  {t('home.authorNoteP1')}
                </p>
                <p className="text-muted-foreground text-base leading-[1.8]">
                  {t('home.authorNoteP2')}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2 text-sm">
                  <span className="font-serif text-foreground italic">
                    —{' '}
                    <a
                      href={CREATOR_SITE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline-offset-4 hover:underline"
                    >
                      {t('home.creatorName')}
                    </a>
                  </span>
                  <span className="text-muted-foreground opacity-40">·</span>
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
                  >
                    {t('common.openSource')} ({t('home.githubLabel')})
                    <ArrowUpRight className="size-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* COLOPHON — MINIMAL FINAL INVITATION */}
          <section className="border-border/60 border-t py-24 text-center md:py-32">
            <div className="mx-auto flex max-w-xl flex-col items-center space-y-6">
              <img
                src="./gw-logo.jpg"
                alt="GW — Ghost Writer"
                className="size-14 rounded-2xl border border-border/80 object-cover shadow-sm"
              />
              <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight text-balance sm:text-4xl">
                {t('home.finalCtaTitle')}
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
                {t('home.finalCtaDesc')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <Button size="lg" className="h-12 rounded-full px-8" onClick={onOpenStudio}>
                  <PenTool className="size-4" />
                  {t('home.openStudioLocal')}
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  className="h-12 rounded-full px-6"
                  asChild
                >
                  <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
                    {t('home.viewOnGithub')}
                    <ArrowUpRight className="size-4" />
                  </a>
                </Button>
              </div>
            </div>
          </section>
        </main>

        <footer className="border-border/50 border-t py-8">
          <div className="text-muted-foreground mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-xs sm:px-8">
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
                <ArrowUpRight className="size-3" />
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
