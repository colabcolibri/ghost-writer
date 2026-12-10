import type { BookKind, CharacterProfile, EntityKind } from '@/types/book'

export type XRayMode = 'cast-presence' | 'concept-coverage'

export interface EntityKindOption {
  id: EntityKind
  labelPt: string
  labelEn: string
  shortPt: string
  shortEn: string
  badgeClass: string
}

export const ENTITY_KIND_OPTIONS: Record<string, EntityKindOption> = {
  character: {
    id: 'character',
    labelPt: 'Personagem',
    labelEn: 'Character',
    shortPt: 'Personagem',
    shortEn: 'Character',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  concept: {
    id: 'concept',
    labelPt: 'Conceito-chave',
    labelEn: 'Key Concept',
    shortPt: 'Conceito',
    shortEn: 'Concept',
    badgeClass: 'border-violet-500/35 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  practice: {
    id: 'practice',
    labelPt: 'Prática / Exercício',
    labelEn: 'Practice / Exercise',
    shortPt: 'Prática',
    shortEn: 'Practice',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  case_study: {
    id: 'case_study',
    labelPt: 'Estudo de Caso / Cenário',
    labelEn: 'Case Study / Scenario',
    shortPt: 'Caso',
    shortEn: 'Case',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  framework: {
    id: 'framework',
    labelPt: 'Modelo / Framework',
    labelEn: 'Model / Framework',
    shortPt: 'Modelo',
    shortEn: 'Framework',
    badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  reference: {
    id: 'reference',
    labelPt: 'Referência / Autor / Estudo',
    labelEn: 'Reference / Author / Study',
    shortPt: 'Referência',
    shortEn: 'Reference',
    badgeClass: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
  myth: {
    id: 'myth',
    labelPt: 'Mito / Armadilha',
    labelEn: 'Myth / Pitfall',
    shortPt: 'Mito',
    shortEn: 'Myth',
    badgeClass: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
}

export function resolveEntityKind(
  character: Pick<CharacterProfile, 'entityKind'> | null | undefined,
  bookKind: BookKind,
): EntityKind {
  const raw = character?.entityKind?.trim()
  if (raw) {
    return raw as EntityKind
  }
  return bookKind === 'nonfiction' ? 'concept' : 'character'
}

export interface BookKindModuleSpec {
  kind: BookKind
  xrayMode: XRayMode
  defaultEntityKind: EntityKind
  allowedEntityKinds: EntityKind[]
  /** Whether the entity editor/view shows 3x4 portrait & narrative voice tabs */
  usesNarrativeDossier: boolean
}

export const BOOK_KIND_MODULES: Record<BookKind, BookKindModuleSpec> = {
  fiction: {
    kind: 'fiction',
    xrayMode: 'cast-presence',
    defaultEntityKind: 'character',
    allowedEntityKinds: ['character'],
    usesNarrativeDossier: true,
  },
  nonfiction: {
    kind: 'nonfiction',
    xrayMode: 'concept-coverage',
    defaultEntityKind: 'concept',
    allowedEntityKinds: ['concept', 'practice', 'case_study'],
    usesNarrativeDossier: false,
  },
}

export function getBookKindModule(kind: BookKind): BookKindModuleSpec {
  return BOOK_KIND_MODULES[kind] || BOOK_KIND_MODULES.fiction
}

/**
 * Safely normalizes dossier/entity text fields that an MCP agent might save as
 * a string, string[], or object into a clean displayable string.
 */
export function formatProfileTextField(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
      .filter(Boolean)
      .map((line) => (line.startsWith('•') || line.startsWith('-') ? line : `• ${line}`))
      .join('\n')
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${formatProfileTextField(v)}`)
      .filter((line) => !line.endsWith(': '))
      .join('\n')
  }
  return ''
}
