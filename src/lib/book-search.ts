import { buildMentionSnippet } from '@/lib/character-detector'
import type { BookChapter } from '@/types/book'

export interface BookSearchResult {
  id: string
  chapterId: string
  chapterTitle: string
  paragraphIndex: number
  before: string
  matchedText: string
  after: string
}

export function searchBookContent(
  query: string,
  chapters: BookChapter[],
  chaptersContent: Record<string, string>,
  maxResults = 40,
): BookSearchResult[] {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const needle = trimmed.toLocaleLowerCase('pt-BR')
  const orderedChapters = [...chapters].sort((a, b) => a.order - b.order)
  const results: BookSearchResult[] = []

  for (const chapter of orderedChapters) {
    const text = chaptersContent[chapter.id] || ''
    const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0)

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const paragraph = paragraphs[pIdx]
      const lower = paragraph.toLocaleLowerCase('pt-BR')
      let searchFrom = 0

      while (true) {
        const foundAt = lower.indexOf(needle, searchFrom)
        if (foundAt === -1) break

        const end = foundAt + trimmed.length
        const { before, after } = buildMentionSnippet(paragraph, foundAt, end, 44)
        results.push({
          id: `${chapter.id}-${pIdx}-${foundAt}`,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          paragraphIndex: pIdx,
          before,
          matchedText: paragraph.slice(foundAt, end),
          after,
        })

        if (results.length >= maxResults) return results
        searchFrom = end
      }
    }
  }

  return results
}
