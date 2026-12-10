import { useState } from 'react'
import { Loader2, Search, Sparkles, X } from 'lucide-react'
import { Badge, Button, Input } from '@/components'
import { vectorRepository, type VectorSearchHit } from '@/lib/vector-repository'

interface VectorSearchSectionProps {
  bookId: string
  indexed: boolean
  chapterLabel: (chapterId: string) => string
  onOpenChapter: (chapterId: string) => void
  isEn: boolean
}

type SearchScope = 'all' | 'chapter' | 'concept' | 'knowledge'

export function VectorSearchSection({
  bookId,
  indexed,
  chapterLabel,
  onOpenChapter,
  isEn,
}: VectorSearchSectionProps) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<SearchScope>('all')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<VectorSearchHit[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function runSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim() || !indexed) return
    setSearching(true)
    setError(null)
    try {
      const sourceTypes = scope === 'all' ? undefined : [scope]
      const res = await vectorRepository.search(bookId, query.trim(), 8, sourceTypes)
      setHits(res.hits)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSearching(false)
    }
  }

  const sourceLabel = (sourceType: 'chapter' | 'concept' | 'knowledge') => {
    if (sourceType === 'chapter') return isEn ? 'Chapter' : 'Capítulo'
    if (sourceType === 'concept') return isEn ? 'Concept' : 'Conceito'
    return isEn ? 'Knowledge' : 'Conhecimento'
  }

  return (
    <div className="space-y-3">
      <form onSubmit={runSearch} className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={!indexed}
            placeholder={
              indexed
                ? isEn
                  ? 'Search by meaning across chapters, concepts, and knowledge...'
                  : 'Buscar por significado em capítulos, conceitos e conhecimento...'
                : isEn
                  ? 'Index the book above to enable semantic search...'
                  : 'Indexe o livro acima para ativar a busca semântica...'
            }
            className="h-9 pr-8 pl-8 text-xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setHits(null)
              }}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
              aria-label={isEn ? 'Clear search' : 'Limpar busca'}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              { id: 'all' as const, label: isEn ? 'All' : 'Tudo' },
              { id: 'chapter' as const, label: isEn ? 'Chapters' : 'Capítulos' },
              { id: 'concept' as const, label: isEn ? 'Concepts' : 'Conceitos' },
              { id: 'knowledge' as const, label: isEn ? 'Knowledge' : 'Fontes' },
            ]
          ).map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={scope === item.id ? 'secondary' : 'ghost'}
              className="h-8 px-2.5 text-xs"
              disabled={!indexed}
              onClick={() => setScope(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        <Button
          type="submit"
          size="sm"
          className="h-9 gap-1.5 text-xs"
          disabled={!indexed || searching || !query.trim()}
        >
          {searching ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
          {isEn ? 'Search' : 'Buscar'}
        </Button>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {hits && (
        <div className="space-y-2 rounded-xl border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs font-medium">
              {hits.length === 0
                ? isEn
                  ? 'No semantic matches found.'
                  : 'Nenhum trecho próximo encontrado.'
                : isEn
                  ? `${hits.length} semantic result(s)`
                  : `${hits.length} resultado(s) por significado`}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => setHits(null)}
            >
              {isEn ? 'Close results' : 'Fechar resultados'}
            </Button>
          </div>

          {hits.length > 0 && (
            <div className="space-y-2">
              {hits.map((hit) => (
                <div key={hit.chunk.id} className="bg-surface/40 rounded-lg border p-3 text-xs">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        {sourceLabel(hit.chunk.sourceType)}
                      </Badge>
                      {hit.chunk.sourceType === 'chapter' ? (
                        <button
                          type="button"
                          onClick={() => onOpenChapter(hit.chunk.sourceId)}
                          className="text-primary cursor-pointer font-medium hover:underline"
                        >
                          {chapterLabel(hit.chunk.sourceId)}
                          {hit.chunk.heading ? ` · ${hit.chunk.heading}` : ''}
                        </button>
                      ) : (
                        <span className="font-medium">
                          {hit.chunk.heading || hit.chunk.sourceId}
                        </span>
                      )}
                    </div>
                    <Badge variant="secondary" className="font-mono text-xs">
                      {Math.round(hit.score * 100)}%
                    </Badge>
                  </div>
                  <p className="text-muted-foreground line-clamp-3 leading-relaxed">
                    {hit.chunk.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
