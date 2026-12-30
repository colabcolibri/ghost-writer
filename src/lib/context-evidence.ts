export type Evidence = {
  id: string
  title: string
  scope: 'book' | 'collection' | 'conversation'
  kind:
    | 'scene'
    | 'chapter'
    | 'character'
    | 'concept'
    | 'knowledge'
    | 'research'
    | 'author'
    | 'canon'
    | 'event'
  method: 'selected' | 'literal' | 'semantic'
  snippet: string
}
export type Retrieval = {
  status: 'ready' | 'partial' | 'unavailable' | 'paused'
  model?: string
  terms: string[]
  items: Evidence[]
}
export type ContextReceipt = Retrieval & {
  skill?: string
  focus?: string
  editorial?: { scope: 'book' | 'collection'; kind: string; id: string; text: string }[]
  notes?: string[]
  research?: string[]
}
