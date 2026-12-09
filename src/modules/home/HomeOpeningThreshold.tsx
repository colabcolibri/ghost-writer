import { useState } from 'react'
import { ArrowRight, BookOpen, Compass, Feather, FileSpreadsheet, PenTool, Sparkles } from 'lucide-react'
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
  const [hovered, setHovered] = useState<HomeTrack | null>(null)

  return (
    <main className="relative mx-auto flex min-h-full max-w-6xl flex-col justify-center px-5 py-6 sm:px-8 lg:py-8">
      {/* Reactive atmospheric light orbs clipped cleanly so they never trigger scroll */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div
          className={`animate-gw-aurora absolute -top-24 -left-24 size-[440px] rounded-full blur-3xl transition-opacity duration-700 ${
            hovered === 'nonfiction'
              ? 'opacity-20'
              : hovered === 'fiction'
                ? 'opacity-95'
                : 'opacity-55'
          }`}
          style={{
            background:
              'radial-gradient(circle, color-mix(in oklab, var(--primary) 26%, transparent), transparent 68%)',
          }}
        />
        <div
          className={`animate-gw-aurora absolute -right-24 bottom-0 size-[460px] rounded-full blur-3xl transition-opacity duration-700 ${
            hovered === 'fiction'
              ? 'opacity-20'
              : hovered === 'nonfiction'
                ? 'opacity-95'
                : 'opacity-50'
          }`}
          style={{
            background: 'radial-gradient(circle, oklch(0.54 0.16 14 / 0.28), transparent 68%)',
          }}
        />
      </div>

      {/* PURE NEUTRAL EDITORIAL HERO — CHOREOGRAPHED ENTRANCE */}
      <section className="mx-auto max-w-3xl space-y-4 text-center">
        <div className="animate-gw-fade-up inline-flex items-center gap-3">
          <span className="bg-primary/60 h-px w-8" aria-hidden />
          <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.22em] uppercase">
            <Sparkles className="text-primary size-3" />
            {t('home.heroBadge')}
          </span>
          <span className="bg-primary/60 h-px w-8" aria-hidden />
        </div>

        <h1 className="animate-gw-fade-up gw-delay-1 font-serif text-[clamp(2.25rem,4.5vw,4.1rem)] leading-[1.02] font-normal tracking-[-0.025em]">
          <span className="block">{t('home.heroTitle')}</span>
          <span className="from-primary via-amber-300 to-primary block bg-gradient-to-r bg-clip-text italic text-transparent">
            {t('home.heroTitleAccent')}
          </span>
        </h1>

        <p className="animate-gw-fade-up gw-delay-2 text-muted-foreground mx-auto max-w-2xl text-sm leading-[1.65] text-pretty sm:text-base">
          {t('home.heroSubtitle')}
        </p>

        <div className="animate-gw-fade-up gw-delay-2 flex flex-wrap items-center justify-center gap-6 pt-0.5">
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

      {/* THE TWO GRAND PORTALS — INTERACTIVE ARCHITECTURAL THRESHOLDS */}
      <section className="mt-7 lg:mt-9">
        <div className="mb-3.5 flex items-center justify-center gap-3 text-center">
          <span className="bg-border/70 h-px flex-1 max-w-24" aria-hidden />
          <span className="text-muted-foreground text-[11px] font-medium tracking-[0.22em] uppercase">
            {isEn ? 'Choose a portal to step inside' : 'Escolha um portal para entrar'}
          </span>
          <span className="bg-border/70 h-px flex-1 max-w-24" aria-hidden />
        </div>

        <div className="grid gap-6 pb-2 md:grid-cols-2">
          {/* PORTAL I — FICTION */}
          <button
            type="button"
            onClick={() => onOpenPortal('fiction')}
            onMouseEnter={() => setHovered('fiction')}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered('fiction')}
            onBlur={() => setHovered(null)}
            className={`animate-gw-fade-up gw-delay-3 editorial-sheet group border-border/70 bg-card/70 hover:border-primary/65 relative flex cursor-pointer flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-5 text-left transition-all duration-500 hover:-translate-y-1.5 hover:shadow-2xl sm:p-6 ${
              hovered === 'nonfiction' ? 'opacity-70 scale-[0.985]' : 'opacity-100'
            }`}
          >
            {/* Atmospheric fiction artwork backdrop */}
            <img
              src="./published/a-arte-da-escuta/assets/mundo-nexalia.webp"
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-0 size-full object-cover opacity-[0.14] transition-all duration-700 group-hover:scale-105 group-hover:opacity-[0.26]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-background via-background/88 to-background/45"
            />
            {/* Giant subtle Roman numeral watermark */}
            <span
              aria-hidden
              className="font-serif text-primary/[0.08] group-hover:text-primary/[0.16] pointer-events-none absolute -top-4 right-5 text-[8rem] leading-none italic transition-colors duration-500 select-none"
            >
              I
            </span>

            <div className="relative flex items-start gap-5">
              {/* Levitating 3D Fiction Book Cover */}
              <div className="animate-gw-float shrink-0 transition-transform duration-500 group-hover:scale-105">
                <img
                  src="./published/a-arte-da-escuta/assets/capa-nilo-nexalia.webp"
                  alt="A Arte da Escuta"
                  className="book-cover-3d border-white/20 aspect-[3/4] w-22 rounded-lg border object-cover sm:w-26"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Feather className="text-primary size-3.5" />
                  <span className="text-primary text-[11px] font-medium tracking-[0.2em] uppercase">
                    Portal I
                  </span>
                </div>
                <h2 className="font-serif text-3xl leading-none font-normal tracking-tight sm:text-[2.1rem]">
                  {fictionMeta.label}
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {fictionMeta.tagline}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {fictionMeta.highlights.map((chip) => (
                    <span
                      key={chip}
                      className="border-border/70 bg-background/65 text-foreground/80 rounded-full border px-2.5 py-0.5 text-[11px] backdrop-blur-xs"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative flex items-center justify-between border-t border-border/50 pt-4 text-xs font-medium tracking-[0.16em] uppercase">
              <span className="text-primary">
                {isEn ? 'Step into Fiction' : 'Entrar em Ficção'}
              </span>
              <span className="border-primary/40 bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground flex size-8 items-center justify-center rounded-full border transition-all duration-300 group-hover:translate-x-1">
                <ArrowRight className="size-4" />
              </span>
            </div>
          </button>

          {/* PORTAL II — NON-FICTION (EDITORIAL BORDEAUX / WINE IDENTITY) */}
          <button
            type="button"
            onClick={() => onOpenPortal('nonfiction')}
            onMouseEnter={() => setHovered('nonfiction')}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered('nonfiction')}
            onBlur={() => setHovered(null)}
            className={`animate-gw-fade-up gw-delay-4 editorial-sheet group border-border/70 bg-card/70 relative flex cursor-pointer flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-5 text-left transition-all duration-500 hover:-translate-y-1 hover:border-rose-400/55 hover:shadow-xl sm:p-6 ${
              hovered === 'fiction' ? 'opacity-70 scale-[0.985]' : 'opacity-100'
            }`}
          >
            {/* Subtle architectural blueprint grid + warm burgundy editorial glow */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.22] transition-opacity duration-500 group-hover:opacity-[0.42]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 85% 20%, oklch(0.52 0.16 14 / 0.30), transparent 58%), radial-gradient(color-mix(in oklab, var(--foreground) 13%, transparent) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 20px 20px',
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-background via-background/85 to-transparent"
            />
            {/* Giant subtle Roman numeral watermark */}
            <span
              aria-hidden
              className="font-serif pointer-events-none absolute -top-4 right-5 text-[8rem] leading-none text-rose-400/[0.08] italic transition-colors duration-500 select-none group-hover:text-rose-400/[0.17]"
            >
              II
            </span>

            <div className="relative flex items-start gap-5">
              {/* Levitating Layered Non-Fiction Book + Fanning Research Sheet */}
              <div className="animate-gw-float-alt relative shrink-0 transition-transform duration-500 group-hover:scale-105">
                {/* Peeking CSV research card behind the cover */}
                <div
                  aria-hidden
                  className="bg-card/95 border-border/80 absolute -top-1.5 -right-2.5 flex aspect-[3/4] w-20 rotate-6 flex-col justify-between rounded-lg border p-2 shadow-md transition-transform duration-500 group-hover:translate-x-1.5 group-hover:-translate-y-1 group-hover:rotate-12 sm:w-24"
                >
                  <FileSpreadsheet className="size-3.5 text-rose-400" />
                  <div className="space-y-1 opacity-60">
                    <div className="bg-foreground/30 h-1 w-full rounded" />
                    <div className="bg-foreground/20 h-1 w-4/5 rounded" />
                    <div className="bg-foreground/20 h-1 w-3/5 rounded" />
                  </div>
                </div>
                {/* Swiss Editorial A5 Cover */}
                <div className="bg-paper text-paper-foreground book-cover-3d border-border/80 relative flex aspect-[3/4] w-22 flex-col justify-between rounded-lg border p-2.5 sm:w-26">
                  <div className="flex items-center justify-between border-b border-current/15 pb-1 font-mono text-[8px] tracking-widest uppercase opacity-70">
                    <span>GW</span>
                    <span>A5</span>
                  </div>
                  <div className="space-y-1">
                    <p className="font-serif text-xs leading-tight font-semibold">
                      {isEn ? 'Active Listening' : 'Escuta Ativa'}
                    </p>
                    <p className="text-[9px] leading-tight opacity-70">
                      {isEn ? 'Method & Practice' : 'Método & Prática'}
                    </p>
                  </div>
                  <div className="border-t border-current/15 pt-1 font-mono text-[7px] uppercase opacity-65">
                    36 Skills · CSV
                  </div>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Compass className="size-3.5 text-rose-400" />
                  <span className="text-[11px] font-medium tracking-[0.2em] text-rose-400 uppercase">
                    Portal II
                  </span>
                </div>
                <h2 className="font-serif text-3xl leading-none font-normal tracking-tight sm:text-[2.1rem]">
                  {nonfictionMeta.label}
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {nonfictionMeta.tagline}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {nonfictionMeta.highlights.map((chip) => (
                    <span
                      key={chip}
                      className="border-border/70 bg-background/65 text-foreground/80 rounded-full border px-2.5 py-0.5 text-[11px] backdrop-blur-xs"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative flex items-center justify-between border-t border-border/50 pt-4 text-xs font-medium tracking-[0.16em] uppercase">
              <span className="text-rose-400">
                {isEn ? 'Step into Non-Fiction' : 'Entrar em Não-Ficção'}
              </span>
              <span className="flex size-8 items-center justify-center rounded-full border border-rose-400/40 bg-rose-400/12 text-rose-300 transition-all duration-300 group-hover:translate-x-1 group-hover:bg-rose-500 group-hover:text-white">
                <ArrowRight className="size-4" />
              </span>
            </div>
          </button>
        </div>
      </section>
    </main>
  )
}
