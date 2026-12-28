import { ArrowRight, BookOpen } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import {
  type PublishedCatalogItem,
  resolvePublishedAssetUrl,
} from '@/lib/published-stories'
import { formatNumber } from '@/lib/text-metrics'

interface HomeFictionGalleryProps {
  isEn: boolean
  locale: 'pt-BR' | 'en'
  featuredStory: PublishedCatalogItem | null
  onOpenStory: (storyId: string) => void
}

export function HomeFictionGallery({
  isEn,
  locale,
  featuredStory,
  onOpenStory,
}: HomeFictionGalleryProps) {
  const { t } = useI18n()

  return (
    <>
      <section id="galeria" className="space-y-12 py-16 md:py-24">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl space-y-3">
            <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
              {t('home.galleryEyebrow')}
            </p>
            <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
              {t('home.galleryTitle')}
            </h2>
          </div>
          <p className="text-muted-foreground max-w-md text-lg leading-relaxed">
            {t('home.galleryDesc')}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-12">
          <figure className="group space-y-3 md:col-span-7">
            <div className="gallery-frame border-border/70 overflow-hidden rounded-2xl border">
              <img
                src="./published/a-arte-da-escuta/assets/mundo-nexalia.webp"
                alt={t('labels.nexLia')}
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
                alt={t('labels.guild')}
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
                alt={t('labels.festival')}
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
                alt={t('labels.theater')}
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

      {featuredStory && (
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
                  <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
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
                    <p className="text-muted-foreground max-w-xl text-base leading-relaxed sm:text-lg">
                      {displayDescription}
                    </p>
                  )}
                  <div className="text-muted-foreground flex flex-wrap items-center gap-5 font-mono text-sm">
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
    </>
  )
}
