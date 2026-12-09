import type {
  BookChapter,
  CharacterChapterPresence,
  CharacterMapEntry,
  CharacterMentionMatch,
  CharacterOccurrenceDetail,
  CharacterProfile,
  IgnoredMention,
} from '@/types/book'

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function getCharacterTerms(character: CharacterProfile): string[] {
  const rawTerms = [character.name, ...(character.aliases || [])]
  if (character.entityKind && character.entityKind !== 'character') {
    const stripped = character.name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
    if (stripped.length >= 2) {
      rawTerms.push(stripped)
    }
  }
  return Array.from(
    new Set(
      rawTerms
        .map((term) => term.trim())
        .filter((term) => term.length >= 2),
    ),
  ).sort((a, b) => b.length - a.length)
}

function isExcludedByContext(
  text: string,
  start: number,
  end: number,
  excludeContexts: string[] | undefined,
): boolean {
  if (!excludeContexts || excludeContexts.length === 0) return false
  const windowText = text
    .slice(Math.max(0, start - 32), Math.min(text.length, end + 32))
    .toLocaleLowerCase('pt-BR')
  return excludeContexts.some((phrase) => {
    const clean = phrase.trim().toLocaleLowerCase('pt-BR')
    return clean.length > 0 && windowText.includes(clean)
  })
}

export function buildMentionSnippet(text: string, start: number, end: number, radius = 48): {
  before: string
  after: string
  snippet: string
} {
  const from = Math.max(0, start - radius)
  const to = Math.min(text.length, end + radius)
  const prefix = from > 0 ? '…' : ''
  const suffix = to < text.length ? '…' : ''
  const before = `${prefix}${text.slice(from, start).replace(/\s+/g, ' ')}`
  const after = `${text.slice(end, to).replace(/\s+/g, ' ')}${suffix}`
  const matched = text.slice(start, end)
  return {
    before,
    after,
    snippet: `${before}${matched}${after}`.trim(),
  }
}

export interface DetectOptions {
  chapterId?: string
  ignoredMentions?: IgnoredMention[]
}

/**
 * Finds all non-overlapping character mentions in a text block,
 * respecting Unicode word boundaries, case-sensitivity (default true),
 * excludeContexts (e.g. "rio Nilo"), and user-dismissed mentions.
 */
export function findCharacterMentions(
  text: string,
  characters: CharacterProfile[],
  options: DetectOptions = {},
): CharacterMentionMatch[] {
  if (!text || characters.length === 0) return []

  const termEntries: Array<{
    term: string
    character: CharacterProfile
    caseSensitive: boolean
  }> = []

  for (const character of characters) {
    const isNonFictionEntity = Boolean(character.entityKind && character.entityKind !== 'character')
    const caseSensitive = isNonFictionEntity
      ? character.caseSensitive === true
      : character.caseSensitive !== false
    for (const term of getCharacterTerms(character)) {
      termEntries.push({ term, character, caseSensitive })
    }
  }

  if (termEntries.length === 0) return []

  const uniquePatterns = Array.from(new Set(termEntries.map((e) => escapeRegex(e.term)))).sort(
    (a, b) => b.length - a.length,
  )
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])(${uniquePatterns.join('|')})(?![\\p{L}\\p{N}_])`,
    'giu',
  )

  const matches: CharacterMentionMatch[] = []
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    const matchedText = match[1]
    const start = match.index
    const end = start + matchedText.length

    const entry = termEntries.find((e) => {
      if (e.caseSensitive) return e.term === matchedText
      return e.term.toLocaleLowerCase('pt-BR') === matchedText.toLocaleLowerCase('pt-BR')
    })
    if (!entry) continue

    if (isExcludedByContext(text, start, end, entry.character.excludeContexts)) {
      continue
    }

    if (options.chapterId && options.ignoredMentions?.length) {
      const { snippet } = buildMentionSnippet(text, start, end)
      const isIgnored = options.ignoredMentions.some(
        (ig) =>
          ig.chapterId === options.chapterId &&
          ig.characterId === entry.character.id &&
          ig.snippet === snippet,
      )
      if (isIgnored) continue
    }

    matches.push({
      characterId: entry.character.id,
      matchedText,
      start,
      end,
    })
  }

  return matches
}

/**
 * Builds the full book-wide character appearance map with exact paragraph indices
 * so clicking any occurrence jumps directly to that spot in the chapter.
 */
export function buildCharacterMap(
  chapters: BookChapter[],
  chaptersContent: Record<string, string>,
  characters: CharacterProfile[],
  ignoredMentions: IgnoredMention[] = [],
): CharacterMapEntry[] {
  const orderedChapters = [...chapters].sort((a, b) => a.order - b.order)

  return characters.map((character) => {
    const presences: CharacterChapterPresence[] = []
    let totalMentions = 0

    for (const chapter of orderedChapters) {
      const text = chaptersContent[chapter.id] || ''
      const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0)
      const occurrences: CharacterOccurrenceDetail[] = []

      paragraphs.forEach((paragraph, paragraphIndex) => {
        const mentions = findCharacterMentions(paragraph, [character], {
          chapterId: chapter.id,
          ignoredMentions,
        })
        mentions.forEach((m, idx) => {
          const { before, after, snippet } = buildMentionSnippet(paragraph, m.start, m.end)
          occurrences.push({
            id: `${chapter.id}-${paragraphIndex}-${m.start}-${idx}`,
            chapterId: chapter.id,
            chapterTitle: chapter.title,
            paragraphIndex,
            matchedText: m.matchedText,
            before,
            after,
            snippet,
          })
        })
      })

      if (occurrences.length > 0) {
        totalMentions += occurrences.length
        presences.push({
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          count: occurrences.length,
          occurrences,
        })
      }
    }

    return {
      character,
      totalMentions,
      chapters: presences,
    }
  })
}
