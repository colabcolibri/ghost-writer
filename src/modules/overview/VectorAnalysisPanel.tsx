import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Layers,
  Lightbulb,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react'
import {
  AppStatCard,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Progress,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components'
import { useI18n } from '@/i18n'
import {
  vectorRepository,
  type VectorAnalysisReport,
  type VectorIndexProgress,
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
  const [syncProgress, setSyncProgress] = useState<VectorIndexProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<VectorSearchHit[] | null>(null)
  const [chunkFilter, setChunkFilter] = useState<'all' | 'chapter' | 'concept' | 'knowledge'>('all')

  const chapterMap = useMemo(
    () => new Map(bodyChapters.map((ch, idx) => [ch.id, { ch, num: idx + 1 }])),
    [bodyChapters],
  )

  useEffect(() => {
    let active = true
    void vectorRepository
      .getAnalysis(bookId)
      .then((res) => {
        if (!active) return
        setReport(res)
        if (res.activeJob?.running) {
          void handleSync()
        }
      })
      .catch(() => {
        // ignore initial load error
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId])

  async function handleSync() {
    setSyncing(true)
    setSyncProgress({ phase: 'scanning', current: 0, total: 1 })
    setError(null)
    let refreshingPartial = false
    let lastRefreshCount = 0
    try {
      const next = await vectorRepository.syncIndexStream(bookId, (prog) => {
        setSyncProgress(prog)
        if (
          prog.phase === 'embedding' &&
          prog.current > lastRefreshCount &&
          !refreshingPartial
        ) {
          refreshingPartial = true
          lastRefreshCount = prog.current
          void vectorRepository
            .getAnalysis(bookId)
            .then((partial) => setReport(partial))
            .catch(() => undefined)
            .finally(() => {
              refreshingPartial = false
            })
        }
      })
      setReport(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSyncing(false)
      setSyncProgress(null)
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    setSearching(true)
    setError(null)
    try {
      const res = await vectorRepository.search(bookId, query.trim(), 8)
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

  const filteredChunks = useMemo(() => {
    if (!report?.chunks) return []
    if (chunkFilter === 'all') return report.chunks
    return report.chunks.filter((c) => c.sourceType === chunkFilter)
  }, [report?.chunks, chunkFilter])

  const groupedCoverage = useMemo(() => {
    if (!report?.conceptCoverage) return []
    const byConcept = new Map<
      string,
      { conceptName: string; matches: typeof report.conceptCoverage }
    >()
    for (const hit of report.conceptCoverage) {
      const bucket = byConcept.get(hit.conceptId) || {
        conceptName: hit.conceptName,
        matches: [],
      }
      bucket.matches.push(hit)
      byConcept.set(hit.conceptId, bucket)
    }
    return Array.from(byConcept.entries()).map(([id, data]) => ({
      id,
      conceptName: data.conceptName,
      matches: data.matches.slice(0, 6),
    }))
  }, [report?.conceptCoverage])

  const progressPct =
    syncProgress && syncProgress.total > 0
      ? Math.round((syncProgress.current / syncProgress.total) * 100)
      : 0

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AppStatCard
          label={isEn ? 'Indexed chunks' : 'Blocos vetorizados'}
          value={report?.chunkCount ?? 0}
          hint={
            report?.indexed
              ? `${report.bySourceType.chapter} cap · ${report.bySourceType.concept} conc · ${report.bySourceType.knowledge} fontes`
              : isEn
                ? 'Not indexed yet'
                : 'Ainda não indexado'
          }
          icon={<Layers className="size-4" />}
        />
        <AppStatCard
          label={isEn ? 'Pending updates' : 'Pendentes / Alterados'}
          value={report?.staleCount ?? 0}
          hint={
            (report?.staleCount ?? 0) === 0 && report?.indexed
              ? isEn
                ? 'Index up to date'
                : 'Índice em dia'
              : isEn
                ? 'Click Update Index to sync'
                : 'Clique em Atualizar para sincronizar'
          }
          icon={<RefreshCw className="size-4" />}
        />
        <AppStatCard
          label={isEn ? 'Semantic overlaps' : 'Sobreposições (≥80%)'}
          value={report?.redundancies.length ?? 0}
          hint={isEn ? 'Chapter × Chapter pairs' : 'Pares Capítulo × Capítulo'}
          icon={<BookOpen className="size-4" />}
        />
        <AppStatCard
          label={isEn ? 'Active model' : 'Modelo local'}
          value={`${report?.dimensions || 1024}d`}
          hint={report?.model || 'Xenova/bge-m3'}
          icon={<Cpu className="size-4" />}
        />
      </div>

      {/* Main Vector Workspace */}
      <Card className="editorial-sheet">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-lg font-semibold">
                {isEn ? 'Local Vector Workspace (.index/vectors.json)' : 'Índice Semântico Vetorial (.index/vectors.json)'}
              </h3>
              {report?.indexed && (
                <Badge
                  variant="outline"
                  className={
                    report.staleCount === 0
                      ? 'gap-1 border-emerald-500/40 bg-emerald-500/12 text-xs text-emerald-700 dark:text-emerald-300'
                      : 'gap-1 border-amber-500/40 bg-amber-500/12 text-xs text-amber-700 dark:text-amber-300'
                  }
                >
                  <CheckCircle2 className="size-3" />
                  {report.staleCount === 0
                    ? isEn
                      ? 'Up to date'
                      : 'Atualizado'
                    : isEn
                      ? `${report.staleCount} pending`
                      : `${report.staleCount} pendentes`}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground text-xs">
              {isEn
                ? 'Incremental SHA-256 indexing: only edited sections are re-embedded.'
                : 'Indexação incremental por hash SHA-256: apenas trechos editados são reprocessados.'}
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            variant={report?.indexed && report.staleCount === 0 ? 'outline' : 'default'}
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
                ? 'Indexing...'
                : 'Vetorizando...'
              : report?.indexed
                ? isEn
                  ? 'Update index'
                  : 'Atualizar índice'
                : isEn
                  ? 'Index book (1024d)'
                  : 'Vetorizar livro (1024d)'}
          </Button>
        </CardHeader>

        <CardContent className="space-y-5 pt-4">
          {syncing && syncProgress && (
            <div className="bg-muted/35 space-y-2 rounded-xl border p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium">
                  {syncProgress.phase === 'scanning'
                    ? isEn
                      ? 'Scanning chapters, concepts, and knowledge...'
                      : 'Lendo capítulos, conceitos e conhecimento...'
                    : syncProgress.phase === 'saving'
                      ? isEn
                        ? 'Saving .index/vectors.json...'
                        : 'Salvando .index/vectors.json...'
                      : `${isEn ? 'Embedding' : 'Vetorizando'}: ${syncProgress.label || ''}`}
                </span>
                <span className="font-mono text-xs tabular-nums">
                  {syncProgress.phase === 'embedding'
                    ? `${syncProgress.current}/${syncProgress.total} (${progressPct}%)`
                    : ''}
                </span>
              </div>
              <Progress
                value={syncProgress.phase === 'saving' ? 100 : progressPct}
                className="h-2"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {!report?.indexed ? (
            <div className="text-muted-foreground rounded-xl border border-dashed py-10 text-center text-sm">
              {isEn
                ? 'Click "Index book (1024d)" above to generate .index/vectors.json locally.'
                : 'Clique em "Vetorizar livro (1024d)" acima para gerar o índice local em .index/vectors.json.'}
            </div>
          ) : (
            <Tabs defaultValue="search" className="space-y-4">
              <TabsList className="h-auto flex-wrap p-0.5">
                <TabsTrigger value="search" className="h-8 gap-1.5 px-3 text-xs">
                  <Search className="size-3.5" />
                  {isEn ? 'Semantic Search' : 'Busca Semântica'}
                </TabsTrigger>
                <TabsTrigger value="coverage" className="h-8 gap-1.5 px-3 text-xs">
                  <Lightbulb className="size-3.5" />
                  {isEn ? 'Concept Coverage' : 'Cobertura Semântica'}
                </TabsTrigger>
                <TabsTrigger value="redundancies" className="h-8 gap-1.5 px-3 text-xs">
                  <BookOpen className="size-3.5" />
                  {isEn ? 'Overlaps' : 'Sobreposições'}
                </TabsTrigger>
                <TabsTrigger value="chunks" className="h-8 gap-1.5 px-3 text-xs">
                  <Layers className="size-3.5" />
                  {isEn ? 'Indexed Chunks' : 'Blocos Indexados'}
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Semantic Search */}
              <TabsContent value="search" className="space-y-4">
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
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" className="h-9 gap-1.5 text-xs" disabled={searching}>
                    {searching ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="size-3.5" />
                    )}
                    {isEn ? 'Search' : 'Buscar'}
                  </Button>
                </form>

                {hits && (
                  <div className="space-y-2.5">
                    {hits.length === 0 ? (
                      <p className="text-muted-foreground text-xs">
                        {isEn ? 'No semantic matches found.' : 'Nenhum trecho próximo encontrado.'}
                      </p>
                    ) : (
                      hits.map((hit) => (
                        <div key={hit.chunk.id} className="bg-surface/40 rounded-lg border p-3 text-xs">
                          <div className="mb-1.5 flex items-center justify-between gap-2">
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
                            <Badge variant="secondary" className="font-mono text-xs">
                              {Math.round(hit.score * 100)}%
                            </Badge>
                          </div>
                          <p className="text-muted-foreground line-clamp-3 leading-relaxed">
                            {hit.chunk.text}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Tab 2: Concept x Chapter Semantic Coverage */}
              <TabsContent value="coverage" className="space-y-3">
                {groupedCoverage.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    {isEn
                      ? 'No semantic concept-to-chapter matches (≥ 58%) found yet.'
                      : 'Nenhuma afinidade semântica (≥ 58%) encontrada ainda.'}
                  </p>
                ) : (
                  <div className="divide-y rounded-xl border">
                    {groupedCoverage.map((group) => (
                      <div key={group.id} className="space-y-2 p-3.5">
                        <div className="font-serif text-base font-semibold">{group.conceptName}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.matches.map((m) => (
                            <button
                              key={`${group.id}-${m.chapterId}`}
                              type="button"
                              onClick={() => onOpenChapter(m.chapterId)}
                              title={m.heading || chapterLabel(m.chapterId)}
                              className="bg-muted/50 hover:bg-primary/15 hover:text-primary inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors"
                            >
                              <span className="font-medium">{chapterLabel(m.chapterId)}</span>
                              <span className="text-muted-foreground font-mono">
                                {Math.round(m.score * 100)}%
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Tab 3: Chapter x Chapter Overlaps */}
              <TabsContent value="redundancies" className="space-y-2.5">
                {report.redundancies.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    {isEn
                      ? 'No high-similarity overlaps (≥ 80%) detected between chapters.'
                      : 'Nenhuma sobreposição alta (≥ 80%) detectada entre capítulos.'}
                  </p>
                ) : (
                  report.redundancies.map((pair, idx) => (
                    <div
                      key={`${pair.sourceChapterId}-${pair.targetChapterId}-${idx}`}
                      className="bg-surface/40 space-y-2 rounded-lg border p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenChapter(pair.sourceChapterId)}
                            className="text-primary inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                          >
                            <BookOpen className="size-3.5" />
                            {chapterLabel(pair.sourceChapterId)}
                          </button>
                          <span className="text-muted-foreground">↔</span>
                          <button
                            type="button"
                            onClick={() => onOpenChapter(pair.targetChapterId)}
                            className="text-primary inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                          >
                            <BookOpen className="size-3.5" />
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
                  ))
                )}
              </TabsContent>

              {/* Tab 4: Indexed Chunks Inspector */}
              <TabsContent value="chunks" className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all' as const, label: isEn ? `All (${report.chunks.length})` : `Todos (${report.chunks.length})` },
                      { id: 'chapter' as const, label: isEn ? `Chapters (${report.bySourceType.chapter})` : `Capítulos (${report.bySourceType.chapter})` },
                      { id: 'concept' as const, label: isEn ? `Concepts (${report.bySourceType.concept})` : `Conceitos (${report.bySourceType.concept})` },
                      { id: 'knowledge' as const, label: isEn ? `Knowledge (${report.bySourceType.knowledge})` : `Conhecimento (${report.bySourceType.knowledge})` },
                    ]
                  ).map((f) => (
                    <Button
                      key={f.id}
                      type="button"
                      size="sm"
                      variant={chunkFilter === f.id ? 'default' : 'outline'}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setChunkFilter(f.id)}
                    >
                      {f.label}
                    </Button>
                  ))}
                </div>

                <div className="divide-y rounded-xl border">
                  {filteredChunks.map((chunk) => (
                    <div key={chunk.id} className="space-y-1 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-mono text-[11px]">
                            {chunk.sourceType}
                          </Badge>
                          {chunk.sourceType === 'chapter' ? (
                            <button
                              type="button"
                              onClick={() => onOpenChapter(chunk.sourceId)}
                              className="text-primary cursor-pointer font-medium hover:underline"
                            >
                              {chapterLabel(chunk.sourceId)}
                              {chunk.heading ? ` · ${chunk.heading}` : ''}
                            </button>
                          ) : (
                            <span className="font-medium">
                              {chunk.heading || chunk.sourceId}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground font-mono tabular-nums">
                            {chunk.charCount} chars
                          </span>
                          <Badge
                            variant="outline"
                            className={
                              chunk.stale
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            }
                          >
                            {chunk.stale
                              ? isEn
                                ? 'Stale'
                                : 'Desatualizado'
                              : isEn
                                ? 'Synced'
                                : 'Atualizado'}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-muted-foreground line-clamp-2 leading-relaxed">
                        {chunk.preview}…
                      </p>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
