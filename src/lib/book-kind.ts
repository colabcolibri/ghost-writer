import type { TranslationKey } from '@/i18n'
import type { BookKind, BookMeta } from '@/types/book'

export interface BookKindLabels {
  threadsNav: string
  castNav: string
  illustrationsNav: string
  storyMapTab: string
  charactersTab: string
  charactersTitle: string
  charactersSubtitle: string
  threadsTab: string
  threadsSubtitle: string
  canonTitle: string
  addCanon: string
  emptyCanon: string
  illustrationsTitle: string
}

export function resolveBookKind(meta?: Pick<BookMeta, 'bookKind'> | null): BookKind {
  return meta?.bookKind === 'nonfiction' ? 'nonfiction' : 'fiction'
}

export function getBookKindLabels(
  kind: BookKind,
  t: (key: TranslationKey) => string,
): BookKindLabels {
  if (kind === 'nonfiction') {
    return {
      threadsNav: t('bookKind.nonfiction.threadsNav'),
      castNav: t('bookKind.nonfiction.castNav'),
      illustrationsNav: t('bookKind.nonfiction.illustrationsNav'),
      storyMapTab: t('bookKind.nonfiction.storyMapTab'),
      charactersTab: t('bookKind.nonfiction.charactersTab'),
      charactersTitle: t('bookKind.nonfiction.charactersTitle'),
      charactersSubtitle: t('bookKind.nonfiction.charactersSubtitle'),
      threadsTab: t('bookKind.nonfiction.threadsTab'),
      threadsSubtitle: t('bookKind.nonfiction.threadsSubtitle'),
      canonTitle: t('bookKind.nonfiction.canonTitle'),
      addCanon: t('bookKind.nonfiction.addCanon'),
      emptyCanon: t('bookKind.nonfiction.emptyCanon'),
      illustrationsTitle: t('bookKind.nonfiction.illustrationsTitle'),
    }
  }

  return {
    threadsNav: t('sidebar.threads'),
    castNav: t('inspector.tabCast'),
    illustrationsNav: t('sidebar.illustrations'),
    storyMapTab: t('overview.tabStoryMap'),
    charactersTab: t('overview.tabCharacters'),
    charactersTitle: t('overview.charactersTitle'),
    charactersSubtitle: t('overview.charactersSubtitle'),
    threadsTab: t('threads.tabThreads'),
    threadsSubtitle: t('threads.subtitle'),
    canonTitle: t('threads.canonTitle'),
    addCanon: t('threads.addCanon'),
    emptyCanon: t('threads.emptyCanon'),
    illustrationsTitle: t('illustrations.title'),
  }
}
