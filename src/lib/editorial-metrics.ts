import { getChapterSectionGroup, type SectionGroup } from '@/lib/editorial-sections'
import { resolveEntityKind } from '@/lib/book-kind-modules'
import type { BookChapter, BookKind, CharacterMapEntry, EntityKind } from '@/types/book'

export interface ChapterBadgeItem {
  ch: BookChapter
  group: SectionGroup
  short: string
  bodyIndex: number | null
}

export interface PartitionedChapters {
  ordered: BookChapter[]
  bodyChapters: BookChapter[]
  preChapters: BookChapter[]
  postChapters: BookChapter[]
}

export function partitionChapters(chapters: BookChapter[]): PartitionedChapters {
  const ordered = [...chapters].sort((a, b) => a.order - b.order)
  const bodyChapters: BookChapter[] = []
  const preChapters: BookChapter[] = []
  const postChapters: BookChapter[] = []

  for (const ch of ordered) {
    const group = getChapterSectionGroup(ch.kind)
    if (group === 'text') bodyChapters.push(ch)
    else if (group === 'pre') preChapters.push(ch)
    else postChapters.push(ch)
  }

  return { ordered, bodyChapters, preChapters, postChapters }
}

export function buildChapterBadges(chapters: BookChapter[]): ChapterBadgeItem[] {
  let textChapterSeq = 0
  return chapters.map((ch) => {
    const group = getChapterSectionGroup(ch.kind)
    if (group === 'text') {
      textChapterSeq += 1
      return { ch, group, short: `C${textChapterSeq}`, bodyIndex: textChapterSeq - 1 }
    }
    const cleanWord = ch.title.replace(/^[\d.\s—-]+/, '').trim()
    const initials = cleanWord.slice(0, 3) || (group === 'pre' ? 'Pré' : 'Pós')
    return { ch, group, short: initials, bodyIndex: null }
  })
}

export function extractChapterSubheadings(markdown: string, limit = 3): string[] {
  if (!markdown) return []
  const headings: string[] = []
  for (const line of markdown.split(/\r?\n/)) {
    const match = line.match(/^#{2,3}\s+(.+)$/)
    if (match) {
      const clean = match[1].replace(/[*_`~]/g, '').trim()
      if (clean) headings.push(clean)
      if (headings.length >= limit) break
    }
  }
  return headings
}

export interface EntityPresenceRow {
  entry: CharacterMapEntry
  entityKind: EntityKind
  countsByChapter: Map<string, number>
  bodyTotalMentions: number
  bodyChaptersCount: number
  firstSeenIdx: number
  declaredIntroIdx?: number
  usedBeforeIntro: boolean
  trailingAbsent: number
  peakChapterId: string | null
  maxInChapter: number
}

export function buildEntityPresenceRows(
  bodyChapters: BookChapter[],
  characterMap: CharacterMapEntry[],
  bookKind: BookKind,
): EntityPresenceRow[] {
  const bodyIdxById = new Map(bodyChapters.map((ch, idx) => [ch.id, idx]))

  return characterMap.map((entry) => {
    const entityKind = resolveEntityKind(entry.character, bookKind)
    const countsByChapter = new Map<string, number>()
    let bodyTotalMentions = 0
    let bodyChaptersCount = 0
    let peakChapterId: string | null = null
    let maxInChapter = 0

    for (const ch of entry.chapters) {
      countsByChapter.set(ch.chapterId, ch.count)
      if (bodyIdxById.has(ch.chapterId) && ch.count > 0) {
        bodyTotalMentions += ch.count
        bodyChaptersCount += 1
      }
      if (ch.count > maxInChapter) {
        maxInChapter = ch.count
        peakChapterId = ch.chapterId
      }
    }

    let firstSeenIdx = -1
    let lastSeenIdx = -1
    bodyChapters.forEach((ch, idx) => {
      if ((countsByChapter.get(ch.id) || 0) > 0) {
        if (firstSeenIdx === -1) firstSeenIdx = idx
        lastSeenIdx = idx
      }
    })

    const declaredIntroIdx = entry.character.introducedInChapterId
      ? bodyIdxById.get(entry.character.introducedInChapterId)
      : undefined
    const usedBeforeIntro =
      bookKind === 'nonfiction' &&
      declaredIntroIdx !== undefined &&
      firstSeenIdx >= 0 &&
      firstSeenIdx < declaredIntroIdx

    const trailingAbsent =
      lastSeenIdx >= 0 ? bodyChapters.length - 1 - lastSeenIdx : bodyChapters.length

    return {
      entry,
      entityKind,
      countsByChapter,
      bodyTotalMentions,
      bodyChaptersCount,
      firstSeenIdx,
      declaredIntroIdx,
      usedBeforeIntro,
      trailingAbsent: bodyTotalMentions > 0 ? trailingAbsent : 0,
      peakChapterId,
      maxInChapter: Math.max(1, maxInChapter),
    }
  })
}
