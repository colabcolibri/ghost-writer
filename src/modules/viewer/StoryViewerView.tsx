import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Loader2,
  Minus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import {
  AppDialog,
  Badge,
  Button,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from '@/components'
import { AppLanguageToggle, useI18n } from '@/i18n'
import { resolveParagraphTypography } from '@/lib/editorial-typography'
import { resolveBookImageStyle } from '@/lib/image-filter-engine'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import {
  groupEditorialBlocks,
  renderInlineMarkdown,
  splitMarkdownParagraphs,
  stripMarkdownFormatting,
  TEXT_ALIGN_CLASS,
  WEB_BESIDE_WIDTH_CLASS,
  WEB_IMAGE_HEIGHT_CLASS,
} from '@/lib/markdown-utils'
import {
  fetchPublishedStory,
  fetchPublishedStoryTranslation,
  type PublishedStoryBundle,
  type PublishedStoryTranslation,
  resolvePublishedAssetUrl,
} from '@/lib/published-stories'
import { cn } from '@/lib/utils'

type ReaderTheme = 'paper' | 'sepia' | 'night'

interface StoryViewerViewProps {
  storyId: string
  onBackHome: () => void
  onOpenStudio?: (bookId: string) => void
}

const READER_THEMES: Record<
  ReaderTheme,
  {
    wrapper: string
    header: string
    footer: string
    muted: string
    card: string
    swatchBg: string
    swatchText: string
  }
> = {
  paper: {
    wrapper: 'bg-[#fcfaf5] text-[#1f1c18]',
    header: 'bg-[#fcfaf5]/95 border-[#e8e1d5] text-[#1f1c18]',
    footer: 'bg-[#fcfaf5]/95 border-[#e8e1d5] text-[#1f1c18]',
    muted: 'text-[#6c6458]',
    card: 'bg-[#f4efe5] border-[#e2d8c7]',
    swatchBg: '#fcfaf5',
    swatchText: '#1f1c18',
  },
  sepia: {
    wrapper: 'bg-[#f3ead8] text-[#2c2219]',
    header: 'bg-[#f3ead8]/95 border-[#dfd1b8] text-[#2c2219]',
    footer: 'bg-[#f3ead8]/95 border-[#dfd1b8] text-[#2c2219]',
    muted: 'text-[#6e5b46]',
    card: 'bg-[#eadec7] border-[#d8c7aa]',
    swatchBg: '#f3ead8',
    swatchText: '#2c2219',
  },
  night: {
    wrapper: 'bg-[#141413] text-[#e7e2d8]',
    header: 'bg-[#141413]/95 border-[#2b2926] text-[#e7e2d8]',
    footer: 'bg-[#141413]/95 border-[#2b2926] text-[#e7e2d8]',
    muted: 'text-[#9e9689]',
    card: 'bg-[#1e1d1b] border-[#302e2a]',
    swatchBg: '#141413',
    swatchText: '#e7e2d8',
  },
}

export function StoryViewerView({
  storyId,
  onBackHome,
  onOpenStudio,
}: StoryViewerViewProps) {
  const { t, locale } = useI18n()
  const [bundle, setBundle] = useState<PublishedStoryBundle | null>(null)
  const [translation, setTranslation] = useState<PublishedStoryTranslation | null>(null)
  const [storyLang, setStoryLang] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null)
  const [tocOpen, setTocOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [fontSize, setFontSize] = useState(18)
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('paper')
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fetchPublishedStory(storyId)
      .then((data) => {
        if (cancelled) return
        setBundle(data)
        const ordered = [...data.meta.chapters].sort((a, b) => a.order - b.order)
        const savedChapter = window.localStorage.getItem(`story-progress:${storyId}`)
        const found = ordered.find((c) => c.id === savedChapter)
        setActiveChapterId(found?.id || ordered[0]?.id || null)

        const defaultLang = data.meta.language || 'pt-BR'
        const savedLang = window.localStorage.getItem(`story-lang:${storyId}`)
        const hasSavedLang = data.availableLanguages?.some((l) => l.code === savedLang)
        const hasLocaleLang = data.availableLanguages?.some((l) => l.code === locale)
        setStoryLang(
          hasSavedLang && savedLang
            ? savedLang
            : hasLocaleLang
              ? locale
              : defaultLang,
        )
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'unavailable')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [storyId])

  useEffect(() => {
    if (!bundle || !storyLang) return
    const defaultLang = bundle.meta.language || 'pt-BR'
    window.localStorage.setItem(`story-lang:${storyId}`, storyLang)
    if (storyLang === defaultLang) {
      setTranslation(null)
      return
    }
    let cancelled = false
    fetchPublishedStoryTranslation(storyId, storyLang)
      .then((tr) => {
        if (!cancelled) setTranslation(tr)
      })
      .catch(() => {
        if (!cancelled) setTranslation(null)
      })
    return () => {
      cancelled = true
    }
  }, [bundle, storyId, storyLang])

  const orderedChapters = useMemo(() => {
    if (!bundle) return []
    return [...bundle.meta.chapters].sort((a, b) => a.order - b.order)
  }, [bundle])

  const activeIndex = orderedChapters.findIndex((c) => c.id === activeChapterId)
  const activeChapter = activeIndex >= 0 ? orderedChapters[activeIndex] : null
  const prevChapter = activeIndex > 0 ? orderedChapters[activeIndex - 1] : null
  const nextChapter =
    activeIndex >= 0 && activeIndex < orderedChapters.length - 1
      ? orderedChapters[activeIndex + 1]
      : null

  const progressPct =
    orderedChapters.length > 0 && activeIndex >= 0
      ? Math.round(((activeIndex + 1) / orderedChapters.length) * 100)
      : 0

  function selectChapter(chapterId: string) {
    setActiveChapterId(chapterId)
    window.localStorage.setItem(`story-progress:${storyId}`, chapterId)
    setTocOpen(false)
    const viewport = scrollContainerRef.current?.querySelector(
      '[data-slot="scroll-area-viewport"]',
    )
    if (viewport) viewport.scrollTop = 0
  }

  const themeLabels: Record<ReaderTheme, string> = {
    paper: t('viewer.themePaper'),
    sepia: t('viewer.themeSepia'),
    night: t('viewer.themeNight'),
  }
  const themeStyle = READER_THEMES[readerTheme]

  if (loading) {
    return (
      <div className="bg-background flex h-dvh items-center justify-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        {t('viewer.loadingStory')}
      </div>
    )
  }

  if (error || !bundle || !activeChapter) {
    return (
      <div className="bg-background flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          {error || t('viewer.unavailable')}
        </p>
        <Button variant="outline" onClick={onBackHome}>
          <ArrowLeft className="size-4" />
          {t('viewer.backHome')}
        </Button>
      </div>
    )
  }

  const getChapterTitle = (ch: { id: string; title: string }) =>
    translation?.chapterTitles?.[ch.id] || ch.title
  const displayTitle = translation?.title || bundle.meta.coverConfig?.title || bundle.meta.title
  const displaySubtitle =
    translation?.subtitle || bundle.meta.coverConfig?.subtitle || bundle.meta.subtitle
  const displayDescription = translation?.description || bundle.meta.description
  const rawContent =
    translation?.chaptersContent[activeChapter.id] ??
    bundle.chaptersContent[activeChapter.id] ??
    ''
  const blocks = splitMarkdownParagraphs(rawContent)
  const coverImageName = bundle.meta.coverConfig?.imageName
  const coverImageUrl = coverImageName
    ? resolvePublishedAssetUrl(bundle.meta.id, coverImageName)
    : null
  const availableLanguages = bundle.availableLanguages || []

  return (
    <div
      className={cn(
        'flex h-dvh max-h-dvh flex-col overflow-hidden transition-colors',
        themeStyle.wrapper,
      )}
    >
      {/* PROGRESS + HEADER (FIXED) */}
      <div className="bg-primary/15 h-1 w-full shrink-0">
        <div
          className="bg-primary h-full transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <header
        className={cn(
          'flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur-sm sm:px-6',
          themeStyle.header,
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBackHome}
            className="h-8 shrink-0 px-2 text-xs sm:px-2.5"
            title={t('common.home')}
          >
            <ArrowLeft className="size-4 sm:size-3.5" />
            <span className="hidden sm:inline">{t('common.home')}</span>
          </Button>
          <span className="hidden opacity-30 sm:inline">|</span>
          <BookOpen className="hidden size-4 shrink-0 opacity-75 sm:inline" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-sm font-semibold">
              {translation?.title || bundle.meta.title}
            </p>
            <p className={cn('truncate text-xs', themeStyle.muted)}>
              {getChapterTitle(activeChapter)} · {progressPct}%
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTocOpen(true)}
            className="h-8 px-2.5 text-xs"
            title={t('viewer.toc')}
          >
            <List className="size-3.5" />
            <span className="hidden sm:inline">{t('viewer.toc')}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setSettingsOpen(true)}
            className="h-8 px-2.5 text-xs"
            title={t('viewer.readerSettingsTitle')}
          >
            <SlidersHorizontal className="size-3.5" />
            <span className="font-serif font-semibold">Aa</span>
            <span className="hidden md:inline">· {t('viewer.readerSettings')}</span>
          </Button>

          {onOpenStudio && (
            <Button
              variant="ghost"
              size="sm"
              className="hidden h-8 text-xs md:inline-flex"
              onClick={() => onOpenStudio(bundle.meta.id)}
            >
              {t('viewer.editInStudio')}
            </Button>
          )}
        </div>
      </header>

      {/* BODY (SCROLLABLE SHADCN SCROLLAREA) */}
      <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-hidden">
        <ScrollArea className="h-full">
          <main className="mx-auto max-w-2xl px-4 py-7 sm:px-6 sm:py-10 md:py-12">
            {activeChapter.kind === 'cover' ? (
              <div className="flex flex-col items-center space-y-5 text-center sm:space-y-6">
                {coverImageUrl && (
                  <div className="w-full max-w-[220px] overflow-hidden rounded-xl border shadow-xl sm:max-w-xs md:max-w-sm">
                    <img
                      src={coverImageUrl}
                      alt={displayTitle}
                      className="aspect-[3/4] w-full object-cover"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Badge variant="outline">{t('viewer.onlineEdition')}</Badge>
                  <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                    {displayTitle}
                  </h1>
                  {displaySubtitle && (
                    <p className={cn('font-serif text-lg italic', themeStyle.muted)}>
                      {displaySubtitle}
                    </p>
                  )}
                  {(bundle.meta.coverConfig?.author || bundle.meta.author) && (
                    <p className="pt-1 text-sm font-medium tracking-wide uppercase opacity-80">
                      {bundle.meta.coverConfig?.author || bundle.meta.author}
                    </p>
                  )}
                </div>
                {displayDescription && (
                  <p className={cn('max-w-lg text-sm leading-relaxed', themeStyle.muted)}>
                    {displayDescription}
                  </p>
                )}
                {nextChapter && (
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Button size="lg" onClick={() => selectChapter(nextChapter.id)}>
                      {t('viewer.startReading')}
                      <ChevronRight className="size-4" />
                    </Button>
                    <Button variant="outline" size="lg" onClick={() => setTocOpen(true)}>
                      <List className="size-4" />
                      {t('viewer.viewToc')}
                    </Button>
                  </div>
                )}
              </div>
            ) : activeChapter.kind === 'toc' ? (
              <div className="space-y-6">
                <div className="space-y-1 border-b pb-4">
                  <p className={cn('text-xs uppercase tracking-widest', themeStyle.muted)}>
                    {t('viewer.tocSubtitle')}
                  </p>
                  <h1 className="font-serif text-3xl font-semibold">{t('viewer.toc')}</h1>
                </div>
                <div className="space-y-2">
                  {orderedChapters
                    .filter((ch) => ch.kind !== 'cover' && ch.kind !== 'toc')
                    .map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => selectChapter(ch.id)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors hover:opacity-90 cursor-pointer',
                          themeStyle.card,
                        )}
                      >
                        <span className="font-serif text-base font-medium">
                          {getChapterTitle(ch)}
                        </span>
                        <ChevronRight className="size-4 opacity-60" />
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <article
                className={cn(
                  'font-serif leading-[1.78]',
                  resolveParagraphTypography(bundle.meta.layoutConfig).alignClass,
                )}
                style={{
                  ...resolveParagraphTypography(bundle.meta.layoutConfig).proseStyle,
                  fontSize: `${fontSize}px`,
                }}
              >
                {groupEditorialBlocks(blocks).map((block, idx) => {
                  if (block.type === 'divider') {
                    return <hr key={idx} className="my-8 border-current/15" />
                  }

                  if (block.type === 'image-beside') {
                    const { image, paragraphs } = block
                    const src = resolvePublishedAssetUrl(bundle.meta.id, image.rawSrc)
                    const isRight = image.mode === 'right'
                    const imageStyle = resolveBookImageStyle(bundle.meta.layoutConfig)
                    const showCaptions = imageStyle.showCaptions !== false
                    return (
                      <div key={idx} className="my-6 flow-root sm:my-8">
                        <figure
                          className={cn(
                            'mb-4 space-y-2 text-center sm:mb-3',
                            isRight ? 'sm:float-right sm:ml-6' : 'sm:float-left sm:mr-6',
                            WEB_BESIDE_WIDTH_CLASS[image.size],
                          )}
                        >
                          <EditorialImage
                            src={src}
                            alt={image.caption || activeChapter.title}
                            imageStyle={imageStyle}
                            frameClassName="w-full"
                            className="mx-auto w-full object-contain"
                          />
                          {showCaptions && image.caption && (
                            <figcaption className={cn('text-xs italic', themeStyle.muted)}>
                              {image.caption}
                            </figcaption>
                          )}
                        </figure>
                        {paragraphs.map((pText, pIdx) => (
                          <p
                            key={pIdx}
                            className={cn('text-pretty', pIdx > 0 && 'mt-4')}
                          >
                            {renderInlineMarkdown(pText)}
                          </p>
                        ))}
                      </div>
                    )
                  }

                  if (block.type === 'image') {
                    const { image } = block
                    const src = resolvePublishedAssetUrl(bundle.meta.id, image.rawSrc)
                    const imageStyle = resolveBookImageStyle(bundle.meta.layoutConfig)
                    const showCaptions = imageStyle.showCaptions !== false
                    return (
                      <figure key={idx} className="my-6 space-y-2 text-center sm:my-8">
                        <EditorialImage
                          src={src}
                          alt={image.caption || activeChapter.title}
                          imageStyle={imageStyle}
                          className={cn(
                            'mx-auto w-auto max-w-full object-contain',
                            WEB_IMAGE_HEIGHT_CLASS[image.size],
                          )}
                        />
                        {showCaptions && image.caption && (
                          <figcaption className={cn('text-xs italic', themeStyle.muted)}>
                            {image.caption}
                          </figcaption>
                        )}
                      </figure>
                    )
                  }

                  if (block.type === 'heading' && block.level === 1) {
                    return (
                      <h1
                        key={idx}
                        className={cn(
                          'mb-5 font-serif text-2xl font-semibold tracking-tight sm:mb-6 sm:text-3xl md:text-4xl',
                          block.align && TEXT_ALIGN_CLASS[block.align],
                        )}
                      >
                        {stripMarkdownFormatting(block.text)}
                      </h1>
                    )
                  }
                  if (block.type === 'heading' && block.level === 2) {
                    return (
                      <h2
                        key={idx}
                        className={cn(
                          'mt-7 mb-4 font-serif text-xl font-semibold tracking-tight sm:mt-8 sm:mb-5 sm:text-2xl',
                          block.align && TEXT_ALIGN_CLASS[block.align],
                        )}
                      >
                        {stripMarkdownFormatting(block.text)}
                      </h2>
                    )
                  }
                  if (block.type === 'heading' && block.level === 3) {
                    return (
                      <h3
                        key={idx}
                        className={cn(
                          'mt-6 mb-3 font-serif text-xl font-semibold',
                          block.align && TEXT_ALIGN_CLASS[block.align],
                        )}
                      >
                        {stripMarkdownFormatting(block.text)}
                      </h3>
                    )
                  }

                  if (block.type === 'blockquote') {
                    return (
                      <blockquote
                        key={idx}
                        className={cn(
                          'my-6 border-l-2 border-current/25 pl-4 italic space-y-2',
                          themeStyle.muted,
                          block.align && TEXT_ALIGN_CLASS[block.align],
                        )}
                      >
                        {block.lines.map((line, lineIdx) => (
                          <p key={lineIdx}>{renderInlineMarkdown(line)}</p>
                        ))}
                      </blockquote>
                    )
                  }

                  if (block.type === 'list') {
                    if (block.ordered) {
                      return (
                        <ol
                          key={idx}
                          start={block.start || 1}
                          className="my-5 list-decimal space-y-2 pl-7"
                        >
                          {block.items.map((item, itemIdx) => (
                            <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
                          ))}
                        </ol>
                      )
                    }
                    return (
                      <ul key={idx} className="my-5 list-disc space-y-2 pl-6">
                        {block.items.map((item, itemIdx) => (
                          <li key={itemIdx}>{renderInlineMarkdown(item)}</li>
                        ))}
                      </ul>
                    )
                  }

                  return (
                    <p
                      key={idx}
                      className={cn(
                        'mb-5 text-pretty',
                        block.align && TEXT_ALIGN_CLASS[block.align],
                      )}
                    >
                      {renderInlineMarkdown(block.text)}
                    </p>
                  )
                })}
              </article>
            )}
          </main>
        </ScrollArea>
      </div>

      {/* FOOTER (FIXED) */}
      {activeChapter.kind !== 'cover' && (
        <footer
          className={cn(
            'shrink-0 border-t px-3 py-2.5 backdrop-blur-sm sm:px-6 sm:py-3',
            themeStyle.footer,
          )}
        >
          <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
            {prevChapter ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => selectChapter(prevChapter.id)}
                className="min-w-0 justify-start truncate px-2.5 sm:px-3"
              >
                <ChevronLeft className="size-4 shrink-0" />
                <span className="truncate">{getChapterTitle(prevChapter)}</span>
              </Button>
            ) : (
              <div />
            )}

            <span className={cn('text-[11px] tabular-nums sm:text-xs', themeStyle.muted)}>
              {activeIndex + 1}/{orderedChapters.length}
            </span>

            {nextChapter ? (
              <Button
                size="sm"
                onClick={() => selectChapter(nextChapter.id)}
                className="min-w-0 justify-end truncate px-2.5 sm:px-3"
              >
                <span className="truncate">{getChapterTitle(nextChapter)}</span>
                <ChevronRight className="size-4 shrink-0" />
              </Button>
            ) : (
              <div />
            )}
          </div>
        </footer>
      )}

      <AppDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title={t('viewer.readerSettingsTitle')}
        description={t('viewer.readerSettingsDesc')}
        footer={
          <Button variant="outline" onClick={() => setSettingsOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold tracking-wider uppercase opacity-70">
              {t('viewer.appearanceSection')}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.keys(READER_THEMES) as ReaderTheme[]).map((key) => {
                const isSelected = readerTheme === key
                const swatch = READER_THEMES[key]
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setReaderTheme(key)}
                    className={cn(
                      'flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all cursor-pointer',
                      isSelected
                        ? 'border-primary ring-primary/30 ring-2'
                        : 'hover:border-foreground/30',
                    )}
                    style={{ backgroundColor: swatch.swatchBg, color: swatch.swatchText }}
                  >
                    <span className="font-serif text-xl font-semibold">Aa</span>
                    <span className="text-xs font-medium">{themeLabels[key]}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-semibold tracking-wider uppercase opacity-70">
              {t('viewer.fontSizeSection')}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                onClick={() => setFontSize((s) => Math.max(14, s - 1))}
                title={t('viewer.decreaseFont')}
              >
                <Minus className="size-3.5" />
              </Button>
              <span className="w-12 text-center text-sm font-medium tabular-nums">
                {fontSize}px
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                title={t('viewer.increaseFont')}
              >
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wider uppercase opacity-70">
              {t('viewer.languagesSection')}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">{t('viewer.storyLanguageLabel')}</p>
                <p className="text-muted-foreground text-xs">{t('viewer.storyLanguageHelp')}</p>
              </div>
              {availableLanguages.length > 1 ? (
                <Select value={storyLang} onValueChange={setStoryLang}>
                  <SelectTrigger className="h-8 w-36 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableLanguages.map((lang) => (
                      <SelectItem key={lang.code} value={lang.code}>
                        {lang.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Badge variant="secondary">
                  {availableLanguages[0]?.label || bundle.meta.language || 'pt-BR'}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">{t('common.languageLabel')}</p>
                <p className="text-muted-foreground text-xs">{t('viewer.uiLanguageHelp')}</p>
              </div>
              <AppLanguageToggle showLabel={false} />
            </div>
          </div>
        </div>
      </AppDialog>

      <AppDialog
        open={tocOpen}
        onOpenChange={setTocOpen}
        title={t('viewer.tocTitle')}
        description={displayTitle}
        footer={
          <Button variant="outline" onClick={() => setTocOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-1.5">
          {orderedChapters.map((ch) => {
            const isCurrent = ch.id === activeChapter.id
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => selectChapter(ch.id)}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors cursor-pointer',
                  isCurrent
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'hover:bg-accent',
                )}
              >
                <span className="truncate">{getChapterTitle(ch)}</span>
                {isCurrent && (
                  <Badge variant="secondary" className="ml-2 text-xs">
                    {t('viewer.currentBadge')}
                  </Badge>
                )}
              </button>
            )
          })}
        </div>
      </AppDialog>
    </div>
  )
}
