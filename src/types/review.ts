export type ReviewScope = 'book' | 'collection'
export interface ReviewTotals {
  words: number
  ready: number
  total: number
  empty: number
  missing: number
}
export interface ReviewRow extends ReviewTotals {
  repeatedParagraphs?: Array<{id:string;count:number}>
  id: string
  title: string
  alerts: number
  revision?: string
}
export interface ReviewReport extends ReviewTotals {
  research?: {records:number;pending:number;gaps:number;revision:string}
  bookKind: import('../lib/evaluation/index').BookKind
  editorialProfiles: import('../lib/evaluation/index').Profile[]
  sourceRevision:string
  outdated:boolean
  legacyRuns:number

  ranges?: Array<{ first: string; last: string; offset: number; count: number; words: number }>
  snapshot: string
  priorities?: Array<{id:string;title:string;detail:string;chapterId?:string;bookId?:string}>
  memory: { intentional: string[]; canon: string[]; open: string[] }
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

export type ReviewLens = import('../lib/evaluation/index').AuditPassId
export interface ReviewPlan {
  lens: ReviewLens | null
  targets: string[]
  source: 'local' | 'decisions-api' | 'generative-emulated'
  reason?: 'unavailable' | 'uncertain' | 'empty' | 'busy' | 'changed'
  inputChars: number
  model?: string
  durationMs?: number
  inputTokens?: number
  outputTokens?: number
}
