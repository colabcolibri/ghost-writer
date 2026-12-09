import { useEffect, useRef, useState } from 'react'
import { BookOpen, PenTool } from 'lucide-react'
import { Button, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { fetchPublishedCatalog, type PublishedCatalogItem } from '@/lib/published-stories'
import { HomeAuthorAndColophon } from '@/modules/home/HomeAuthorAndColophon'
import { HomeEditorialChapters } from '@/modules/home/HomeEditorialChapters'
import { HomeFictionGallery } from '@/modules/home/HomeFictionGallery'
import { HomeHeader } from '@/modules/home/HomeHeader'
import { HomeMcpSection } from '@/modules/home/HomeMcpSection'
import { HomeNonFictionShowcase } from '@/modules/home/HomeNonFictionShowcase'
import { HomeOpeningThreshold } from '@/modules/home/HomeOpeningThreshold'
import { HomeStudioShowcase } from '@/modules/home/HomeStudioShowcase'
import { getHomeTrackContent, type HomeTrack } from '@/modules/home/home-tracks'

interface PublicHomeViewProps {
  onOpenStory: (storyId: string) => void
  onOpenStudio: () => void
}

const GITHUB_REPO_URL = 'https://github.com/colabcolibri/ghost-writer'
const CREATOR_SITE_URL = 'https://sergioluciano.com'

export function PublicHomeView({ onOpenStory, onOpenStudio }: PublicHomeViewProps) {
  const { t, locale } = useI18n()
  const [catalog, setCatalog] = useState<PublishedCatalogItem[]>([])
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

  return (
    <div className="dark bg-background text-foreground relative flex h-full flex-col overflow-hidden">
      {/* Subtle tactile paper grain + warm top light */}
      <div aria-hidden className="paper-grain pointer-events-none fixed inset-0 z-40" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] transition-all duration-700"
        style={{
          background:
            activePortal === 'nonfiction'
              ? 'radial-gradient(ellipse 65% 50% at 50% 14%, oklch(0.52 0.16 14 / 0.22), transparent 72%)'
              : 'radial-gradient(ellipse 65% 50% at 50% 14%, color-mix(in oklab, var(--primary) 13%, transparent), transparent 72%)',
        }}
      />

      <HomeHeader
        activePortal={activePortal}
        githubUrl={GITHUB_REPO_URL}
        isEn={isEn}
        onBackToOpening={() => setActivePortal(null)}
        onOpenStudio={onOpenStudio}
      />

      {!activePortal ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <HomeOpeningThreshold
            isEn={isEn}
            fictionMeta={fictionMeta}
            nonfictionMeta={nonfictionMeta}
            hasFeaturedStory={Boolean(featuredStory)}
            onOpenPortal={openPortal}
            onOpenStudio={onOpenStudio}
            onOpenFeaturedStory={() => featuredStory && onOpenStory(featuredStory.id)}
          />
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <div ref={portalTopRef} />
          <main
            key={activePortal}
            className="animate-gw-portal-enter relative mx-auto max-w-6xl px-5 sm:px-8"
            style={
              activePortal === 'nonfiction'
                ? ({ '--primary': 'oklch(0.68 0.14 14)' } as React.CSSProperties)
                : undefined
            }
          >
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

            {/* TRACK-SPECIFIC SHOWCASE */}
            {activePortal === 'fiction' ? (
              <HomeFictionGallery
                isEn={isEn}
                locale={locale}
                featuredStory={featuredStory}
                onOpenStory={onOpenStory}
              />
            ) : (
              <HomeNonFictionShowcase isEn={isEn} content={portalContent!} />
            )}

            {/* TRACK-SPECIFIC EDITORIAL CHAPTERS */}
            <HomeEditorialChapters
              eyebrow={portalContent!.chaptersEyebrow}
              title={portalContent!.chaptersTitle}
              chapters={portalContent!.chapters}
            />

            {/* SHARED MCP + BUILT-IN AI BRIDGE */}
            <HomeMcpSection />

            {/* SHARED AUTHOR NOTE + COLOPHON */}
            <HomeAuthorAndColophon
              activePortal={activePortal}
              isEn={isEn}
              githubUrl={GITHUB_REPO_URL}
              creatorUrl={CREATOR_SITE_URL}
              onOpenStudio={onOpenStudio}
              onSwitchPortal={openPortal}
            />
          </main>
        </ScrollArea>
      )}
    </div>
  )
}
