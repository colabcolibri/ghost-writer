import { EntryReviewButton } from '../../review/EntryReviewButton'
import { useMemo, useState } from 'react'
import { AlertTriangle, BookOpen, Lightbulb, Search, Sparkles, Wrench } from 'lucide-react'
import { AppMultiSelect, Badge, Button, Input } from '@/components'
import type { EntityPresenceRow } from '@/lib/editorial-metrics'
import {
  findNonfictionEntityType,
  getEntityTypeBadgeClass,
  resolveNonfictionTaxonomy,
  type NonfictionTaxonomyConfig,
} from '@/lib/nonfiction-taxonomy'
import type { VectorConceptCoverageHit } from '@/lib/vector-repository'
import type { CharacterProfile, EntityKind } from '@/types/book'

interface HybridConceptCoverageSectionProps {
  bookId: string
  ask: (prompt: string) => void
  presenceRows: EntityPresenceRow[]
  semanticCoverage: VectorConceptCoverageHit[]
  taxonomy?: NonfictionTaxonomyConfig
  indexed: boolean
  totalBodyChapters: number
  chapterLabel: (chapterId: string) => string
  chapterShort: (chapterId: string) => string
  onOpenChapter: (chapterId: string) => void
  onInspectEntity?: (entity: CharacterProfile) => void
  isEn: boolean
}

type CoverageFilter = 'all' | 'covered' | 'uncovered'

export function HybridConceptCoverageSection({
  bookId,
  ask,
  presenceRows,
  semanticCoverage,
  taxonomy,
  indexed,
  totalBodyChapters,
  chapterLabel,
  chapterShort,
  onOpenChapter,
  onInspectEntity,
  isEn,
}: HybridConceptCoverageSectionProps) {
  const [query, setQuery] = useState('')
  const [selectedKinds, setSelectedKinds] = useState<EntityKind[]>([])
  const [coverageFilter, setCoverageFilter] = useState<CoverageFilter>('all')

  const activeTaxonomy = useMemo(
    () =>
      taxonomy ||
      resolveNonfictionTaxonomy(
        undefined,
        presenceRows.map((r) => r.entry.character),
      ),
    [taxonomy, presenceRows],
  )

  const semanticByConcept = useMemo(() => {
    const map = new Map<string, VectorConceptCoverageHit[]>()
    for (const hit of semanticCoverage) {
      const list = map.get(hit.conceptId) || []
      list.push(hit)
      map.set(hit.conceptId, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.score - a.score)
    }
    return map
  }, [semanticCoverage])

  const [includeSimilar, setIncludeSimilar] = useState(false)
  const hybrid = indexed && includeSimilar
  const items = useMemo(() => {
    return presenceRows.map((row) => {
      const conceptId = row.entry.character.id
      const semanticHits = semanticByConcept.get(conceptId) || []
      const lexicalChapters = Array.from(row.countsByChapter.entries()).filter(([, c]) => c > 0)
      const coveredChapterIds = new Set<string>([
        ...(hybrid ? semanticHits.map((h) => h.chapterId) : []),
        ...lexicalChapters.map(([id]) => id),
      ])
      const isUncovered = (!hybrid || semanticHits.length === 0) && row.bodyTotalMentions === 0
      return {
        row,
        semanticHits,
        lexicalChapters,
        coveredChapterCount: coveredChapterIds.size,
        isUncovered,
      }
    })
  }, [presenceRows, semanticByConcept, hybrid])

  const uncoveredCount = useMemo(() => items.filter((i) => i.isUncovered).length, [items])

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return items.filter((item) => {
      if (selectedKinds.length > 0 && !selectedKinds.includes(item.row.entityKind)) return false
      if (coverageFilter === 'uncovered' && !item.isUncovered) return false
      if (coverageFilter === 'covered' && item.isUncovered) return false
      if (!q) return true
      const c = item.row.entry.character
      const hay = `${c.name} ${c.role || ''} ${(c.aliases || []).join(' ')}`.toLocaleLowerCase('pt-BR')
      return hay.includes(q)
    })
  }, [items, selectedKinds, coverageFilter, query])

  const kindMeta = (kind: EntityKind) => {
    const spec = findNonfictionEntityType(activeTaxonomy, kind)
    const icon =
      kind === 'practice' ? (
        <Wrench className="size-3" />
      ) : kind === 'case_study' ? (
        <BookOpen className="size-3" />
      ) : (
        <Lightbulb className="size-3" />
      )
    return {
      label: spec.label,
      badgeClass: getEntityTypeBadgeClass(spec.id),
      icon,
    }
  }

  if (presenceRows.length === 0) {
    return (
      <div className="text-muted-foreground rounded-xl border border-dashed py-10 text-center text-sm">
        {isEn
          ? 'No concepts, practices, or case studies registered yet.'
          : 'Nenhum conceito, prática ou estudo de caso cadastrado ainda.'}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        {isEn
          ? `${items.length - uncoveredCount} of ${items.length} entries have ${hybrid ? 'a mention or a similar passage' : 'a name or alias match'} in the main chapters. Review a passage to assess depth.`
          : `${items.length - uncoveredCount} de ${items.length} fichas têm ${hybrid ? 'menção ou trecho semelhante' : 'menção pelo nome ou por um termo alternativo'} nos capítulos. Para avaliar a profundidade, confira os trechos com o Coautor.`}
      </p>
      {indexed && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeSimilar}
            onChange={(event) => setIncludeSimilar(event.target.checked)}
          />
          {isEn ? 'Include similar passages in counts' : 'Incluir trechos semelhantes nas contagens'}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? 'Filter concepts...' : 'Filtrar conceitos...'}
            className="h-8 pl-8 text-xs"
          />
        </div>

        <AppMultiSelect
          options={activeTaxonomy.entityTypes.map((typeSpec) => {
            const count = items.filter((i) => i.row.entityKind === typeSpec.id).length
            return {
              value: typeSpec.id as EntityKind,
              label: `${typeSpec.label} (${count})`,
            }
          })}
          value={selectedKinds}
          onChange={setSelectedKinds}
          placeholder={isEn ? `All types (${items.length})` : `Todos os tipos (${items.length})`}
          clearLabel={isEn ? 'Clear selection' : 'Limpar seleção'}
          className="w-[220px]"
        />

        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {[
            { id: 'all' as const, label: isEn ? `All (${items.length})` : `Todos (${items.length})` },
            {
              id: 'covered' as const,
              label: isEn
                ? `With matches (${items.length - uncoveredCount})`
                : `Com ocorrência (${items.length - uncoveredCount})`,
            },
            {
              id: 'uncovered' as const,
              label: isEn ? `No match (${uncoveredCount})` : `Sem ocorrência (${uncoveredCount})`,
            },
          ].map((f) => (
            <Button
              key={f.id}
              type="button"
              size="sm"
              variant={coverageFilter === f.id ? 'default' : 'outline'}
              className="h-8 px-2.5 text-xs"
              onClick={() => setCoverageFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-xs">
          {isEn ? 'No items match the current filter.' : 'Nenhum item corresponde ao filtro atual.'}
        </p>
      ) : (
        <div className="divide-y rounded-xl border">
          {filtered.map(({ row, semanticHits, lexicalChapters, coveredChapterCount, isUncovered }) => {
            const entity = row.entry.character
            const meta = kindMeta(row.entityKind)
            return (
              <div key={entity.id} className="space-y-2.5 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {onInspectEntity ? (
                        <button
                          type="button"
                          onClick={() => onInspectEntity(entity)}
                          className="hover:text-primary cursor-pointer font-serif text-base font-semibold transition-colors hover:underline"
                        >
                          {entity.name}
                        </button>
                      ) : (
                        <span className="font-serif text-base font-semibold">{entity.name}</span>
                      )}
                      <Badge variant="outline" className={`gap-1 text-xs ${meta.badgeClass}`}>
                        {meta.icon}
                        {meta.label}
                      </Badge>
                      <EntryReviewButton
                        bookId={bookId}
                        ask={ask}
                        kind="nonfiction"
                        entity={entity}
                        chapterIds={[
                          ...lexicalChapters.map(([id]) => id),
                          ...semanticHits.map((hit) => hit.chapterId),
                        ]}
                      />
                      {row.usedBeforeIntro && row.declaredIntroIdx !== undefined && (
                        <Badge
                          variant="outline"
                          className="gap-1 border-amber-500/40 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300"
                        >
                          <AlertTriangle className="size-3" />
                          {isEn
                            ? `Cited before C${row.declaredIntroIdx + 1}`
                            : `Citado antes de C${row.declaredIntroIdx + 1}`}
                        </Badge>
                      )}
                      {isUncovered && (
                        <Badge
                          variant="outline"
                          className="border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300"
                        >
                          {isEn
                            ? hybrid
                              ? 'No match detected'
                              : 'No textual mention'
                            : hybrid
                              ? 'Sem ocorrência detectada'
                              : 'Sem menção textual'}
                        </Badge>
                      )}
                    </div>
                    {entity.role && <p className="text-muted-foreground text-xs">{entity.role}</p>}
                  </div>

                  <div className="text-muted-foreground flex items-center gap-2 text-xs tabular-nums">
                    <span>
                      {coveredChapterCount}/{totalBodyChapters} {isEn ? 'chapters' : 'capítulos'}
                    </span>
                    {row.bodyTotalMentions > 0 && (
                      <>
                        <span>·</span>
                        <span>
                          {row.bodyTotalMentions} {isEn ? 'exact' : 'exatas'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Semantic matches */}
                {semanticHits.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground mr-1 inline-flex items-center gap-1 text-xs font-medium">
                      <Sparkles className="size-3" />
                      {isEn ? 'Similar passages:' : 'Trechos semelhantes:'}
                    </span>
                    {semanticHits.slice(0, 6).map((hit) => (
                      <button
                        key={`sem-${entity.id}-${hit.chapterId}`}
                        type="button"
                        onClick={() => onOpenChapter(hit.chapterId)}
                        title={
                          hit.heading
                            ? `${chapterLabel(hit.chapterId)} · ${hit.heading}`
                            : chapterLabel(hit.chapterId)
                        }
                        className="bg-primary/10 hover:bg-primary/20 text-foreground inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-primary/20 px-2 py-0.5 text-xs transition-colors"
                      >
                        <span className="font-medium">{chapterShort(hit.chapterId)}</span>
                        <span className="text-muted-foreground font-mono text-xs">
                          {Math.round(hit.score * 100)}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Exact lexical mentions */}
                {lexicalChapters.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground mr-1 text-xs font-medium">
                      {isEn ? 'Exact mentions:' : 'Menções exatas:'}
                    </span>
                    {lexicalChapters.slice(0, 8).map(([chId, count]) => (
                      <button
                        key={`lex-${entity.id}-${chId}`}
                        type="button"
                        onClick={() => onOpenChapter(chId)}
                        title={chapterLabel(chId)}
                        className="bg-muted/50 hover:bg-muted inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-xs transition-colors"
                      >
                        <span>{chapterShort(chId)}</span>
                        <span className="text-muted-foreground font-mono text-xs">{count}×</span>
                      </button>
                    ))}
                  </div>
                )}

                {!indexed && semanticHits.length === 0 && lexicalChapters.length === 0 && (
                  <p className="text-muted-foreground text-xs">
                    {isEn
                      ? 'Index the book to detect semantic coverage beyond exact words.'
                      : 'Indexe o livro para detectar cobertura semântica além das palavras exatas.'}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
