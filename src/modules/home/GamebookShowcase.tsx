import { Download, GitFork, Play } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import { GITHUB_REPO_URL, showcaseGamebook } from '@/lib/showcase-gamebook'

export function PlayGamebookLink({ inHero = false }: { inHero?: boolean }) {
  const { t } = useI18n()
  return (
    <Button
      variant={inHero ? 'outline' : 'default'}
      nativeButton={false}
      render={<a href={showcaseGamebook.reader} />}
      className="h-11 rounded-full px-5"
    >
      <Play className="size-4" />
      {inHero ? t('home.playGamebook') : t('home.playNow')}
    </Button>
  )
}

export function GamebookShowcase() {
  const { t, locale } = useI18n()
  const guide = locale === 'en' ? 'gamebooks' : 'ficcao-interativa'
  return (
    <section
      id="livro-jogo"
      aria-labelledby="gamebook-title"
      className="border-border/70 bg-card/70 relative isolate flex scroll-mt-20 flex-col gap-5 overflow-hidden rounded-2xl border p-5 sm:p-6 md:flex-row md:items-center md:justify-between"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-teal-500/10 to-transparent"
      />
      <div className="max-w-2xl space-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.15em] text-teal-800 uppercase dark:text-teal-300">
          <GitFork className="size-4" />
          {t('home.gamebookFormat')}
        </p>
        <h2
          id="gamebook-title"
          className="font-serif text-3xl leading-tight tracking-tight sm:text-4xl"
          lang="pt-BR"
        >
          {showcaseGamebook.title}
        </h2>
        <p className="text-foreground/90 leading-relaxed">{t('home.gamebookStory')}</p>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {t('home.gamebookWorkflow')}{' '}
          <a
            className="text-foreground underline underline-offset-4"
            href={`${GITHUB_REPO_URL}/blob/main/docs/${guide}.md`}
          >
            {t('home.gamebookGuide')}
          </a>
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-col">
        <PlayGamebookLink />
        <Button
          variant="ghost"
          nativeButton={false}
          render={<a href={showcaseGamebook.print} download />}
          className="rounded-full"
        >
          <Download className="size-4" />
          {t('home.gamebookPdf')}
        </Button>
      </div>
    </section>
  )
}
