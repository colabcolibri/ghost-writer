import { canonCategoryId } from '@/lib/canon-categories'
import type { TranslationKey } from '@/i18n'
import type {
  BookChapter,
  BookKind,
  CoherenceIssue,
  CoherenceIssueStatus,
  NarrativeThread,
  NarrativeThreadKind,
  NarrativeThreadStatus,
  ThreadBeatKind,
} from '@/types/book'

export interface KindVisual {
  badgeClass: string
}

export interface StatusVisual {
  badgeClass: string
  dotClass: string
  accentBorderClass: string
}

export interface BeatVisual {
  badgeClass: string
  nodeClass: string
  railClass: string
}

export interface SeverityVisual {
  badgeClass: string
  accentBorderClass: string
}

export const THREAD_KIND_VISUALS: Record<NarrativeThreadKind, KindVisual> = {
  plot: {
    badgeClass:
      'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
  character_arc: {
    badgeClass:
      'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  mystery: {
    badgeClass:
      'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300',
  },
  theme: {
    badgeClass:
      'border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  },
  object: {
    badgeClass:
      'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
}

export const THREAD_STATUS_VISUALS: Record<NarrativeThreadStatus, StatusVisual> = {
  open: {
    badgeClass:
      'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    accentBorderClass: 'border-l-amber-500',
  },
  developing: {
    badgeClass:
      'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300',
    dotClass: 'bg-sky-500',
    accentBorderClass: 'border-l-sky-500',
  },
  ongoing: {
    badgeClass:
      'border-violet-500/35 bg-violet-500/12 text-violet-800 dark:text-violet-300',
    dotClass: 'bg-violet-500',
    accentBorderClass: 'border-l-violet-500',
  },
  resolved: {
    badgeClass:
      'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
    accentBorderClass: 'border-l-emerald-500',
  },
  abandoned: {
    badgeClass:
      'border-muted-foreground/30 bg-muted text-muted-foreground',
    dotClass: 'bg-muted-foreground/60',
    accentBorderClass: 'border-l-muted-foreground/40',
  },
}

export const BEAT_KIND_VISUALS: Record<ThreadBeatKind, BeatVisual> = {
  planted: {
    badgeClass:
      'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300',
    nodeClass: 'border-sky-500 bg-sky-500',
    railClass:
      'border-sky-500/35 bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-300',
  },
  developed: {
    badgeClass:
      'border-border bg-secondary/70 text-foreground/80',
    nodeClass: 'border-muted-foreground/70 bg-background',
    railClass:
      'border-border bg-secondary/50 text-foreground/80 hover:bg-accent',
  },
  twist: {
    badgeClass:
      'border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-300',
    nodeClass: 'border-amber-500 bg-amber-500',
    railClass:
      'border-amber-500/40 bg-amber-500/12 text-amber-800 hover:bg-amber-500/22 dark:text-amber-300',
  },
  resolved: {
    badgeClass:
      'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
    nodeClass: 'border-emerald-500 bg-emerald-500',
    railClass:
      'border-emerald-500/40 bg-emerald-500/12 text-emerald-800 hover:bg-emerald-500/22 dark:text-emerald-300',
  },
}

export const ISSUE_SEVERITY_VISUALS: Record<CoherenceIssue['severity'], SeverityVisual> = {
  inconsistency: {
    badgeClass:
      'border-rose-500/40 bg-rose-500/15 text-rose-800 dark:text-rose-300',
    accentBorderClass: 'border-l-rose-500',
  },
  warning: {
    badgeClass:
      'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
    accentBorderClass: 'border-l-amber-500',
  },
  suggestion: {
    badgeClass:
      'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300',
    accentBorderClass: 'border-l-sky-500',
  },
}

export const ISSUE_STATUS_VISUALS: Record<CoherenceIssueStatus, string> = {
  open: 'border-border bg-secondary text-foreground',
  resolved:
    'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
  intentional:
    'border-violet-500/35 bg-violet-500/12 text-violet-800 dark:text-violet-300',
}

export interface CanonCategoryVisual {
  badgeClass: string
  accentBorderClass: string
}

const DEFAULT_CANON_VISUAL: CanonCategoryVisual = {
  badgeClass: 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300',
  accentBorderClass: 'border-l-amber-500/75',
}

export const CANON_CATEGORY_VISUALS: Record<string, CanonCategoryVisual> = {
  world: {
    badgeClass: 'border-teal-500/35 bg-teal-500/12 text-teal-800 dark:text-teal-300',
    accentBorderClass: 'border-l-teal-500',
  },
  geography: {
    badgeClass: 'border-teal-500/35 bg-teal-500/12 text-teal-800 dark:text-teal-300',
    accentBorderClass: 'border-l-teal-500',
  },
  location: {
    badgeClass: 'border-teal-500/35 bg-teal-500/12 text-teal-800 dark:text-teal-300',
    accentBorderClass: 'border-l-teal-500',
  },
  rule: {
    badgeClass: 'border-indigo-500/35 bg-indigo-500/12 text-indigo-800 dark:text-indigo-300',
    accentBorderClass: 'border-l-indigo-500',
  },
  world_rule: {
    badgeClass: 'border-indigo-500/35 bg-indigo-500/12 text-indigo-800 dark:text-indigo-300',
    accentBorderClass: 'border-l-indigo-500',
  },
  timeline: {
    badgeClass: 'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300',
    accentBorderClass: 'border-l-sky-500',
  },
  calendar: {
    badgeClass: 'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300',
    accentBorderClass: 'border-l-sky-500',
  },
  character: {
    badgeClass: 'border-rose-500/35 bg-rose-500/12 text-rose-800 dark:text-rose-300',
    accentBorderClass: 'border-l-rose-500',
  },
  organization: {
    badgeClass: 'border-violet-500/35 bg-violet-500/12 text-violet-800 dark:text-violet-300',
    accentBorderClass: 'border-l-violet-500',
  },
  object: {
    badgeClass: 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300',
    accentBorderClass: 'border-l-amber-500',
  },
  terminology: {
    badgeClass: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
    accentBorderClass: 'border-l-emerald-500',
  },
  plot_fact: {
    badgeClass: 'border-violet-500/35 bg-violet-500/12 text-violet-800 dark:text-violet-300',
    accentBorderClass: 'border-l-violet-500',
  },
  thesis: {
    badgeClass: 'border-indigo-500/35 bg-indigo-500/12 text-indigo-800 dark:text-indigo-300',
    accentBorderClass: 'border-l-indigo-500',
  },
  principle: {
    badgeClass: 'border-teal-500/35 bg-teal-500/12 text-teal-800 dark:text-teal-300',
    accentBorderClass: 'border-l-teal-500',
  },
  evidence: {
    badgeClass: 'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300',
    accentBorderClass: 'border-l-sky-500',
  },
  case_study: {
    badgeClass: 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300',
    accentBorderClass: 'border-l-amber-500',
  },
}

export function getCanonCategoryVisual(category?: string): CanonCategoryVisual {
  if (!category) return DEFAULT_CANON_VISUAL
  return CANON_CATEGORY_VISUALS[canonCategoryId(category.toLowerCase())] ?? DEFAULT_CANON_VISUAL
}

export function getThreadKindLabel(
  kind: NarrativeThreadKind,
  bookKind: BookKind,
  t: (key: TranslationKey) => string,
  locale: string,
): string {
  const isEn = locale === 'en'
  if (bookKind === 'nonfiction') {
    const nfMap: Record<NarrativeThreadKind, string> = {
      plot: isEn ? 'Core Pillar' : 'Pilar Central',
      character_arc: isEn ? 'Practice Arc' : 'Jornada Prática',
      mystery: isEn ? 'Open Question' : 'Questão Aberta',
      theme: isEn ? 'Theme' : 'Tema',
      object: isEn ? 'Concept Anchor' : 'Conceito-Âncora',
    }
    return nfMap[kind]
  }
  const map: Record<NarrativeThreadKind, string> = {
    plot: t('threads.kindPlot'),
    character_arc: t('threads.kindCharacterArc'),
    mystery: t('threads.kindMystery'),
    theme: t('threads.kindTheme'),
    object: t('threads.kindObject'),
  }
  return map[kind]
}

export function getThreadStatusLabel(
  status: NarrativeThreadStatus,
  t: (key: TranslationKey) => string,
): string {
  const map: Record<NarrativeThreadStatus, string> = {
    open: t('threads.statusOpen'),
    developing: t('threads.statusDeveloping'),
    ongoing: t('threads.statusOngoing'),
    resolved: t('threads.statusResolved'),
    abandoned: t('threads.statusAbandoned'),
  }
  return map[status]
}

export function getBeatKindLabel(
  kind: ThreadBeatKind,
  bookKind: BookKind,
  t: (key: TranslationKey) => string,
  locale: string,
): string {
  const isEn = locale === 'en'
  if (bookKind === 'nonfiction') {
    const nfMap: Record<ThreadBeatKind, string> = {
      planted: isEn ? 'Introduced' : 'Abertura',
      developed: isEn ? 'Developed' : 'Desenvolvido',
      twist: isEn ? 'Deepened' : 'Aprofundamento',
      resolved: isEn ? 'Closed' : 'Fechamento',
    }
    return nfMap[kind]
  }
  const map: Record<ThreadBeatKind, string> = {
    planted: t('threads.beatPlanted'),
    developed: t('threads.beatDeveloped'),
    twist: t('threads.beatTwist'),
    resolved: t('threads.beatResolved'),
  }
  return map[kind]
}

export function formatChapterRangeLabel(
  beats: NarrativeThread['beats'],
  chapterById: Map<string, BookChapter>,
  chapterOrderById: Map<string, number>,
  isEn: boolean,
): string | null {
  if (beats.length === 0) return null
  const ordered = [...beats].sort((a, b) => {
    const oa = chapterById.get(a.chapterId)?.order ?? Number.MAX_SAFE_INTEGER
    const ob = chapterById.get(b.chapterId)?.order ?? Number.MAX_SAFE_INTEGER
    return oa - ob
  })
  const formatOne = (chapterId: string) => {
    const num = chapterOrderById.get(chapterId)
    if (num) return isEn ? `Ch. ${num}` : `Cap. ${num}`
    return chapterById.get(chapterId)?.title || chapterId
  }
  const firstId = ordered[0].chapterId
  const lastId = ordered[ordered.length - 1].chapterId
  const firstLabel = formatOne(firstId)
  if (firstId === lastId) return firstLabel
  const lastLabel = formatOne(lastId)
  return firstLabel === lastLabel ? firstLabel : `${firstLabel} → ${lastLabel}`
}
