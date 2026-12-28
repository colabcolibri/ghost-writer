export interface NonfictionEntityTypeSpec {
  id: string
  label: string
  description?: string
  criteria?: string
  /** Whether this type is active for this book (defaults to true when omitted) */
  enabled?: boolean
}

export interface NonfictionTaxonomyConfig {
  entityTypes: NonfictionEntityTypeSpec[]
  verificationCriteria?: string[]
}

/**
 * Reference catalog of common Non-Fiction entity types.
 * Not enforced as rigid templates — serves as a shared starting reference
 * for the author and AI to pick, adapt, rename, or replace per book.
 */
export const NONFICTION_REFERENCE_ENTITY_TYPES: NonfictionEntityTypeSpec[] = [
  {
    id: 'concept',
    label: 'Conceito',
    description: 'Ideia central, distinção ou vocabulário estruturante da obra.',
    criteria: 'Cadastrar quando aparecer em 2+ capítulos ou sustentar uma seção inteira.',
  },
  {
    id: 'practice',
    label: 'Prática / Exercício',
    description: 'Roteiro, técnica ou protocolo aplicável pelo leitor.',
    criteria: 'Cadastrar práticas com passo a passo ou aplicação clara no texto.',
  },
  {
    id: 'case_study',
    label: 'Estudo de Caso / Cenário',
    description: 'Cenário pedagógico recorrente ou caso real analisado em profundidade.',
    criteria:
      'Só cadastrar a situação quando o livro a analisar em profundidade. Participantes de exemplos não recebem fichas individuais.',
  },
  {
    id: 'framework',
    label: 'Modelo / Framework',
    description: 'Estrutura composta por etapas, pilares ou matriz que organiza o método.',
    criteria: 'Cadastrar sistemas com componentes nomeados que se repetem ao longo do livro.',
  },
  {
    id: 'reference',
    label: 'Referência / Autor / Estudo',
    description: 'Pesquisa, pensador, experimento ou obra citada com recorrência.',
    criteria: 'Cadastrar fontes que sustentam argumentos centrais e precisam de citação consistente.',
  },
  {
    id: 'myth',
    label: 'Mito / Armadilha',
    description: 'Equívoco comum ou anti-padrão que o livro contrasta e desmonta.',
    criteria: 'Cadastrar equívocos recorrentes tratados explicitamente pelo autor.',
  },
]

export const NONFICTION_REFERENCE_VERIFICATION_CRITERIA: string[] = [
  'Coerência entre a definição inicial de cada conceito e seu uso nos capítulos seguintes.',
  'Revisar sobreposições semânticas entre capítulos (similaridade ≥ 80%) para decidir entre consolidar ou manter como reforço.',
  'Garantir que promessas e perguntas abertas na introdução tenham fechamento claro até o fim.',
  'Verificar se conceitos centrais estão realmente cobertos no manuscrito (sem lacunas).',
]

export const DEFAULT_NONFICTION_ENTITY_TYPES: NonfictionEntityTypeSpec[] =
  NONFICTION_REFERENCE_ENTITY_TYPES.filter((t) => ['concept', 'practice', 'framework'].includes(t.id))

const TYPE_BADGE_CLASSES: Record<string, string> = {
  concept: 'border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-300',
  practice: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  case_study: 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  framework: 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  reference: 'border-indigo-500/35 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  myth: 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300',
}

const FALLBACK_BADGE_PALETTE = [
  'border-teal-500/35 bg-teal-500/12 text-teal-700 dark:text-teal-300',
  'border-fuchsia-500/35 bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300',
  'border-orange-500/35 bg-orange-500/12 text-orange-700 dark:text-orange-300',
  'border-cyan-500/35 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300',
]

export function slugifyEntityTypeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export function getEntityTypeBadgeClass(typeId: string): string {
  if (TYPE_BADGE_CLASSES[typeId]) return TYPE_BADGE_CLASSES[typeId]
  let hash = 0
  for (let i = 0; i < typeId.length; i += 1) {
    hash = (hash * 31 + typeId.charCodeAt(i)) >>> 0
  }
  return FALLBACK_BADGE_PALETTE[hash % FALLBACK_BADGE_PALETTE.length]
}

function formatFallbackLabel(typeId: string): string {
  const ref = NONFICTION_REFERENCE_ENTITY_TYPES.find((item) => item.id === typeId)
  if (ref) return ref.label
  return typeId.replace(/[_-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
}

/**
 * Resolves the active Non-Fiction taxonomy for a book without breaking legacy books:
 * - Uses `taxonomy.entityTypes` if configured on the book, otherwise falls back to the 3 defaults.
 * - Preserve legacy types for display unless the author explicitly disabled them.
 */
export function resolveNonfictionTaxonomy(
  taxonomy?: NonfictionTaxonomyConfig | null,
  existingEntities?: Array<{ entityKind?: string }>,
): NonfictionTaxonomyConfig {
  const baseTypes =
    taxonomy?.entityTypes && taxonomy.entityTypes.length > 0
      ? taxonomy.entityTypes
      : DEFAULT_NONFICTION_ENTITY_TYPES

  const disabled = new Set(
    baseTypes.filter((t) => t.enabled === false).map((t) => slugifyEntityTypeId(t.id || t.label)),
  )
  const seen = new Set<string>()
  const entityTypes: NonfictionEntityTypeSpec[] = []

  for (const item of baseTypes) {
    if (item.enabled === false) continue
    const id = slugifyEntityTypeId(item.id || item.label)
    if (!id || seen.has(id)) continue
    seen.add(id)
    entityTypes.push({
      id,
      label: item.label?.trim() || formatFallbackLabel(id),
      ...(item.description?.trim() ? { description: item.description.trim() } : {}),
      ...(item.criteria?.trim() ? { criteria: item.criteria.trim() } : {}),
      enabled: true,
    })
  }

  for (const entity of existingEntities || []) {
    const raw = entity.entityKind?.trim()
    if (!raw || raw === 'character') continue
    const id = slugifyEntityTypeId(raw)
    if (!id || seen.has(id) || disabled.has(id)) continue
    seen.add(id)
    const ref = NONFICTION_REFERENCE_ENTITY_TYPES.find((r) => r.id === id)
    entityTypes.push(
      ref ? { ...ref, enabled: true } : { id, label: formatFallbackLabel(id), enabled: true },
    )
  }

  const verificationCriteria = (taxonomy?.verificationCriteria || [])
    .map((line) => line.trim())
    .filter(Boolean)

  return {
    entityTypes,
    verificationCriteria,
  }
}

export interface EditableNonfictionEntityType extends NonfictionEntityTypeSpec {
  enabled: boolean
  isReference: boolean
}

/**
 * Builds the full editable list for Book Settings:
 * - All 6 built-in reference types (active if enabled in book taxonomy, or in the 3 defaults if not configured yet)
 * - Any custom types already configured on the book or present in saved entities
 */
export function buildEditableNonfictionEntityTypes(
  taxonomy?: NonfictionTaxonomyConfig | null,
  existingEntities?: Array<{ entityKind?: string }>,
): EditableNonfictionEntityType[] {
  const hasCustomConfig = Boolean(taxonomy?.entityTypes && taxonomy.entityTypes.length > 0)
  const configuredById = new Map<string, NonfictionEntityTypeSpec>()
  for (const item of taxonomy?.entityTypes || []) {
    const id = slugifyEntityTypeId(item.id || item.label)
    if (id) configuredById.set(id, { ...item, id })
  }

  const usedIds = new Set<string>()
  for (const entity of existingEntities || []) {
    const raw = entity.entityKind?.trim()
    if (raw && raw !== 'character') usedIds.add(slugifyEntityTypeId(raw))
  }

  const defaultActiveIds = new Set(DEFAULT_NONFICTION_ENTITY_TYPES.map((t) => t.id))
  const result: EditableNonfictionEntityType[] = []
  const seen = new Set<string>()

  for (const ref of NONFICTION_REFERENCE_ENTITY_TYPES) {
    seen.add(ref.id)
    const saved = configuredById.get(ref.id)
    const enabled = saved
      ? saved.enabled !== false
      : hasCustomConfig
        ? usedIds.has(ref.id)
        : defaultActiveIds.has(ref.id) || usedIds.has(ref.id)
    result.push({
      id: ref.id,
      label: saved?.label?.trim() || ref.label,
      description: saved?.description ?? ref.description,
      criteria: saved?.criteria ?? ref.criteria,
      enabled,
      isReference: true,
    })
  }

  for (const [id, saved] of configuredById.entries()) {
    if (seen.has(id)) continue
    seen.add(id)
    result.push({
      id,
      label: saved.label?.trim() || formatFallbackLabel(id),
      description: saved.description || '',
      criteria: saved.criteria || '',
      enabled: saved.enabled !== false,
      isReference: false,
    })
  }

  for (const id of usedIds) {
    if (seen.has(id)) continue
    seen.add(id)
    result.push({
      id,
      label: formatFallbackLabel(id),
      description: '',
      criteria: '',
      enabled: true,
      isReference: false,
    })
  }

  return result
}

export function findNonfictionEntityType(
  taxonomy: NonfictionTaxonomyConfig,
  entityKind?: string,
): NonfictionEntityTypeSpec {
  const normalized = entityKind ? slugifyEntityTypeId(entityKind) : ''
  const found = taxonomy.entityTypes.find((item) => item.id === normalized)
  if (found) return found
  if (normalized) return { id: normalized, label: formatFallbackLabel(normalized), enabled: false }
  return (
    taxonomy.entityTypes[0] || {
      id: normalized || 'concept',
      label: formatFallbackLabel(normalized || 'concept'),
    }
  )
}
