import type { ChapterStatus } from '@/types/book'

export const CHAPTER_STATUS_META: Record<
  ChapterStatus,
  { label: string; dotClass: string; badgeVariant: 'secondary' | 'outline' | 'default' }
> = {
  ideia: { label: 'Ideia', dotClass: 'bg-stone-400', badgeVariant: 'outline' },
  rascunho: { label: 'Rascunho', dotClass: 'bg-amber-500', badgeVariant: 'secondary' },
  revisao: { label: 'Em revisão', dotClass: 'bg-blue-500', badgeVariant: 'secondary' },
  pronto: { label: 'Pronto', dotClass: 'bg-emerald-600', badgeVariant: 'default' },
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function estimateReadingMinutes(wordCount: number): number {
  return Math.max(1, Math.round(wordCount / 220))
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value)
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`
}

export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
