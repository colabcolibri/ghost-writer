export type BookKind = 'fiction' | 'nonfiction'
import { FICTION_AUDIT_PASSES as fiction } from './fiction.ts'
import { NONFICTION_AUDIT_PASSES as nonfiction } from './nonfiction.ts'
import { WRITING_REVIEW_PASSES } from './writing.ts'
export {
  fiction as FICTION_AUDIT_PASSES,
  fiction as AUDIT_PASSES,
  nonfiction as NONFICTION_AUDIT_PASSES,
  WRITING_REVIEW_PASSES,
}
const definitions = [...fiction, ...nonfiction, ...WRITING_REVIEW_PASSES]
export type AuditPassId = (typeof definitions)[number]['id']
export const categories = [
  ...new Set(definitions.map((p) => p.id)),
  'character',
  'loose_thread',
  'world_rule',
] as const
export const auditIds = [...new Set(definitions.map((p) => p.id)), 'full', 'writing_full'] as const
export const engineVersion = 2
const legacy: Record<string, string> = {
  loose_threads: 'thesis',
  loose_thread: 'thesis',
  characters: 'practice',
  character: 'practice',
  continuity: 'terminology',
  world_rule: 'terminology',
  timeline: 'learning_order',
  voice: 'editorial_voice',
}
export const profiles = {
  didactic: ['Didático', 'Didactic', 'learning_order', 'examples', 'practice'],
  practical: ['Guia prático', 'Practical guide', 'practice', 'examples', 'methodology'],
  technical: ['Técnico', 'Technical', 'methodology', 'learning_order', 'sources'],
  academic: ['Acadêmico', 'Academic', 'methodology', 'sources', 'contribution'],
  essay: ['Ensaio', 'Essay', 'contribution', 'sources'],
  personal: ['Memórias', 'Memoir', 'perspective'],
  biography: ['Biografia', 'Biography', 'perspective', 'sources'],
} as const
export type Profile = keyof typeof profiles
export function normalizeProfiles(value: unknown): Profile[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((x): x is Profile => typeof x === 'string' && Object.hasOwn(profiles, x)),
        ),
      ]
    : []
}
export interface AuditPassDefinition {
  id: AuditPassId
  collectionOnly?: boolean
  titlePt: string
  titleEn: string
  descPt: string
  descEn: string
}

export function getAuditPasses(kind: BookKind = 'fiction'): AuditPassDefinition[] {
  return kind === 'nonfiction' ? [...nonfiction] : [...fiction]
}
export function structuralPasses(kind: BookKind = 'fiction', selected?: Profile[], collection = false) {
  const active = normalizeProfiles(selected)
  const core = ['thesis', 'argument', 'evidence', 'terminology', 'editorial_voice']
  const enabled = new Set([...core, ...active.flatMap((x) => profiles[x].slice(2))])
  return getAuditPasses(kind).filter((p) =>
    collection
      ? p.collectionOnly
      : !p.collectionOnly && (kind === 'fiction' || !active.length || enabled.has(p.id)),
  )
}
export function getAuditPassLabel(
  passId: string,
  locale: 'pt-BR' | 'en',
  bookKind: BookKind = 'fiction',
): string {
  if (passId === 'full') return locale === 'en' ? 'Full Audit' : 'Auditoria Completa'
  if (passId === 'writing_full') {
    return locale === 'en' ? 'Full Writing Review' : 'Revisão Completa de Escrita'
  }
  if (bookKind === 'nonfiction' && Object.hasOwn(legacy, passId)) passId = legacy[passId]
  const passes = getAuditPasses(bookKind)
  const found =
    passes.find((p) => p.id === passId) ||
    WRITING_REVIEW_PASSES.find((p) => p.id === passId) ||
    nonfiction.find((p) => p.id === passId)
  if (!found) return passId
  return locale === 'en' ? found.titleEn : found.titlePt
}
