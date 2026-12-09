import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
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
  const [activePortal, setActivePortal] = useState<HomeTrack | null>(null)
  const portalTopRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    void fetchPublishedCatalog().then(setCatalog)
  }, [])

  const featuredStory =
    catalog.find((s) => s.id === 'a-arte-da-escuta') || catalog[0] || null
  const isEn = locale === 'en'

  const fictionMeta = getHomeTrackContent('fiction', isEn)
  const nonfictionMeta = getHomeTrackContent('nonfiction', isEn)
  const portalContent = activePortal ? getHomeTrackContent(activePortal, isEn) : null

  function openPortal(next: HomeTrack) {
    setActivePortal(next)
    window.requestAnimationFrame(() => {
      portalTopRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    })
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
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(ellipse_65%_50%_at_72%_18%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_72%)]"
      />

      {/* Minimal Editorial Header */}
      <header className="border-border/50 bg-background/75 sticky top-0 z-30 shrink-0 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4">
            {activePortal ? (
              <button
                type="button"
                onClick={() => setActivePortal(null)}
                className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium tracking-wider uppercase transition-colors"
              >
                <ArrowLeft className="size-3.5" />
                {isEn ? 'Opening' : 'Abertura'}
              </button>
            ) : (
              <BrandLogo />
            )}
          </div>

          {activePortal && (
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
              {activePortal === 'fiction' && (
                <a href="#edicao" className="hover:text-foreground transition-colors">
                  {t('home.navExample')}
                </a>
              )}
            </nav>
          )}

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

      {/* THRESHOLD OPENING — PURE HERO + TWO PORTALS */}
      {!activePortal ? (
        <ScrollArea className="min-h-0 flex-1">
          <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-center px-5 py-10 sm:px-8 lg:py-12">
            <section className="animate-gw-fade-up grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left — Sculptural Editorial Typography */}
              <div className="space-y-7 lg:col-span-7">
                <div className="flex items-center gap-3">
                  <span className="bg-primary/60 h-px w-8" aria-hidden />
                  <span className="text-muted-foreground text-xs font-medium tracking-[0.2em] uppercase">
                    {t('home.heroBadge')}
                  </span>
                </div>

                <h1 className="font-serif text-[clamp(2.5rem,4.8vw,4.5rem)] leading-[1.02] font-normal tracking-[-0.025em]">
                  <span className="block sm:whitespace-nowrap">{t('home.heroTitle')}</span>
                  <span className="text-primary block italic sm:whitespace-nowrap">
                    {t('home.heroTitleAccent')}
                  </span>
                </h1>

                <p className="text-muted-foreground max-w-xl text-base leading-[1.7] text-pretty sm:text-lg">
                  {t('home.heroSubtitle')}
                </p>

                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="text-foreground/90 hover:text-primary group inline-flex cursor-pointer items-center gap-2 text-sm font-medium transition-colors"
                  >
                    <PenTool className="size-4" />
                    <span className="underline-offset-6 group-hover:underline">
                      {t('home.openStudioLocal')}
                    </span>
                  </button>
                  {featuredStory && (
                    <button
                      type="button"
                      onClick={() => onOpenStory(featuredStory.id)}
                      className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-sm transition-colors"
                    >
                      <BookOpen className="size-4" />
                      <span>{t('home.heroCtaPrimary')}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right — Artistic Diptych Composition */}
              <div className="relative mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
                <div className="relative pl-6 pb-8 sm:pl-12 sm:pb-10">
                  <div className="gallery-frame border-border/70 relative overflow-hidden rounded-2xl border">
                    <img
                      src="./published/a-arte-da-escuta/assets/cap04-nilo-porta-teatro.webp"
                      alt="Nexália — A Arte da Escuta"
                      className="aspect-[4/4.6] w-full object-cover transition-transform duration-1000 hover:scale-[1.03]"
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

                  <button
                    type="button"
                    onClick={() => featuredStory && onOpenStory(featuredStory.id)}
                    className="group absolute bottom-0 left-0 w-28 cursor-pointer text-left transition-transform duration-700 hover:-translate-y-1.5 hover:rotate-0 sm:w-36 -rotate-3"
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

            {/* THE TWO PORTALS — ARTISTIC INVITATION INTO FICTION OR NON-FICTION */}
            <section className="border-border/50 mt-10 border-t pt-8 lg:mt-12">
              <div className="grid gap-5 md:grid-cols-2">
                {[
                  {
                    id: 'fiction' as const,
                    roman: 'I',
                    meta: fictionMeta,
                    icon: Feather,
                    cta: isEn ? 'Enter Fiction' : 'Entrar em Ficção',
                  },
                  {
                    id: 'nonfiction' as const,
                    roman: 'II',
                    meta: nonfictionMeta,
                    icon: Compass,
                    cta: isEn ? 'Enter Non-Fiction' : 'Entrar em Não-Ficção',
                  },
                ].map(({ id, roman, meta, icon: Icon, cta }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => openPortal(id)}
                    className="editorial-sheet group border-border/70 bg-card/55 hover:border-primary/50 hover:bg-card relative flex cursor-pointer flex-col justify-between gap-5 overflow-hidden rounded-2xl border p-6 text-left transition-all duration-500 hover:-translate-y-1 sm:p-7"
                  >
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -right-10 -bottom-10 size-40 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                    />
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-serif text-primary/80 text-xl italic">
                            {roman}
                          </span>
                          <span className="text-muted-foreground text-[11px] font-medium tracking-[0.2em] uppercase">
                            {isEn ? 'Portal' : 'Portal'}
                          </span>
                        </div>
                        <h2 className="font-serif text-2xl font-normal tracking-tight sm:text-3xl">
                          {meta.label}
                        </h2>
                      </div>
                      <span className="border-border/70 bg-background/60 text-muted-foreground group-hover:border-primary/40 group-hover:text-primary flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors">
                        <Icon className="size-4" />
                      </span>
                    </div>

                    <p className="text-muted-foreground max-w-md text-sm leading-relaxed">
                      {meta.tagline}
                    </p>

                    <div className="text-primary flex items-center justify-between border-t border-border/40 pt-3.5 text-xs font-medium tracking-wider uppercase">
                      <span>{cta}</span>
                      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </main>
        </ScrollArea>
      ) : (
        /* OPENED PORTAL — DEDICATED FICTION OR NON-FICTION EXPERIENCE */
        <ScrollArea className="min-h-0 flex-1">
          <div ref={portalTopRef} />
          <main key={activePortal} className="animate-gw-fade-up relative mx-auto max-w-6xl px-5 sm:px-8">
            {/* PORTAL OPENING HEADER */}
            <section className="border-border/60 border-b py-16 text-center md:py-24">
              <div className="mx-auto max-w-3xl space-y-5">
                <div className="inline-flex items-center gap-3">
                  <span className="font-serif text-primary text-2xl italic">
                    {activePortal === 'fiction' ? 'I' : 'II'}
                  </span>
                  <span className="bg-primary/50 h-px w-6" aria-hidden />
                  <span className="text-primary text-xs font-medium tracking-[0.22em] uppercase">
                    {portalContent!.studioEyebrow}
                  </span>
                </div>

                <h1 className="font-serif text-4xl leading-[1.08] font-normal tracking-tight text-balance sm:text-5xl md:text-6xl">
                  {portalContent!.studioTitle}
                </h1>

                <p className="text-muted-foreground mx-auto max-w-2xl text-base leading-relaxed sm:text-lg">
                  {portalContent!.studioSubtitle}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
                  <Button size="lg" className="h-12 rounded-full px-7" onClick={onOpenStudio}>
                    <PenTool className="size-4" />
                    {t('home.openStudioLocal')}
                  </Button>
                  {activePortal === 'fiction' && featuredStory && (
                    <Button
                      size="lg"
                      variant="outline"
                      className="h-12 rounded-full px-7"
                      onClick={() => onOpenStory(featuredStory.id)}
                    >
                      <BookOpen className="size-4" />
                      {t('home.heroCtaPrimary')}
                    </Button>
                  )}
                </div>
              </div>
            </section>

            {/* THE ATELIER — LIVE INTERACTIVE STUDIO STAGE */}
            <section id="atelie" className="py-16 md:py-24">
              <HomeStudioShowcase track={activePortal} />
            </section>

            {/* FICTION ART GALLERY OR NON-FICTION BLUEPRINT */}
            {activePortal === 'fiction' ? (
              <section id="galeria" className="space-y-12 py-16 md:py-24">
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
              <section id="galeria" className="space-y-12 py-16 md:py-24">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                  <div className="max-w-xl space-y-3">
                    <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                      {portalContent!.nonfictionEyebrow}
                    </p>
                    <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
                      {portalContent!.nonfictionTitle}
                    </h2>
                  </div>
                  <p className="text-muted-foreground max-w-md text-base leading-relaxed">
                    {portalContent!.nonfictionDesc}
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-3">
                  {(portalContent!.nonfictionCards || []).map((card) => (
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

            {/* EDITORIAL CHAPTERS (ROMAN NUMERALS) */}
            <section className="py-16 md:py-24">
              <div className="mb-12 max-w-xl space-y-3">
                <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
                  {portalContent!.chaptersEyebrow}
                </p>
                <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
                  {portalContent!.chaptersTitle}
                </h2>
              </div>

              <div className="border-border/70 divide-border/70 divide-y border-y">
                {portalContent!.chapters.map((item) => (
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

            {/* MCP BRIDGE */}
            <section id="mcp" className="py-16 md:py-24">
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

            {/* COLLECTOR'S EDITION EXAMPLE STORY (FICTION PORTAL) */}
            {activePortal === 'fiction' && featuredStory && (
              <section id="edicao" className="border-border/60 border-t py-20 md:py-28">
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

            {/* AUTHOR'S NOTE */}
            <section className="border-border/60 border-t py-20 md:py-24">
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

            {/* COLOPHON — FINAL INVITATION + SWITCH TO OTHER PORTAL */}
            <section className="border-border/60 border-t py-20 text-center md:py-28">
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
                    variant="outline"
                    className="h-12 rounded-full px-6"
                    onClick={() => openPortal(activePortal === 'fiction' ? 'nonfiction' : 'fiction')}
                  >
                    {activePortal === 'fiction'
                      ? isEn
                        ? 'Explore Non-Fiction Portal'
                        : 'Explorar Portal de Não-Ficção'
                      : isEn
                        ? 'Explore Fiction Portal'
                        : 'Explorar Portal de Ficção'}
                    <ArrowRight className="size-4" />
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
                  className="hover:text-foreground transition-colors"
                >
                  {t('home.githubLabel')}
                </a>
                <span>·</span>
                <a
                  href={CREATOR_SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  {t('home.creatorName')}
                </a>
              </div>
            </div>
          </footer>
        </ScrollArea>
      )}
    </div>
  )
}
