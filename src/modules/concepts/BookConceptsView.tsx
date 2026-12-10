import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppEmptyState,
  AppPageHeader,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useI18n } from '@/i18n'
import {
  formatProfileTextField,
  resolveEntityKind,
} from '@/lib/book-kind-modules'
import {
  findNonfictionEntityType,
  getEntityTypeBadgeClass,
  resolveNonfictionTaxonomy,
} from '@/lib/nonfiction-taxonomy'
import { buildCharacterMap } from '@/lib/character-detector'
import { buildEntityPresenceRows, partitionChapters } from '@/lib/editorial-metrics'
import { vectorRepository, type VectorConceptCoverageHit } from '@/lib/vector-repository'
import { ConceptEditorDialog } from './ConceptEditorDialog'
import type { BookBundle, CharacterProfile, EntityKind } from '@/types/book'

interface BookConceptsViewProps {
  bundle: BookBundle
  focusedConceptId: string | null
  onFocusConcept: (conceptId: string | null) => void
  onUpdateConcepts: (concepts: CharacterProfile[]) => Promise<void>
  onJumpToLocation: (chapterId: string, paragraphIndex: number) => void
}

function ConceptDetailBlock({
  title,
  value,
  icon,
}: {
  title: string
  value?: unknown
  icon: React.ReactNode
}) {
  const formatted = formatProfileTextField(value)
  if (!formatted) return null
  return (
    <div className="bg-surface/40 space-y-2 rounded-xl border p-4">
      <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase opacity-75">
        {icon}
        <span>{title}</span>
      </div>
      <p className="text-foreground/90 text-sm leading-relaxed whitespace-pre-line">{formatted}</p>
    </div>
  )
}

export function BookConceptsView({
  bundle,
  focusedConceptId,
  onFocusConcept,
  onUpdateConcepts,
  onJumpToLocation,
}: BookConceptsViewProps) {
  const { locale } = useI18n()
  const isEn = locale === 'en'
  const { meta, characters: concepts, chaptersContent, tags } = bundle

  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | EntityKind>('all')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingConcept, setEditingConcept] = useState<CharacterProfile | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CharacterProfile | null>(null)
  const [semanticCoverage, setSemanticCoverage] = useState<VectorConceptCoverageHit[]>(
    () => vectorRepository.getCachedAnalysis(meta.id)?.conceptCoverage || [],
  )

  useEffect(() => {
    let active = true
    void vectorRepository
      .getAnalysis(meta.id)
      .then((res) => {
        if (active) setSemanticCoverage(res.conceptCoverage || [])
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [meta.id])

  const { bodyChapters } = useMemo(() => partitionChapters(meta.chapters), [meta.chapters])

  const presenceRows = useMemo(() => {
    const map = buildCharacterMap(bodyChapters, chaptersContent, concepts, tags.ignoredMentions || [])
    return buildEntityPresenceRows(bodyChapters, map, 'nonfiction')
  }, [bodyChapters, chaptersContent, concepts, tags.ignoredMentions])

  const rowById = useMemo(
    () => new Map(presenceRows.map((r) => [r.entry.character.id, r])),
    [presenceRows],
  )

  const filteredConcepts = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return concepts.filter((item) => {
      const kind = resolveEntityKind(item, 'nonfiction')
      if (kindFilter !== 'all' && kind !== kindFilter) return false
      if (!q) return true
      const hay = `${item.name} ${item.role || ''} ${item.summary || ''} ${(item.aliases || []).join(' ')}`.toLocaleLowerCase('pt-BR')
      return hay.includes(q)
    })
  }, [concepts, query, kindFilter])

  const selected = useMemo(() => {
    if (focusedConceptId) {
      const found = concepts.find((c) => c.id === focusedConceptId)
      if (found) return found
    }
    return filteredConcepts[0] || concepts[0] || null
  }, [focusedConceptId, concepts, filteredConcepts])

  const selectedRow = selected ? rowById.get(selected.id) : undefined
  const selectedSemanticHits = useMemo(() => {
    if (!selected) return []
    return semanticCoverage
      .filter((hit) => hit.conceptId === selected.id)
      .sort((a, b) => b.score - a.score)
  }, [selected, semanticCoverage])
  const chapterIndexById = useMemo(
    () => new Map(bodyChapters.map((ch, idx) => [ch.id, { ch, num: idx + 1 }])),
    [bodyChapters],
  )
  const selectedKind = selected ? resolveEntityKind(selected, 'nonfiction') : 'concept'
  const introChapterIdx = selected?.introducedInChapterId
    ? bodyChapters.findIndex((c) => c.id === selected.introducedInChapterId)
    : -1

  const activeTaxonomy = useMemo(
    () => resolveNonfictionTaxonomy(meta.nonfictionTaxonomy, concepts),
    [meta.nonfictionTaxonomy, concepts],
  )

  const countsByType = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of concepts) {
      const k = resolveEntityKind(c, 'nonfiction')
      map.set(k, (map.get(k) || 0) + 1)
    }
    return map
  }, [concepts])

  async function handleSaveConcept(next: CharacterProfile) {
    const exists = concepts.some((c) => c.id === next.id)
    const updated = exists
      ? concepts.map((c) => (c.id === next.id ? next : c))
      : [...concepts, next]
    await onUpdateConcepts(updated)
    onFocusConcept(next.id)
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    const updated = concepts.filter((c) => c.id !== deleteTarget.id)
    await onUpdateConcepts(updated)
    if (focusedConceptId === deleteTarget.id) {
      onFocusConcept(updated[0]?.id || null)
    }
    setDeleteTarget(null)
  }

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-8 lg:px-10">
        <AppPageHeader
          title={isEn ? 'Concepts & Practices' : 'Conceitos & Práticas'}
          subtitle={
            isEn
              ? 'Structured knowledge base of core concepts, practical tools, and recurring pedagogical scenarios.'
              : 'Base estruturada de conceitos-chave, práticas aplicáveis e cenários pedagógicos do livro.'
          }
          actions={
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setEditingConcept(null)
                setEditorOpen(true)
              }}
            >
              <Plus className="size-4" />
              {isEn ? 'New entry' : 'Novo item'}
            </Button>
          }
        />

        {/* Compact Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? 'Search concept or alias...' : 'Buscar conceito ou alias...'}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Select
            value={kindFilter}
            onValueChange={(v) => setKindFilter(v as 'all' | EntityKind)}
          >
            <SelectTrigger className="h-8 w-[220px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {isEn ? `All types (${concepts.length})` : `Todos os tipos (${concepts.length})`}
              </SelectItem>
              {activeTaxonomy.entityTypes.map((typeSpec) => (
                <SelectItem key={typeSpec.id} value={typeSpec.id}>
                  {typeSpec.label} ({countsByType.get(typeSpec.id) || 0})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {concepts.length === 0 ? (
          <AppEmptyState
            icon={<Lightbulb className="size-8" />}
            title={isEn ? 'No concepts or practices yet' : 'Nenhum conceito ou prática cadastrado'}
            description={
              isEn
                ? 'Register the core concepts and practical tools your book teaches to track coverage and logical progression.'
                : 'Cadastre os conceitos centrais e ferramentas práticas que seu livro ensina para acompanhar cobertura e ordem didática.'
            }
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingConcept(null)
                  setEditorOpen(true)
                }}
              >
                <Plus className="mr-1.5 size-4" />
                {isEn ? 'Create first concept' : 'Criar primeiro conceito'}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
            {/* Left Master List */}
            <Card className="editorial-sheet h-fit">
              <CardContent className="divide-y p-2">
                {filteredConcepts.length === 0 ? (
                  <p className="text-muted-foreground p-4 text-center text-xs">
                    {isEn ? 'No matching entries.' : 'Nenhum item encontrado.'}
                  </p>
                ) : (
                  filteredConcepts.map((item) => {
                    const active = selected?.id === item.id
                    const kind = resolveEntityKind(item, 'nonfiction')
                    const typeSpec = findNonfictionEntityType(activeTaxonomy, kind)
                    const row = rowById.get(item.id)
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onFocusConcept(item.id)}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-lg p-3 text-left transition-colors ${
                          active ? 'bg-primary/10' : 'hover:bg-muted/40'
                        }`}
                      >
                        <span
                          className="mt-1.5 size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-serif text-sm font-semibold">
                              {item.name}
                            </span>
                            <span className="text-muted-foreground shrink-0 font-mono text-[11px] tabular-nums">
                              {row?.bodyTotalMentions ?? 0}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={`px-1.5 py-0 text-[10px] ${getEntityTypeBadgeClass(typeSpec.id)}`}
                            >
                              {typeSpec.label}
                            </Badge>
                            {row?.usedBeforeIntro && (
                              <AlertTriangle className="size-3 text-amber-500" />
                            )}
                          </div>
                        </div>
                      </button>
                    )
                  })
                )}
              </CardContent>
            </Card>

            {/* Right Detail Panel */}
            {selected && (
              <Card className="editorial-sheet">
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 border-b pb-5">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="size-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: selected.color }}
                      />
                      <h2 className="font-serif text-2xl font-semibold">{selected.name}</h2>
                      {(() => {
                        const selectedSpec = findNonfictionEntityType(activeTaxonomy, selectedKind)
                        return (
                          <Badge
                            variant="outline"
                            className={`text-xs ${getEntityTypeBadgeClass(selectedSpec.id)}`}
                          >
                            {selectedSpec.label}
                          </Badge>
                        )
                      })()}
                    </div>
                    {formatProfileTextField(selected.summary) && (
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {formatProfileTextField(selected.summary)}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      {introChapterIdx >= 0 && (
                        <Badge variant="secondary" className="gap-1 font-normal">
                          <Star className="size-3 fill-amber-400 text-amber-500" />
                          {isEn
                            ? `Introduced in C${introChapterIdx + 1}: ${bodyChapters[introChapterIdx]?.title}`
                            : `Introduzido em C${introChapterIdx + 1}: ${bodyChapters[introChapterIdx]?.title}`}
                        </Badge>
                      )}
                      {selected.aliases && selected.aliases.length > 0 && (
                        <span className="text-muted-foreground">
                          Aliases: <span className="font-mono">{selected.aliases.join(', ')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => {
                        setEditingConcept(selected)
                        setEditorOpen(true)
                      }}
                    >
                      <Pencil className="size-3.5" />
                      {isEn ? 'Edit' : 'Editar'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(selected)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-5">
                  {selectedRow?.usedBeforeIntro && selectedRow.declaredIntroIdx !== undefined && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="size-4 shrink-0" />
                      {isEn
                        ? `Cited in C${selectedRow.firstSeenIdx + 1} before its declared introduction in C${selectedRow.declaredIntroIdx + 1}.`
                        : `Citado em C${selectedRow.firstSeenIdx + 1} antes da introdução declarada em C${selectedRow.declaredIntroIdx + 1}.`}
                    </div>
                  )}

                  <div className="grid gap-4">
                    <ConceptDetailBlock
                      title={isEn ? 'Core definition' : 'Definição central'}
                      value={selected.definition}
                      icon={<BookOpen className="size-3.5" />}
                    />
                    <ConceptDetailBlock
                      title={isEn ? 'Application steps' : 'Passos de aplicação'}
                      value={selected.applicationSteps}
                      icon={<Wrench className="size-3.5" />}
                    />
                    <ConceptDetailBlock
                      title={isEn ? 'Common pitfalls' : 'Armadilhas comuns'}
                      value={selected.commonPitfalls}
                      icon={<AlertTriangle className="size-3.5" />}
                    />
                    <ConceptDetailBlock
                      title={isEn ? 'Editorial notes' : 'Notas editoriais'}
                      value={selected.notes}
                      icon={<Compass className="size-3.5" />}
                    />
                  </div>

                  {/* Chapter Occurrences */}
                  <div className="space-y-3 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
                        <Sparkles className="size-3.5" />
                        {isEn ? 'Chapter coverage' : 'Cobertura nos capítulos'}
                      </span>
                      <span className="text-muted-foreground text-xs tabular-nums">
                        {selectedSemanticHits.length > 0
                          ? `${selectedSemanticHits.length} ${isEn ? 'semantic' : 'semânticos'} · `
                          : ''}
                        {selectedRow?.bodyTotalMentions ?? 0}{' '}
                        {isEn ? 'exact' : 'exatas'} · {selectedRow?.bodyChaptersCount ?? 0}/
                        {bodyChapters.length} {isEn ? 'chapters' : 'capítulos'}
                      </span>
                    </div>

                    {selectedSemanticHits.length > 0 && (
                      <div className="bg-primary/5 space-y-2 rounded-lg border border-primary/20 p-3">
                        <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold uppercase">
                          <Sparkles className="text-primary size-3" />
                          {isEn ? 'Semantic affinity (vectors)' : 'Afinidade semântica (vetores)'}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedSemanticHits.slice(0, 6).map((hit) => {
                            const info = chapterIndexById.get(hit.chapterId)
                            const label = info
                              ? `Cap. ${info.num} · ${info.ch.title}`
                              : hit.chapterId
                            return (
                              <button
                                key={`sem-${hit.chapterId}`}
                                type="button"
                                onClick={() => onJumpToLocation(hit.chapterId, 0)}
                                title={hit.heading ? `${label} · ${hit.heading}` : label}
                                className="bg-background hover:bg-primary/15 hover:text-primary inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors"
                              >
                                <span className="font-medium">
                                  {info ? `C${info.num}` : hit.chapterId}
                                </span>
                                <span className="text-muted-foreground font-mono text-[11px]">
                                  {Math.round(hit.score * 100)}%
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {selectedRow && selectedRow.entry.chapters.length > 0 ? (
                      <div className="space-y-2">
                        {selectedRow.entry.chapters.map((chPresence) => (
                          <div
                            key={chPresence.chapterId}
                            className="bg-surface/35 space-y-1.5 rounded-lg border p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-serif text-sm font-medium">
                                {chPresence.chapterTitle}
                              </span>
                              <Badge variant="secondary" className="text-xs tabular-nums">
                                {chPresence.count}×
                              </Badge>
                            </div>
                            <div className="space-y-1">
                              {chPresence.occurrences.slice(0, 3).map((occ, idx) => (
                                <button
                                  key={`${chPresence.chapterId}-${occ.paragraphIndex}-${idx}`}
                                  type="button"
                                  onClick={() =>
                                    onJumpToLocation(chPresence.chapterId, occ.paragraphIndex)
                                  }
                                  className="text-muted-foreground hover:text-foreground hover:bg-muted/40 block w-full cursor-pointer rounded px-2 py-1 text-left text-xs transition-colors"
                                >
                                  “{occ.snippet}”
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-xs">
                        {isEn
                          ? 'No lexical matches detected yet. Add short aliases used in the prose to improve detection.'
                          : 'Nenhuma ocorrência literal detectada ainda. Adicione aliases curtos usados no texto para melhorar o rastreamento.'}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        <ConceptEditorDialog
          open={editorOpen}
          onOpenChange={setEditorOpen}
          concept={editingConcept}
          chapters={bodyChapters}
          taxonomy={activeTaxonomy}
          defaultColorIndex={concepts.length}
          onSave={handleSaveConcept}
        />

        <AppConfirmDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(isOpen) => {
            if (!isOpen) setDeleteTarget(null)
          }}
          title={
            isEn
              ? `Remove "${deleteTarget?.name ?? ''}"?`
              : `Remover "${deleteTarget?.name ?? ''}"?`
          }
          description={
            isEn
              ? 'This entry will be removed from concepts.json.'
              : 'Esta ficha será removida de concepts.json.'
          }
          confirmLabel={isEn ? 'Remove' : 'Remover'}
          cancelLabel={isEn ? 'Cancel' : 'Cancelar'}
          destructive
          onConfirm={handleConfirmDelete}
        />
      </div>
    </ScrollArea>
  )
}
