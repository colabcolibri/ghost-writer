export type ChapterKind = 'cover' | 'toc' | 'catalog' | 'frontmatter' | 'chapter' | 'backmatter' | 'promo'
export type SectionGroup = 'pre' | 'text' | 'post' | 'promo'

export type SectionPresetId =
  | 'capa'
  | 'folha-rosto'
  | 'ficha-catalografica'
  | 'dedicatoria'
  | 'epigrafe'
  | 'agradecimentos'
  | 'prefacio'
  | 'sumario'
  | 'capitulo'
  | 'posfacio'
  | 'notas'
  | 'glossario'
  | 'bibliografia'
  | 'sobre-autor'
  | 'colofao'
  | 'convite'

export interface SectionPreset {
  id: SectionPresetId
  group: SectionGroup
  kind: ChapterKind
  label: string
  defaultTitle: string
  hideChrome: boolean
  defaultVerticalAlign?: 'top' | 'center' | 'bottom'
  defaultTextAlign?: 'default' | 'left' | 'center' | 'right'
  template: (title: string) => string
}

export const CHAPTER_KIND_LABELS: Record<ChapterKind, string> = {
  cover: 'Capa',
  toc: 'Sumário',
  catalog: 'Ficha Catalográfica',
  frontmatter: 'Pré-textual',
  chapter: 'Textual (Capítulo)',
  backmatter: 'Pós-textual',
  promo: 'Convite / Divulgação',
}

export const SECTION_GROUP_LABELS: Record<SectionGroup, string> = {
  pre: 'Pré-textual',
  text: 'Textual',
  post: 'Pós-textual',
  promo: 'Convite / Divulgação',
}

export const SECTION_PRESETS: SectionPreset[] = [
  {
    id: 'capitulo',
    group: 'text',
    kind: 'chapter',
    label: 'Capítulo',
    defaultTitle: 'Novo Capítulo',
    hideChrome: false,
    template: (title) => `# ${title}\n\n`,
  },
  {
    id: 'capa',
    group: 'pre',
    kind: 'cover',
    label: 'Capa',
    defaultTitle: 'Capa',
    hideChrome: true,
    template: (title) => `# ${title}\n\n`,
  },
  {
    id: 'folha-rosto',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Folha de Rosto',
    defaultTitle: 'Folha de Rosto',
    hideChrome: true,
    defaultVerticalAlign: 'center',
    defaultTextAlign: 'center',
    template: (title) => `# ${title}\n\nEdição do Autor\n`,
  },
  {
    id: 'ficha-catalografica',
    group: 'pre',
    kind: 'catalog',
    label: 'Ficha Catalográfica (CIP)',
    defaultTitle: 'Ficha Catalográfica',
    hideChrome: true,
    template: () => `<!-- Ficha catalográfica editada pelo formulário padrão CIP -->\n`,
  },
  {
    id: 'dedicatoria',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Dedicatória',
    defaultTitle: 'Dedicatória',
    hideChrome: true,
    defaultVerticalAlign: 'bottom',
    defaultTextAlign: 'right',
    template: () => `*Para...*\n`,
  },
  {
    id: 'epigrafe',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Epígrafe',
    defaultTitle: 'Epígrafe',
    hideChrome: true,
    defaultVerticalAlign: 'center',
    defaultTextAlign: 'right',
    template: () => `> "Escreva aqui a citação de abertura."\n\n— Autor\n`,
  },
  {
    id: 'agradecimentos',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Agradecimentos',
    defaultTitle: 'Agradecimentos',
    hideChrome: true,
    template: (title) => `# ${title}\n\n`,
  },
  {
    id: 'prefacio',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Prefácio / Apresentação',
    defaultTitle: 'Prefácio',
    hideChrome: false,
    template: (title) => `# ${title}\n\n`,
  },
  {
    id: 'sumario',
    group: 'pre',
    kind: 'toc',
    label: 'Sumário',
    defaultTitle: 'Sumário',
    hideChrome: true,
    template: () => `# Sumário\n`,
  },
  {
    id: 'posfacio',
    group: 'post',
    kind: 'backmatter',
    label: 'Posfácio',
    defaultTitle: 'Posfácio',
    hideChrome: false,
    template: (title) => `# ${title}\n\n`,
  },
  {
    id: 'notas',
    group: 'post',
    kind: 'backmatter',
    label: 'Notas',
    defaultTitle: 'Notas',
    hideChrome: false,
    template: (title) => `# ${title}\n\n- Nota 1\n`,
  },
  {
    id: 'glossario',
    group: 'post',
    kind: 'backmatter',
    label: 'Glossário',
    defaultTitle: 'Glossário',
    hideChrome: false,
    template: (title) => `# ${title}\n\n- **Termo:** Definição.\n`,
  },
  {
    id: 'bibliografia',
    group: 'post',
    kind: 'backmatter',
    label: 'Bibliografia / Referências',
    defaultTitle: 'Referências',
    hideChrome: false,
    template: (title) => `# ${title}\n\n- Autor. *Obra*. Ano.\n`,
  },
  {
    id: 'sobre-autor',
    group: 'post',
    kind: 'backmatter',
    label: 'Sobre o Autor',
    defaultTitle: 'Sobre o Autor',
    hideChrome: true,
    template: (title) => `# ${title}\n\n`,
  },
  {
    id: 'colofao',
    group: 'post',
    kind: 'backmatter',
    label: 'Ficha Técnica / Expediente',
    defaultTitle: 'Ficha Técnica / Expediente',
    hideChrome: true,
    template: () => `[center] *Composto em formato A5 no Ghost Writer.*\n`,
  },
  {
    id: 'convite',
    group: 'promo',
    kind: 'promo',
    label: 'Página de Convite / Amostra',
    defaultTitle: 'Continue a leitura',
    hideChrome: true,
    template: (title) =>
      `[center] # ${title}\n\n[center] Esta edição é uma amostra para leitura. Para acessar a obra completa, visite o link abaixo.\n\n[center] **Acesse o livro completo:** https://...\n`,
  },
]

export function getSectionPreset(id?: string): SectionPreset | undefined {
  if (!id) return undefined
  return SECTION_PRESETS.find((preset) => preset.id === id)
}

export function getPresetsByGroup(group: SectionGroup): SectionPreset[] {
  return SECTION_PRESETS.filter((preset) => preset.group === group)
}

export function inferChapterPresetId(chapter: {
  kind?: ChapterKind
  presetId?: SectionPresetId
  preset?: string
  title?: string
}): SectionPresetId {
  const preset = getSectionPreset(chapter.presetId ?? chapter.preset)
  if (preset) return preset.id
  if (chapter.kind === 'cover') return 'capa'
  if (chapter.kind === 'toc') return 'sumario'
  if (chapter.kind === 'catalog') return 'ficha-catalografica'
  if (chapter.kind === 'promo') return 'convite'

  const norm = (chapter.title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

  if (chapter.kind === 'frontmatter') {
    if (norm.includes('folha') || norm.includes('rosto') || norm.includes('title')) return 'folha-rosto'
    if (norm.includes('dedicat')) return 'dedicatoria'
    if (norm.includes('epigraf') || norm.includes('epigraph')) return 'epigrafe'
    if (norm.includes('agradec') || norm.includes('acknowledg')) return 'agradecimentos'
    if (norm.includes('prefac') || norm.includes('apresenta') || norm.includes('foreword')) return 'prefacio'
    if (norm.includes('ficha') || norm.includes('catalog') || norm.includes('cip')) return 'ficha-catalografica'
    return 'folha-rosto'
  }

  if (chapter.kind === 'backmatter') {
    if (norm.includes('posfac') || norm.includes('afterword')) return 'posfacio'
    if (norm.includes('nota') || norm.includes('note')) return 'notas'
    if (norm.includes('glossar')) return 'glossario'
    if (norm.includes('bibliog') || norm.includes('referenc')) return 'bibliografia'
    if (norm.includes('autor') || norm.includes('author')) return 'sobre-autor'
    if (norm.includes('colof') || norm.includes('expedient') || norm.includes('tecnic')) return 'colofao'
    return 'posfacio'
  }

  return 'capitulo'
}

export function getChapterSectionGroup(kind?: ChapterKind): SectionGroup {
  if (kind === 'cover' || kind === 'toc' || kind === 'catalog' || kind === 'frontmatter') return 'pre'
  if (kind === 'backmatter') return 'post'
  if (kind === 'promo') return 'promo'
  return 'text'
}

export function supportsDropCap(kind: ChapterKind = 'chapter') {
  return kind !== 'cover' && kind !== 'toc' && kind !== 'catalog'
}

export function resolveDropCap(
  section: { kind?: ChapterKind; presetId?: SectionPresetId; preset?: string; dropCap?: boolean },
  bookEnabled: boolean,
) {
  const kind = section.kind ?? getSectionPreset(section.presetId ?? section.preset)?.kind ?? 'chapter'
  if (!supportsDropCap(kind)) return false
  return section.dropCap ?? (kind === 'chapter' && bookEnabled)
}

export function resolveChapterPageAlignment(chapter: {
  kind?: ChapterKind
  pageVerticalAlign?: 'top' | 'center' | 'bottom'
  pageTextAlign?: 'default' | 'left' | 'center' | 'right'
}): {
  verticalClass: string
  textAlign?: 'left' | 'center' | 'right'
} {
  const isMatter = chapter.kind === 'frontmatter' || chapter.kind === 'backmatter'
  if (!isMatter) {
    return { verticalClass: 'justify-start', textAlign: undefined }
  }
  const verticalClass =
    chapter.pageVerticalAlign === 'center'
      ? 'justify-center'
      : chapter.pageVerticalAlign === 'bottom'
        ? 'justify-end'
        : 'justify-start'
  const textAlign =
    chapter.pageTextAlign && chapter.pageTextAlign !== 'default'
      ? chapter.pageTextAlign
      : undefined
  return { verticalClass, textAlign }
}

export interface EditorialTocGroup<TChapter extends { id: string; kind?: ChapterKind; partId: string; order: number }> {
  id: string
  /** Null for frontmatter/backmatter so technical labels like "Pré-textuais" never appear as book headers. */
  label: string | null
  section: SectionGroup
  chapters: TChapter[]
}

/**
 * Detects title-page / half-title frontmatter sections ("Folha de Rosto", "Title Page", etc.),
 * which by editorial convention should never be listed in the Table of Contents.
 */
export function isTitlePageChapter(chapter: {
  id: string
  kind?: ChapterKind
  title?: string
  file?: string
}): boolean {
  if (chapter.kind && chapter.kind !== 'frontmatter') return false
  const normalize = (raw?: string) =>
    (raw || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  const id = normalize(chapter.id)
  const title = normalize(chapter.title)
  const fileBase = normalize(chapter.file)
    .replace(/^.*\//, '')
    .replace(/\.md$/, '')
  const patterns = [
    /^folha[-_\s]?(de[-_\s]?)?rosto$/,
    /^falsa[-_\s]?folha[-_\s]?(de[-_\s]?)?rosto$/,
    /^title[-_\s]?page$/,
    /^half[-_\s]?title$/,
    /^portada$/,
    /^page[-_\s]?de[-_\s]?titre$/,
  ]
  return patterns.some((re) => re.test(id) || re.test(title) || re.test(fileBase))
}

/**
 * Single source of truth for building a classic literary Table of Contents
 * (used by both the A5/PDF Sumário page and the Digital Book Reader sidebar):
 * - Excludes Cover, Title Page (Folha de Rosto), and TOC itself.
 * - Frontmatter appears cleanly at the top without a technical "Pré-textuais" header.
 * - Textual chapters are grouped by their literary Parts (e.g. "Parte I — ...").
 * - Backmatter (Posfácio, Notas, Glossário, etc.) ALWAYS appears cleanly at the end,
 *   regardless of its stored partId.
 */
export function buildEditorialTocGroups<
  TPart extends { id: string; title: string; order: number },
  TChapter extends {
    id: string
    kind?: ChapterKind
    partId: string
    order: number
    title?: string
    file?: string
  },
>(parts: TPart[], chapters: TChapter[]): EditorialTocGroup<TChapter>[] {
  const tocChapter = chapters.find((c) => c.kind === 'toc')
  const tocOrder = tocChapter ? tocChapter.order : -Infinity

  const ordered = [...chapters]
    .filter(
      (c) =>
        c.kind !== 'cover' &&
        c.kind !== 'toc' &&
        !isTitlePageChapter(c) &&
        c.order > tocOrder,
    )
    .sort((a, b) => a.order - b.order)

  const groups: EditorialTocGroup<TChapter>[] = []

  const pre = ordered.filter((c) => c.kind === 'frontmatter')
  if (pre.length > 0) {
    groups.push({ id: '__pre', label: null, section: 'pre', chapters: pre })
  }

  const bodyChapters = ordered.filter((c) => !c.kind || c.kind === 'chapter')
  const assignedIds = new Set<string>()
  const sortedParts = [...parts].sort((a, b) => a.order - b.order)
  const populatedParts = sortedParts
    .map((part) => ({
      part,
      chapters: bodyChapters.filter((c) => c.partId === part.id),
    }))
    .filter((entry) => entry.chapters.length > 0)

  const showPartLabels = populatedParts.length > 1

  for (const { part, chapters: partChs } of populatedParts) {
    partChs.forEach((c) => assignedIds.add(c.id))
    groups.push({
      id: part.id,
      label: showPartLabels ? part.title : null,
      section: 'text',
      chapters: partChs,
    })
  }

  const unassignedBody = bodyChapters.filter((c) => !assignedIds.has(c.id))
  if (unassignedBody.length > 0) {
    groups.push({
      id: '__body_rest',
      label: null,
      section: 'text',
      chapters: unassignedBody,
    })
  }

  const post = ordered.filter((c) => c.kind === 'backmatter')
  if (post.length > 0) {
    groups.push({ id: '__post', label: null, section: 'post', chapters: post })
  }

  return groups
}

export type FlatTocEntry<
  TChapter extends { id: string; title: string; kind?: ChapterKind; partId: string; order: number },
> =
  | { type: 'group-header'; id: string; label: string }
  | { type: 'divider'; id: string }
  | { type: 'chapter'; id: string; chapter: TChapter }

export function flattenEditorialTocEntries<
  TPart extends { id: string; title: string; order: number },
  TChapter extends { id: string; title: string; kind?: ChapterKind; partId: string; order: number },
>(parts: TPart[], chapters: TChapter[]): FlatTocEntry<TChapter>[] {
  const groups = buildEditorialTocGroups(parts, chapters)
  const entries: FlatTocEntry<TChapter>[] = []

  groups.forEach((group, groupIdx) => {
    if (group.label) {
      entries.push({ type: 'group-header', id: `hdr-${group.id}`, label: group.label })
    } else if (groupIdx > 0) {
      entries.push({ type: 'divider', id: `div-${group.id}` })
    }
    for (const ch of group.chapters) {
      entries.push({ type: 'chapter', id: `ch-${ch.id}`, chapter: ch })
    }
  })

  return entries
}

/**
 * Exact DOM-height paginator for flattened TOC entries: fills each A5 page all the way
 * to the bottom and only breaks to the next page when the next entry truly doesn't fit.
 */
export function paginateMeasuredTocEntries<
  TChapter extends { id: string; title: string; kind?: ChapterKind; partId: string; order: number },
>(params: {
  entries: FlatTocEntry<TChapter>[]
  heights: number[]
  firstPageAvailableHeight: number
  nextPageAvailableHeight: number
}): FlatTocEntry<TChapter>[][] {
  const { entries, heights, firstPageAvailableHeight, nextPageAvailableHeight } = params
  if (entries.length === 0) return [[]]

  const pages: FlatTocEntry<TChapter>[][] = []
  let current: FlatTocEntry<TChapter>[] = []
  let used = 0

  const capacity = () => (pages.length === 0 ? firstPageAvailableHeight : nextPageAvailableHeight)
  const flush = () => {
    if (current.length > 0) {
      pages.push(current)
      current = []
      used = 0
    }
  }

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i]
    const h = heights[i] ?? 24

    // Avoid starting a page with a loose divider
    if (entry.type === 'divider' && current.length === 0) {
      continue
    }

    // Never leave an orphan Part header at the bottom without at least its first chapter
    const requiredHeight =
      entry.type === 'group-header' && i + 1 < entries.length
        ? h + (heights[i + 1] ?? 24)
        : h

    if (current.length > 0 && used + requiredHeight > capacity()) {
      flush()
      if (entry.type === 'divider') continue
    }

    current.push(entry)
    used += h
  }

  flush()
  return pages.length > 0 ? pages : [entries]
}

const SECTION_GROUP_RANK: Record<SectionGroup, number> = {
  pre: 0,
  text: 1,
  post: 2,
  promo: 3,
}

/**
 * Single source of truth for global chapter `order` (1..N):
 * - Ensures Cover is always first within `pre`, followed by other frontmatter & TOC
 *   in their relative order.
 * - Ensures textual chapters follow their Part order and relative order within each Part.
 * - Ensures backmatter always follows at the end.
 * Newly added items (or items moved across sections) with a high `order` naturally land
 * at the end of their target section instead of at the end of the entire book.
 */
export function normalizeBookChapterOrders<
  TPart extends { id: string; order: number },
  TChapter extends { id: string; partId: string; kind?: ChapterKind; order: number },
>(parts: TPart[], chapters: TChapter[]): TChapter[] {
  const partRank = new Map<string, number>()
  ;[...parts]
    .sort((a, b) => a.order - b.order)
    .forEach((part, idx) => partRank.set(part.id, idx))

  const sorted = [...chapters].sort((a, b) => {
    const groupA = SECTION_GROUP_RANK[getChapterSectionGroup(a.kind)]
    const groupB = SECTION_GROUP_RANK[getChapterSectionGroup(b.kind)]
    if (groupA !== groupB) return groupA - groupB

    if (groupA === SECTION_GROUP_RANK.pre) {
      const coverA = a.kind === 'cover' ? 0 : 1
      const coverB = b.kind === 'cover' ? 0 : 1
      if (coverA !== coverB) return coverA - coverB
    }

    if (groupA === SECTION_GROUP_RANK.text) {
      const pA = partRank.get(a.partId) ?? Number.MAX_SAFE_INTEGER
      const pB = partRank.get(b.partId) ?? Number.MAX_SAFE_INTEGER
      if (pA !== pB) return pA - pB
    }

    return a.order - b.order
  })

  return sorted.map((ch, idx) => ({ ...ch, order: idx + 1 }))
}
