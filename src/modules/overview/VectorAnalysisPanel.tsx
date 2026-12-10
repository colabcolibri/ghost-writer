import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Cpu, Loader2, RefreshCw, Search, Sparkles } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, Input } from '@/components'
import { useI18n } from '@/i18n'
import {
  vectorRepository,
  type VectorAnalysisReport,
  type VectorSearchHit,
} from '@/lib/vector-repository'
import type { BookChapter } from '@/types/book'

interface VectorAnalysisPanelProps {
  bookId: string
  bodyChapters: BookChapter[]
  onOpenChapter: (chapterId: string) => void
}

export function VectorAnalysisPanel({
  bookId,
  bodyChapters,
  onOpenChapter,
}: VectorAnalysisPanelProps) {
  const { locale } = useI18n()
  const isEn = locale === 'en'

  const [report, setReport] = useState<VectorAnalysisReport | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<VectorSearchHit[] | null>(null)

  const chapterMap = useMemo(
    () => new Map(bodyChapters.map((ch, idx) => [ch.id, { ch, num: idx + 1 }])),
    [bodyChapters],
  )

  useEffect(() => {
    let active = true
    void vectorRepository
      .getAnalysis(bookId)
      .then((res) => {
        if (active) setReport(res)
      })
      .catch(() => {
        // ignore initial load error
      })
    return () => {
      active = false
    }
  }, [bookId])

  async function handleSync() {
    setSyncing(true)
    setError(null)
    try {
      const next = await vectorRepository.syncIndex(bookId)
      setReport(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSyncing(false)
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    setSearching(true)
    setError(null)
    try {
      const res = await vectorRepository.search(bookId, query.trim(), 6)
      setHits(res.hits)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSearching(false)
    }
  }

  const chapterLabel = (chapterId: string) => {
    const found = chapterMap.get(chapterId)
    return found ? `Cap. ${found.num} · ${found.ch.title}` : chapterId
  }

  return (
    <Card className="editorial-sheet">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-serif text-lg font-semibold">
              {isEn ? 'Semantic Vector Index (Local)' : 'Índice Semântico Vetorial (Local)'}
            </h3>
            <Badge variant="outline" className="gap-1 font-mono text-xs">
              <Cpu className="size-3" />
              {report?.model || 'Xenova/bge-m3'} · {report?.dimensions || 1024}d
            </Badge>
          </div>
          <p className="text-muted-foreground text-xs">
            {report?.indexed
              ? isEn
                ? `${report.chunkCount} sections indexed (${report.bySourceType.chapter} chapters, ${report.bySourceType.concept} concepts, ${report.bySourceType.knowledge} knowledge).`
                : `${report.chunkCount} trechos indexados (${report.bySourceType.chapter} capítulos, ${report.bySourceType.concept} conceitos, ${report.bySourceType.knowledge} conhecimento).`
              : isEn
                ? 'Deterministic cosine similarity across chapters, concepts, and knowledge without LLM calls.'
                : 'Cruzamento determinístico por cosseno entre capítulos, conceitos e conhecimento sem gastar tokens de chat.'}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant={report?.indexed ? 'outline' : 'default'}
          className="h-8 gap-1.5 text-xs"
          disabled={syncing}
          onClick={() => void handleSync()}
        >
          {syncing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw className="size-3.5" />
          )}
          {syncing
            ? isEn
              ? 'Indexing (1024d)...'
              : 'Indexando (1024d)...'
            : report?.indexed
              ? isEn
                ? 'Reindex changes'
                : 'Atualizar índice'
              : isEn
                ? 'Index book (1024d)'
                : 'Indexar livro (1024d)'}
        </Button>
      </CardHeader>

      <CardContent className="space-y-5 pt-4">
        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {report?.indexed && (
          <>
            {/* Semantic Search Bar */}
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Search by meaning across chapters, concepts, and sources...'
                      : 'Buscar por significado em capítulos, conceitos e fontes...'
                  }
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="h-8 text-xs" disabled={searching}>
                {searching ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                {isEn ? 'Search' : 'Buscar'}
              </Button>
            </form>

            {hits && (
              <div className="space-y-2 rounded-xl border bg-muted/15 p-3">
                <p className="text-muted-foreground text-xs font-semibold">
                  {isEn ? `Semantic matches (${hits.length})` : `Resultados semânticos (${hits.length})`}
                </p>
                {hits.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    {isEn ? 'No semantic matches found.' : 'Nenhum trecho próximo encontrado.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {hits.map((hit) => (
                      <div key={hit.chunk.id} className="bg-card rounded-lg border p-2.5 text-xs">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="font-medium">
                            {hit.chunk.sourceType === 'chapter'
                              ? chapterLabel(hit.chunk.sourceId)
                              : hit.chunk.heading || hit.chunk.sourceId}
                          </span>
                          <Badge variant="secondary" className="font-mono text-[11px]">
                            {Math.round(hit.score * 100)}%
                          </Badge>
                        </div>
                        <p className="text-muted-foreground line-clamp-2 leading-relaxed">
                          {hit.chunk.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Chapter x Chapter Redundancy Pairs */}
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide uppercase opacity-75">
                {isEn
                  ? `Possible chapter overlaps (${report.redundancies.length})`
                  : `Trechos semelhantes entre capítulos (${report.redundancies.length})`}
              </p>
              {report.redundancies.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  {isEn
                    ? 'No high-similarity overlaps (≥ 80%) detected between chapters.'
                    : 'Nenhuma sobreposição alta (≥ 80%) detectada entre capítulos.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {report.redundancies.slice(0, 8).map((pair, idx) => (
                    <div
                      key={`${pair.sourceChapterId}-${pair.targetChapterId}-${idx}`}
                      className="bg-surface/40 space-y-2 rounded-lg border p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenChapter(pair.sourceChapterId)}
                            className="text-primary inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                          >
                            <BookOpen className="size-3" />
                            {chapterLabel(pair.sourceChapterId)}
                          </button>
                          <span className="text-muted-foreground">↔</span>
                          <button
                            type="button"
                            onClick={() => onOpenChapter(pair.targetChapterId)}
                            className="text-primary inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                          >
                            <BookOpen className="size-3" />
                            {chapterLabel(pair.targetChapterId)}
                          </button>
                        </div>
                        <Badge variant="outline" className="font-mono text-xs">
                          {Math.round(pair.score * 100)}%
                        </Badge>
                      </div>
                      <p className="text-muted-foreground line-clamp-2 leading-relaxed">
                        “{pair.sourceSnippet}…”
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
