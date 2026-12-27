import type { CollectionSummary } from '../../lib/collection-repository.ts'
import type { BookSummary } from '../../types/book.ts'

function fold(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

export function libraryModel(books: BookSummary[], collections: CollectionSummary[], query: string, shelf: string | null) {
  const byId = new Map(books.map(book => [book.id, book]))
  const grouped = new Set(collections.flatMap(col => col.tomes.map(tome => tome.bookId)))
  const standalone = books.filter(book => !grouped.has(book.id))
  const term = fold(query)
  const matches = (book: BookSummary) => fold([book.title, book.subtitle, book.author].join(' ')).includes(term)
  const selected = collections.find(col => col.id === shelf)
  const groups = collections.flatMap(col => {
    if (shelf === '' || (selected && col !== selected)) return []
    const all = fold(col.title).includes(term)
    const ordered = [...col.tomes].sort((a,b) => a.order - b.order)
    const entries = ordered.flatMap((tome, index) => {
      const book = byId.get(tome.bookId)
      return book && (all || matches(book)) ? [{ book, tome, index }] : []
    })
    return all || entries.length ? [{ col, entries }] : []
  })
  const singles = selected ? [] : standalone.filter(matches)
  return { standalone, groups, singles, selected, count: groups.reduce((n, group) => n + group.entries.length, singles.length) }
}
