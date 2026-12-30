import type { MaterialItem, MaterialTree } from '../types/book.ts'
export type ResearchScope = 'book' | 'collection'
export type ResearchSource = {
  title: string
  url?: string
  author?: string
  year?: string
  doi?: string
  isbn?: string
  location?: string
  evidence?: string
  checkedAt?: string
  accessedAt: string
}
export interface Research {
  id: string
  scope: ResearchScope
  origin: 'crossref' | 'chat' | 'agent' | 'author'
  bookId?: string
  chapterIds: string[]
  question: string
  summary: string
  gaps: string[]
  sources: ResearchSource[]
  updatedAt: string
  archived: boolean
}
export type ResearchLibrary = { items: Research[]; hasCollection: boolean }

export function sourceKey(source: ResearchSource) {
  const doi = source.doi || source.url?.match(/^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i)?.[1]
  if (doi) return 'doi:' + doi.toLowerCase()
  if (source.isbn) return 'isbn:' + source.isbn.replace(/[- ]/g, '')
  if (source.url) return source.url
  return JSON.stringify([source.title, source.author, source.year]).toLowerCase()
}
export function sourcesOf(items: Research[], checkedOnly = false) {
  const map = new Map<string, ResearchSource>()
  for (const item of items) {
    if (item.archived) continue
    for (const s of item.sources) {
      if (checkedOnly && !s.checkedAt) continue
      const key = sourceKey(s)
      if (!map.has(key) || s.checkedAt) map.set(key, s)
    }
  }
  return [...map.values()].sort((a, b) => (a.author || a.title).localeCompare(b.author || b.title))
}

export function bibliography(items: Research[]) {
  return sourcesOf(items, true)
    .map((s) =>
      [
        s.author,
        s.title,
        s.year,
        s.isbn && 'ISBN ' + s.isbn,
        s.doi ? 'https://doi.org/' + s.doi : s.url,
      ]
        .filter(Boolean)
        .join('. '),
    )
    .join('\n\n')
}

export type ResearchEntry = Research & MaterialItem & { sourceIndexes: number[]; partial: boolean }
export type SourceEntry = MaterialItem & { source: ResearchSource; parents: string[] }
export type ResearchCatalog = {
  items: ResearchEntry[]
  references: SourceEntry[]
  trees: MaterialTree[]
  hasCollection: boolean
}
