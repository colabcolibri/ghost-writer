import { GITHUB_REPO_URL } from '@/lib/showcase-gamebook'
import { GamebookShowcase } from './GamebookShowcase'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, PenTool } from 'lucide-react'
import { Button, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { fetchPublishedCatalog, type PublishedCatalogItem } from '@/lib/published-stories'
import { HomeAuthorAndColophon } from '@/modules/home/HomeAuthorAndColophon'
import { HomeFictionGallery } from '@/modules/home/HomeFictionGallery'
import { HomeHeader } from '@/modules/home/HomeHeader'
import { HomeHowItWorks } from '@/modules/home/HomeHowItWorks'
import { HomeMcpSection } from '@/modules/home/HomeMcpSection'
import { HomeNonFictionShowcase } from '@/modules/home/HomeNonFictionShowcase'
import { HomeOpeningThreshold } from '@/modules/home/HomeOpeningThreshold'
import { HomeProviderStrip } from '@/modules/home/HomeProviderStrip'
import { getHomeTrackContent, type HomeTrack } from '@/modules/home/home-tracks'

interface PublicHomeViewProps {
  onOpenStory: (storyId: string) => void
  onOpenStudio: () => void
}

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
      <div aria-hidden className="paper-grain pointer-events-none fixed inset-0 z-0 opacity-70" />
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
        <ScrollArea className="min-h-0 flex-1">
          <HomeOpeningThreshold
            isEn={isEn}
            storyId={featuredStory?.id}
            fictionMeta={fictionMeta}
            nonfictionMeta={nonfictionMeta}
            onOpenPortal={openPortal}
          />
        </ScrollArea>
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
            <section className="pt-14 pb-10 text-center md:pt-20 md:pb-12">
              <div className="mx-auto max-w-4xl space-y-5">
                <div className="inline-flex items-center gap-3">
                  <span className="font-serif text-primary text-2xl italic">
                    {activePortal === 'fiction' ? 'I' : 'II'}
                  </span>
                  <span className="bg-primary/50 h-px w-6" aria-hidden />
                  <span className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
                    {portalContent!.studioEyebrow}
                  </span>
                </div>

                <h1 className="font-serif text-4xl leading-[1.08] font-normal tracking-tight text-balance sm:text-5xl md:text-6xl">
                  {portalContent!.studioTitle}
                </h1>

                <p className="text-muted-foreground mx-auto max-w-3xl text-lg leading-relaxed sm:text-xl">
                  {portalContent!.studioSubtitle}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
                  <Button size="lg" className="h-12 rounded-full px-8 text-base" onClick={onOpenStudio}>
                    <PenTool className="size-4" />
                    {t('home.openStudioLocal')}
                  </Button>
                  {activePortal === 'fiction' && featuredStory && (
                    <Button
                      size="lg"
                      variant="outline"
                      className="h-12 rounded-full px-8 text-base"
                      onClick={() => onOpenStory(featuredStory.id)}
                    >
                      <BookOpen className="size-4" />
                      {t('home.heroCtaPrimary')}
                    </Button>
                  )}
                </div>

                <div className="pt-4">
                  <HomeProviderStrip isEn={isEn} compact />
                </div>
              </div>
            </section>

            <GamebookShowcase />

            {/* HOW IT WORKS IN 4 HUMAN STEPS + BEFORE/AFTER COMPARISON */}
            <HomeHowItWorks track={activePortal} isEn={isEn} />

            {/* TRACK-SPECIFIC REAL RESULT SHOWCASE */}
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

            {/* PRIVACY, OWNERSHIP & COMPATIBLE AIS */}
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
