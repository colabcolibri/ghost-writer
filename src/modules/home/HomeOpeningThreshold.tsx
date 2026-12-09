import { ArrowRight, BookOpen, Compass, Feather, PenTool } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { HomeTrack, HomeTrackContent } from './home-tracks'

interface HomeOpeningThresholdProps {
  isEn: boolean
  fictionMeta: HomeTrackContent
  nonfictionMeta: HomeTrackContent
  hasFeaturedStory: boolean
  onOpenPortal: (track: HomeTrack) => void
  onOpenStudio: () => void
  onOpenFeaturedStory: () => void
}

export function HomeOpeningThreshold({
  isEn,
  fictionMeta,
  nonfictionMeta,
  hasFeaturedStory,
  onOpenPortal,
  onOpenStudio,
  onOpenFeaturedStory,
}: HomeOpeningThresholdProps) {
  const { t } = useI18n()

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-center px-5 py-10 sm:px-8 lg:py-14">
      {/* PURE NEUTRAL EDITORIAL HERO — COMMON TO BOTH WORLDS */}
      <section className="animate-gw-fade-up mx-auto max-w-3xl space-y-6 text-center">
        <div className="inline-flex items-center gap-3">
          <span className="bg-primary/60 h-px w-8" aria-hidden />
          <span className="text-muted-foreground text-xs font-medium tracking-[0.22em] uppercase">
            {t('home.heroBadge')}
          </span>
          <span className="bg-primary/60 h-px w-8" aria-hidden />
        </div>

        <h1 className="font-serif text-[clamp(2.6rem,5.2vw,4.8rem)] leading-[1.02] font-normal tracking-[-0.025em]">
          <span className="block">{t('home.heroTitle')}</span>
          <span className="text-primary block italic">{t('home.heroTitleAccent')}</span>
        </h1>

        <p className="text-muted-foreground mx-auto max-w-2xl text-base leading-[1.7] text-pretty sm:text-lg">
          {t('home.heroSubtitle')}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-6 pt-1">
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
          {hasFeaturedStory && (
            <button
              type="button"
              onClick={onOpenFeaturedStory}
              className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-sm transition-colors"
            >
              <BookOpen className="size-4" />
              <span>{t('home.heroCtaPrimary')}</span>
            </button>
          )}
        </div>
      </section>

      {/* THE TWO ARTISTIC PORTALS — SYMMETRIC DIPTYCH ON THE WRITER'S TABLE */}
      <section className="border-border/50 mt-12 border-t pt-10">
        <div className="grid gap-6 md:grid-cols-2">
          {/* PORTAL I — FICTION */}
          <button
            type="button"
            onClick={() => onOpenPortal('fiction')}
            className="editorial-sheet group border-border/70 bg-card/55 hover:border-primary/55 hover:bg-card relative flex cursor-pointer flex-col justify-between gap-6 overflow-hidden rounded-2xl border p-6 text-left transition-all duration-500 hover:-translate-y-1 sm:p-7"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-10 -bottom-10 size-44 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
            <div className="flex items-start gap-5">
              <img
                src="./published/a-arte-da-escuta/assets/capa-nilo-nexalia.webp"
                alt="A Arte da Escuta"
                className="book-cover-3d border-white/15 aspect-[3/4] w-20 shrink-0 rounded-lg border object-cover transition-transform duration-500 group-hover:-rotate-2 sm:w-24"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-primary/85 text-xl italic">I</span>
                    <span className="text-muted-foreground text-[11px] font-medium tracking-[0.2em] uppercase">
                      Portal
                    </span>
                  </div>
                  <Feather className="text-muted-foreground group-hover:text-primary size-4 transition-colors" />
                </div>
                <h2 className="font-serif text-2xl font-normal tracking-tight sm:text-3xl">
                  {fictionMeta.label}
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {fictionMeta.tagline}
                </p>
              </div>
            </div>

            <div className="text-primary flex items-center justify-between border-t border-border/40 pt-3.5 text-xs font-medium tracking-wider uppercase">
              <span>{isEn ? 'Enter Fiction' : 'Entrar em Ficção'}</span>
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </div>
          </button>

          {/* PORTAL II — NON-FICTION */}
          <button
            type="button"
            onClick={() => onOpenPortal('nonfiction')}
            className="editorial-sheet group border-border/70 bg-card/55 hover:border-primary/55 hover:bg-card relative flex cursor-pointer flex-col justify-between gap-6 overflow-hidden rounded-2xl border p-6 text-left transition-all duration-500 hover:-translate-y-1 sm:p-7"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-10 -bottom-10 size-44 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
            <div className="flex items-start gap-5">
              {/* Crisp Swiss Editorial Non-Fiction Book Cover Miniature */}
              <div className="bg-paper text-paper-foreground book-cover-3d border-border/80 flex aspect-[3/4] w-20 shrink-0 flex-col justify-between rounded-lg border p-2.5 transition-transform duration-500 group-hover:rotate-2 sm:w-24">
                <div className="flex items-center justify-between border-b border-current/15 pb-1 text-[8px] font-mono tracking-widest uppercase opacity-70">
                  <span>GW</span>
                  <span>A5</span>
                </div>
                <div className="space-y-1">
                  <p className="font-serif text-[11px] leading-tight font-semibold">
                    {isEn ? 'Active Listening' : 'Escuta Ativa'}
                  </p>
                  <p className="text-[8px] leading-tight opacity-70">
                    {isEn ? 'Method & Practice' : 'Método & Prática'}
                  </p>
                </div>
                <div className="border-t border-current/15 pt-1 text-[7px] font-mono uppercase opacity-60">
                  36 Skills · CSV
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-primary/85 text-xl italic">II</span>
                    <span className="text-muted-foreground text-[11px] font-medium tracking-[0.2em] uppercase">
                      Portal
                    </span>
                  </div>
                  <Compass className="text-muted-foreground group-hover:text-primary size-4 transition-colors" />
                </div>
                <h2 className="font-serif text-2xl font-normal tracking-tight sm:text-3xl">
                  {nonfictionMeta.label}
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {nonfictionMeta.tagline}
                </p>
              </div>
            </div>

            <div className="text-primary flex items-center justify-between border-t border-border/40 pt-3.5 text-xs font-medium tracking-wider uppercase">
              <span>{isEn ? 'Enter Non-Fiction' : 'Entrar em Não-Ficção'}</span>
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </section>
    </main>
  )
}
