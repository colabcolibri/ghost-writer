import type { ChapterKind } from '../lib/editorial-sections'

export type { ChapterKind }
export type ChapterStatus = 'ideia' | 'rascunho' | 'revisao' | 'pronto'
export type PageTemplateId =
  | 'editorial-classico'
  | 'literario-elegante'
  | 'pocket-romance'
  | 'moderno-nao-ficcao'
  | 'caderno-pratico'
  | 'ensaio-academico'
export type CoverLayoutId =
  | 'imagem-cheia'
  | 'imagem-topo'
  | 'imagem-central'
  | 'tipografico'
  | 'arte-pronta'

export type CoverLogoSize = 'sm' | 'md' | 'lg'
export type CoverFrameStyle = 'none' | 'thin' | 'double'
export type CoverOverlayStrength = 'none' | 'soft' | 'medium' | 'strong'
export type CoverSlotZone = 'top' | 'middle' | 'bottom'
export type CoverSlotAlign = 'left' | 'center' | 'right'

export interface CoverSlotPlacement {
  visible?: boolean
  zone?: CoverSlotZone
  align?: CoverSlotAlign
  /** Fine vertical offset in px (e.g. -60 to +60) */
  offsetY?: number
}

export interface BookCoverSlots {
  /** Eyebrow + Title + Subtitle block */
  titleBlock?: CoverSlotPlacement
  /** Author name block */
  author?: CoverSlotPlacement
  /** Tagline / cover blurb block */
  tagline?: CoverSlotPlacement
  /** Bottom publisher logo + publisher text block */
  footer?: CoverSlotPlacement
}

export interface BookCoverConfig {
  layout: CoverLayoutId
  title?: string
  subtitle?: string
  author?: string
  tagline?: string
  /** Optional eyebrow label above the title (e.g. collection name or edition) */
  eyebrow?: string
  /** Optional publisher / imprint text shown at the bottom of the cover */
  publisher?: string
  imageName?: string
  /** Optional publisher/imprint logo image filename stored in book assets/ */
  logoName?: string
  logoSize?: CoverLogoSize
  /** Invert dark logos to white for dark covers */
  logoInvert?: boolean
  /** Custom background hex color for non-full-bleed layouts (empty = paper color) */
  backgroundColor?: string
  /** Custom text hex color (empty = automatic high-contrast color) */
  textColor?: string
  /** Editorial border frame inset inside the cover */
  frameStyle?: CoverFrameStyle
  /** Gradient scrim strength for 'imagem-cheia' layout */
  overlayStrength?: CoverOverlayStrength
  textTone?: 'light' | 'dark'
  /** Per-element visibility and positioning overrides */
  slots?: BookCoverSlots
}

export type BookImageFilterMode = 'none' | 'duotone' | 'grayscale'
export type BookImageBorderStyle = 'none' | 'thin' | 'double'
export type BookImageCornerStyle = 'sharp' | 'subtle'

export interface BookImageStyleConfig {
  mode: BookImageFilterMode
  shadowColor: string
  highlightColor: string
  matchPaperHighlight?: boolean
  intensity: number
  contrast: number
  blendWithPaper?: boolean
  border: BookImageBorderStyle
  corners: BookImageCornerStyle
  showCaptions?: boolean
  applyToCover?: boolean
}

export const DEFAULT_BOOK_IMAGE_STYLE: BookImageStyleConfig = {
  mode: 'none',
  shadowColor: '#261e1a',
  highlightColor: '#f7f3eb',
  matchPaperHighlight: true,
  intensity: 95,
  contrast: 108,
  blendWithPaper: false,
  border: 'none',
  corners: 'sharp',
  showCaptions: true,
  applyToCover: false,
}

export type BookTextAlign = 'justify' | 'left'
export type BookFontFamilyId = import('@ghost/docs').DocumentFontFamilyId

export interface BookEditorialRules {
  /** Move a heading (or stacked headings) to the next page if the following content does not fit */
  avoidOrphanHeadings?: boolean
  /** Suppress first-line paragraph indent right after headings, dividers, quotes, tables, lists, or images */
  noIndentAfterHeading?: boolean
  /** Prevent a scene divider (* * *) from sitting alone at the bottom of a page */
  avoidOrphanDividers?: boolean
  /** Hide the running header on the first page of every chapter (regardless of template) */
  hideOpeningHeader?: boolean
  /** Render a classic 2-3 line drop cap on the opening prose paragraph of each chapter */
  dropCap?: boolean
  /** Always start chapters on an odd (right-hand / recto) page by inserting a blank verso page when needed */
  startChaptersOnOddPage?: boolean
  /** Allow long prose paragraphs to flow across page breaks (min 2 orphan/widow lines) instead of moving the whole paragraph */
  allowParagraphSplit?: boolean
}

export const DEFAULT_EDITORIAL_RULES: Required<BookEditorialRules> = {
  avoidOrphanHeadings: true,
  noIndentAfterHeading: true,
  avoidOrphanDividers: true,
  hideOpeningHeader: false,
  dropCap: false,
  startChaptersOnOddPage: false,
  allowParagraphSplit: false,
}

export interface BookLayoutConfig {
  fontFamily?: BookFontFamilyId
  fontSize: number
  lineHeight: number
  paragraphGap: number
  firstLineIndent: number
  textAlign?: BookTextAlign
  hyphenation?: boolean
  textWrap?: 'wrap' | 'pretty'
  paperColor?: string
  imageStyle?: BookImageStyleConfig
  editorialRules?: BookEditorialRules
}

export interface BookAgentContext {
  genreAndAudience?: string
  writingVoice?: string
  worldRules?: string
  imageStyleGuide?: string
  editorialGuidelines?: string
}

export const DEFAULT_BOOK_LAYOUT: BookLayoutConfig = {
  fontFamily: 'newsreader',
  fontSize: 15,
  lineHeight: 1.38,
  paragraphGap: 8,
  firstLineIndent: 24,
  textAlign: 'justify',
  hyphenation: true,
  paperColor: '#faf7f0',
}

export interface BookPart {
  id: string
  title: string
  order: number
}

export type PageVerticalAlign = 'top' | 'center' | 'bottom'
export type PageTextAlign = 'default' | 'left' | 'center' | 'right'

export interface BookChapter {
  id: string
  partId: string
  kind?: ChapterKind
  presetId?: SectionPresetId
  hideChrome?: boolean
  /** Absent means automatic according to the section and book settings. */
  dropCap?: boolean
  pageVerticalAlign?: PageVerticalAlign
  pageTextAlign?: PageTextAlign
  title: string
  status: ChapterStatus
  order: number
  file: string
  knowledgeRefs?: string[]
  promoEnabled?: boolean
}

export function shouldOmitPageChrome(chapter: BookChapter): boolean {
  return (
    chapter.kind === 'cover' ||
    chapter.kind === 'toc' ||
    chapter.kind === 'catalog' ||
    chapter.kind === 'promo' ||
    Boolean(chapter.hideChrome)
  )
}

import type { NonfictionTaxonomyConfig } from '../lib/nonfiction-taxonomy'
import type { SectionPresetId } from '../lib/editorial-sections'

export type { NonfictionEntityTypeSpec, NonfictionTaxonomyConfig } from '../lib/nonfiction-taxonomy'

export interface BookTranslationMeta {
  code: string
  label: string
  title?: string
  subtitle?: string
  description?: string
  chapterTitles?: Record<string, string>
}

export type BookKind = import('../lib/evaluation/index').BookKind

export interface BookCatalogData {
  /** Ex.: "Luciano Jr., Sérgio" (se vazio, deriva de meta.author) */
  authorInverted?: string
  /** Código Cutter-Sanborn (ex.: "L937c") */
  cutter?: string
  /** Título principal (se vazio, usa meta.title) */
  title?: string
  /** Subtítulo (se vazio, usa meta.subtitle) */
  subtitle?: string
  /** Nome completo do autor na entrada de responsabilidade */
  authorDisplay?: string
  /** Tradutor, ilustrador, revisor, etc. (ex.: "Revisão: Maria Silva") */
  contributors?: string
  /** Ex.: "1. ed." */
  edition?: string
  /** Cidade de publicação (ex.: "São Paulo") */
  city?: string
  /** Editora ou selo (ex.: "Edição do Autor") */
  publisher?: string
  /** Ano de publicação (ex.: "2026") */
  year?: string
  /** Descrição física (ex.: "180 p. ; 21 cm") */
  physicalDesc?: string
  /** ISBN-13 (ex.: "978-65-00-00000-0") */
  isbn?: string
  /** Assuntos numerados / entradas secundárias (1 por linha ou separados por ;) */
  subjects?: string
  /** Classificação Decimal de Dewey (ex.: "158.2") */
  cdd?: string
  /** Classificação Decimal Universal (opcional) */
  cdu?: string
  /** Bibliotecário responsável (ex.: "Bibliotecário: Nome — CRB-8/0000") */
  librarian?: string
  /** Nota de copyright / créditos editoriais exibida acima da ficha */
  copyrightNote?: string
}

export interface BookMeta {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  format?: 'linear' | 'interactive'
  adaptedFrom?: string
  hasNarrative?: boolean
  bookKind?: BookKind
  editorialProfiles?: import("../lib/evaluation/index.ts").Profile[]
  language?: string
  translations?: BookTranslationMeta[]
  targetWords: number
  pageTemplate?: PageTemplateId
  layoutConfig?: BookLayoutConfig
  coverConfig?: BookCoverConfig
  catalogData?: BookCatalogData
  agentContext?: BookAgentContext
  nonfictionTaxonomy?: NonfictionTaxonomyConfig
  createdAt: string
  updatedAt: string
  parts: BookPart[]
  chapters: BookChapter[]
}

export interface BookSummary {
  id: string
  title: string
  subtitle: string
  author: string
  description: string
  format?: 'linear' | 'interactive'
  adaptedFrom?: string
  hasNarrative?: boolean
  bookKind?: BookKind
  editorialProfiles?: import("../lib/evaluation/index.ts").Profile[]
  targetWords: number
  updatedAt: string
  passageCount?: number
  chapterCount: number
  characterCount: number
  totalWords: number
  collectionId?: string
  collectionTitle?: string
  tomeNumber?: number
}

export type EntityKind =
  | 'character'
  | 'concept'
  | 'practice'
  | 'case_study'
  | 'framework'
  | 'reference'
  | 'myth'
  | (string & {})

export interface CharacterProfile {
  catalogRevision?: string
  introducedInBookId?: string
  id: string
  name: string
  /** Sub-type for modular Fiction/Non-Fiction support */
  entityKind?: EntityKind
  aliases: string[]
  excludeContexts?: string[]
  caseSensitive?: boolean
  role: string
  color: string
  summary: string
  // Non-fiction-oriented fields (Concept, Practice, Case Study)
  definition?: string
  applicationSteps?: string
  commonPitfalls?: string
  introducedInChapterId?: string
  backstory?: string
  motivations?: string
  arc?: string
  relationships?: string
  voiceNotes?: string
  physicalTraits?: string
  quotes?: string
  traits: string
  notes: string
  visualStyle?: string
  avatarImage?: string
  referenceImages?: string[]
  scope?: 'book' | 'collection'
}

export type KnowledgeSection = 'materials' | 'research' | 'sources'
export type MaterialItem = Pick<KnowledgeFileSummary,'scope'|'path'|'updatedAt'|'access'> & {folderId?:string;label?:string}
export type MaterialFolder = MaterialItem & {folderId:string}
export interface MaterialTree {
  scope: KnowledgeFileSummary['scope']
  children: Record<string,string[]>
  root: MaterialFolder
  folders: MaterialFolder[]
}

export interface KnowledgeFileSummary {
  access?: { active: boolean; enabled: boolean; defaultActive: boolean; revision: string; blockedBy?:string; researchPaused?:boolean }
  path: string
  name: string
  ext: string
  scope: 'book' | 'collection'
  sizeBytes: number
  updatedAt: string
  preview: string
}

export interface IgnoredMention {
  id: string
  chapterId: string
  characterId: string
  snippet: string
}

export interface TagCategory {
  id: string
  name: string
  color: string
  description: string
}

export interface PassageMark {
  id: string
  chapterId: string
  categoryId: string
  quote: string
  note: string
  prefix?: string
  suffix?: string
  paragraphIndex?: number
  createdAt: string
}

export interface BookTagsData {
  categories: TagCategory[]
  marks: PassageMark[]
  ignoredMentions?: IgnoredMention[]
}

export interface BookAsset {
  scope?: 'book' | 'collection'
  name: string
  url: string
  size?: number
  category?: string
}

export type IllustrationStatus = 'planejada' | 'em_revisao' | 'gerada' | 'aprovada'
export type IllustrationAspect = '3:4' | '1:1' | '16:9' | '4:3'

export interface BookIllustration {
  id: string
  title: string
  chapterId?: string
  placement?: string
  status: IllustrationStatus
  aspectRatio: IllustrationAspect
  description: string
  characterIds: string[]
  referenceFiles: string[]
  assetName?: string
  promptNotes?: string
  updatedAt: string
}

export interface BookBundle {
  collection?: { id: string; agentContext: BookAgentContext }
  meta: BookMeta
  characters: CharacterProfile[]
  tags: BookTagsData
  illustrations: BookIllustration[]
  chaptersContent: Record<string, string>
}

export interface CharacterMentionMatch {
  characterId: string
  matchedText: string
  start: number
  end: number
}

export interface CharacterOccurrenceDetail {
  id: string
  chapterId: string
  chapterTitle: string
  paragraphIndex: number
  matchedText: string
  before: string
  after: string
  snippet: string
}

export interface CharacterChapterPresence {
  chapterId: string
  chapterTitle: string
  count: number
  occurrences: CharacterOccurrenceDetail[]
}

export interface CharacterMapEntry {
  character: CharacterProfile
  totalMentions: number
  chapters: CharacterChapterPresence[]
}

export type NarrativeThreadKind = 'plot' | 'character_arc' | 'mystery' | 'theme' | 'object'
export type NarrativeThreadStatus = 'open' | 'developing' | 'ongoing' | 'resolved' | 'abandoned'
export type ThreadBeatKind = 'planted' | 'developed' | 'twist' | 'resolved'

export interface ThreadBeat {
  causeId?: string
  id: string
  bookId?: string
  chapterId: string
  kind: ThreadBeatKind
  summary: string
  quote?: string
}

export interface AuditRef {
  engineVersion?: number
  passId: string
  ranAt: string
}

export interface NarrativeThread {
  id: string
  title: string
  kind: NarrativeThreadKind
  status: NarrativeThreadStatus
  description?: string
  auditPassId?: string
  auditRunAt?: string
  auditRefs?: AuditRef[]
  scope?: 'book' | 'collection'
  beats: ThreadBeat[]
  updatedAt: string
}

export type CanonFactStatus = 'established' | 'draft' | 'superseded'

export interface CanonFact {
  id: string
  statement: string
  category?: string
  status?: CanonFactStatus
  notes?: string
  sourceBookId?: string
  sourceChapterId?: string
  sourceRef?: string
  relatedCharacterIds?: string[]
  relatedThreadIds?: string[]
  tags?: string[]
  auditPassId?: string
  auditRunAt?: string
  auditRefs?: AuditRef[]
  scope?: 'book' | 'collection'
  updatedAt: string
}

export interface AuditRunRecord {
  id: string
  engineVersion?: number
  passId: string
  ranAt: string
  summary?: string
  issuesReported?: number
  scope?: 'book' | 'collection'
}

export type CoherenceSeverity = 'inconsistency' | 'warning' | 'suggestion'
export type CoherenceCategory = typeof import('../lib/evaluation/index.ts').categories[number]
export type CoherenceIssueStatus = 'open' | 'resolved' | 'intentional'

export interface CoherenceIssueLocation {
  bookId?: string
  chapterId: string
  quote?: string
}

export interface CoherenceIssue {
  id: string
  title: string
  description: string
  /** Concrete fix/recommendation suggested by the AI auditor */
  suggestion?: string
  severity: CoherenceSeverity
  category: CoherenceCategory
  status: CoherenceIssueStatus
  locations: CoherenceIssueLocation[]
  auditPassId?: string
  auditRunAt?: string
  auditRefs?: AuditRef[]
  scope?: 'book' | 'collection'
  createdAt: string
  updatedAt: string
}

export interface BookThreadsData {
  scenes?: {id:string;title:string}[]
  revision?: string
  threads: NarrativeThread[]
  canon: CanonFact[]
  issues: CoherenceIssue[]
  audits?: AuditRunRecord[]
  hasCollection?: boolean
  collectionId?: string
}
