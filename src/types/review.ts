export type ReviewScope = 'book' | 'collection'
export interface ReviewTotals {
  words: number
  ready: number
  total: number
  empty: number
  missing: number
}
export interface ReviewRow extends ReviewTotals {
  id: string
  title: string
  alerts: number
  revision?: string
}
export interface ReviewReport extends ReviewTotals {
  scope: ReviewScope
  title: string
  collectionId: string | null
  alerts: number
  openThreads: number
  canon: number
  latest: { ranAt: string; passId: string; summary: string } | null
  count: number
  rows: ReviewRow[]
  nextOffset: number | null
  selection?: Array<
    Pick<ReviewRow, 'id' | 'title' | 'words' | 'alerts'> & { chapterId?: string; text?: string }
  >
}
