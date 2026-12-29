import type { BookMeta } from '@/types/book'
export function hasStudio(meta: BookMeta) {
  if (meta.format) return meta.format === 'interactive'
  if (meta.hasNarrative) return true
  try {
    return !!localStorage.getItem(
      'gw:draft:/api/books/' + encodeURIComponent(meta.id) + '/narrative',
    )
  } catch {
    return false
  }
}
