import type { ChapterStatus } from '@/types/book'

export const CHAPTER_STATUS_META: Record<
  ChapterStatus,
  {
    label: string
    dotClass: string
    iconChipClass: string
    badgeVariant: 'secondary' | 'outline' | 'default'
  }
> = {
  ideia: {
    label: 'Ideia',
    dotClass: 'bg-stone-400',
    iconChipClass: 'bg-stone-500/12 text-stone-600 dark:text-stone-300',
    badgeVariant: 'outline',
  },
  rascunho: {
    label: 'Rascunho',
    dotClass: 'bg-amber-500',
    iconChipClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    badgeVariant: 'secondary',
  },
  revisao: {
    label: 'Em revisão',
    dotClass: 'bg-blue-500',
    iconChipClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
    badgeVariant: 'secondary',
  },
  pronto: {
    label: 'Pronto',
    dotClass: 'bg-emerald-600',
    iconChipClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    badgeVariant: 'default',
  },
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function estimateReadingMinutes(wordCount: number): number {
  return Math.max(1, Math.round(wordCount / 220))
}

export function formatNumber(value: number, locale = 'pt-BR'): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'pt-BR').format(value)
}

export function pluralize(
  count: number,
  singular: string,
  plural: string,
  locale = 'pt-BR',
): string {
  return `${formatNumber(count, locale)} ${count === 1 ? singular : plural}`
}

export function formatRelativeDate(isoDate: string, locale = 'pt-BR'): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
