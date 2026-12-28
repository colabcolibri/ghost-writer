import { ArrowRight, ArrowUpRight, PenTool } from 'lucide-react'
import { BrandLogo, Button } from '@/components'
import { useI18n } from '@/i18n'
import type { HomeTrack } from './home-tracks'

interface HomeAuthorAndColophonProps {
  activePortal: HomeTrack
  isEn: boolean
  githubUrl: string
  creatorUrl: string
  onOpenStudio: () => void
  onSwitchPortal: (next: HomeTrack) => void
}

export function HomeAuthorAndColophon({
  activePortal,
  isEn,
  githubUrl,
  creatorUrl,
  onOpenStudio,
  onSwitchPortal,
}: HomeAuthorAndColophonProps) {
  const { t } = useI18n()

  return (
    <>
      {/* AUTHOR'S NOTE */}
      <section className="border-border/60 border-t py-14 md:py-18">
        <div className="grid gap-10 md:grid-cols-12 md:items-start">
          <div className="space-y-4 md:col-span-5">
            <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
              {t('home.authorNoteEyebrow')}
            </p>
            <h2 className="font-serif text-3xl leading-[1.14] font-normal tracking-tight text-balance">
              {t('home.authorNoteTitle')}
            </h2>
          </div>

          <div className="border-border/70 space-y-5 md:col-span-7 md:border-l md:pl-10">
            <p className="text-foreground/90 text-lg leading-[1.8]">
              {t('home.authorNoteP1')}
            </p>
            <p className="text-muted-foreground text-lg leading-[1.8]">
              {t('home.authorNoteP2')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-sm">
              <span className="font-serif text-foreground italic">
                —{' '}
                <a
                  href={creatorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-4 hover:underline"
                >
                  {t('home.creatorName')}
                </a>
              </span>
              <span className="text-muted-foreground opacity-40">·</span>
              <a
                href={githubUrl}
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

      {/* COLOPHON — FINAL INVITATION + PORTAL CROSSOVER */}
      <section className="border-border/60 border-t py-16 text-center md:py-20">
        <div className="mx-auto flex max-w-xl flex-col items-center space-y-6">
          <img
            src="./gw-logo.jpg"
            alt={t('labels.gwGhostWriter')}
            className="size-14 rounded-2xl border border-border/80 object-cover shadow-sm"
          />
          <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight text-balance sm:text-4xl">
            {t('home.finalCtaTitle')}
          </h2>
          <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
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
              onClick={() =>
                onSwitchPortal(activePortal === 'fiction' ? 'nonfiction' : 'fiction')
              }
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

      <footer className="border-border/50 border-t py-8">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <BrandLogo showWordmark={false} />
            <span>{t('home.footerLeft')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              {t('home.githubLabel')}
            </a>
            <span>·</span>
            <a
              href={creatorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              {t('home.creatorName')}
            </a>
          </div>
        </div>
      </footer>
    </>
  )
}
