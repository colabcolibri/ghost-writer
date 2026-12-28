export const bookSections = [
  'story-map',
  'agents',
  'knowledge',
  'review',
  'series',
  'pacing',
  'characters',
  'vectors',
  'publish',
] as const
export type BookSection = (typeof bookSections)[number]
export function sectionFrom(value: unknown): BookSection {
  return bookSections.find((id) => id === value) ?? 'review'
}
export function workArea(section: BookSection) {
  if (section === 'publish') return 'publish'
  if (['story-map', 'agents', 'knowledge'].includes(section)) return 'organize'
  return 'revise'
}
export function visibleSection(
  section: BookSection,
  nonfiction: boolean,
  inCollection: boolean,
): BookSection {
  if (section === 'series' && !inCollection) return 'review'
  if (section === 'vectors' || section === 'characters') return nonfiction ? 'vectors' : 'characters'
  return section
}
