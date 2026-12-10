import type {
  ReaderFontChoice,
  ReaderMeasureId,
  ReaderProgressState,
  ReaderReadingMode,
  ReaderThemeId,
} from './reader-types'

const STORAGE_PREFIX = 'gw-reader:v1:'

const DEFAULT_PROGRESS: ReaderProgressState = {
  chapterId: null,
  scrollRatio: 0,
  completedChapters: [],
  completedPages: [],
  bookmarks: [],
  theme: 'book',
  fontFamily: 'book',
  fontSize: 18,
  measure: 'comfortable',
  readingMode: 'chapter',
  updatedAt: new Date(0).toISOString(),
}

function isValidTheme(val: unknown): val is ReaderThemeId {
  return val === 'book' || val === 'light' || val === 'sepia' || val === 'night'
}

function isValidMeasure(val: unknown): val is ReaderMeasureId {
  return val === 'compact' || val === 'comfortable' || val === 'wide'
}

function isValidReadingMode(val: unknown): val is ReaderReadingMode {
  return val === 'chapter' || val === 'continuous' || val === 'paged'
}

function isValidFontChoice(val: unknown): val is ReaderFontChoice {
  return (
    val === 'book' ||
    val === 'newsreader' ||
    val === 'eb-garamond' ||
    val === 'lora' ||
    val === 'merriweather' ||
    val === 'inter'
  )
}

export function loadReaderProgress(bookId: string): ReaderProgressState {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${bookId}`)
    if (!raw) {
      // Migrate legacy chapter/lang keys if present
      const legacyChapter = window.localStorage.getItem(`story-progress:${bookId}`)
      const legacyLang = window.localStorage.getItem(`story-lang:${bookId}`)
      return {
        ...DEFAULT_PROGRESS,
        chapterId: legacyChapter || null,
        lang: legacyLang || undefined,
      }
    }
    const parsed = JSON.parse(raw) as Partial<ReaderProgressState>
    return {
      chapterId: typeof parsed.chapterId === 'string' ? parsed.chapterId : null,
      scrollRatio:
        typeof parsed.scrollRatio === 'number' && Number.isFinite(parsed.scrollRatio)
          ? Math.min(1, Math.max(0, parsed.scrollRatio))
          : 0,
      completedChapters: Array.isArray(parsed.completedChapters)
        ? parsed.completedChapters.filter((x): x is string => typeof x === 'string')
        : [],
      completedPages: Array.isArray(parsed.completedPages)
        ? parsed.completedPages.filter((x): x is string => typeof x === 'string')
        : [],
      bookmarks: Array.isArray(parsed.bookmarks)
        ? parsed.bookmarks.filter(
            (b): b is { chapterId: string; chapterTitle: string; savedAt: string } =>
              Boolean(b && typeof b.chapterId === 'string' && typeof b.chapterTitle === 'string'),
          )
        : [],
      theme: isValidTheme(parsed.theme) ? parsed.theme : 'book',
      fontFamily: isValidFontChoice(parsed.fontFamily) ? parsed.fontFamily : 'book',
      fontSize:
        typeof parsed.fontSize === 'number' && parsed.fontSize >= 14 && parsed.fontSize <= 26
          ? parsed.fontSize
          : 18,
      measure: isValidMeasure(parsed.measure) ? parsed.measure : 'comfortable',
      readingMode: isValidReadingMode(parsed.readingMode) ? parsed.readingMode : 'chapter',
      lang: typeof parsed.lang === 'string' ? parsed.lang : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return { ...DEFAULT_PROGRESS }
  }
}

export function saveReaderProgress(
  bookId: string,
  state: ReaderProgressState,
): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${bookId}`,
      JSON.stringify({ ...state, updatedAt: new Date().toISOString() }),
    )
  } catch {
    // Ignore storage quota errors
  }
}
