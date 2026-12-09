export type ChapterKind = 'cover' | 'toc' | 'frontmatter' | 'chapter' | 'backmatter'
export type SectionGroup = 'pre' | 'text' | 'post'

export type SectionPresetId =
  | 'capa'
  | 'folha-rosto'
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

export interface SectionPreset {
  id: SectionPresetId
  group: SectionGroup
  kind: ChapterKind
  label: string
  defaultTitle: string
  hideChrome: boolean
  template: (title: string) => string
}

export const CHAPTER_KIND_LABELS: Record<ChapterKind, string> = {
  cover: 'Capa',
  toc: 'Sumário',
  frontmatter: 'Pré-textual',
  chapter: 'Textual (Capítulo)',
  backmatter: 'Pós-textual',
}

export const SECTION_GROUP_LABELS: Record<SectionGroup, string> = {
  pre: 'Pré-textual',
  text: 'Textual',
  post: 'Pós-textual',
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
    template: (title) => `[center] # ${title}\n\n[center] Edição do Autor\n`,
  },
  {
    id: 'dedicatoria',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Dedicatória',
    defaultTitle: 'Dedicatória',
    hideChrome: true,
    template: () => `[right] *Para...*\n`,
  },
  {
    id: 'epigrafe',
    group: 'pre',
    kind: 'frontmatter',
    label: 'Epígrafe',
    defaultTitle: 'Epígrafe',
    hideChrome: true,
    template: () => `[right] > "Escreva aqui a citação de abertura."\n\n[right] — Autor\n`,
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
    label: 'Colofão',
    defaultTitle: 'Colofão',
    hideChrome: true,
    template: () => `[center] *Composto em formato A5 no Ghost Writer.*\n`,
  },
]

export function getSectionPreset(id?: string): SectionPreset | undefined {
  if (!id) return undefined
  return SECTION_PRESETS.find((preset) => preset.id === id)
}

export function getPresetsByGroup(group: SectionGroup): SectionPreset[] {
  return SECTION_PRESETS.filter((preset) => preset.group === group)
}

export function getChapterSectionGroup(kind?: ChapterKind): SectionGroup {
  if (kind === 'cover' || kind === 'toc' || kind === 'frontmatter') return 'pre'
  if (kind === 'backmatter') return 'post'
  return 'text'
}

export interface EditorialTocGroup<TChapter extends { id: string; kind?: ChapterKind; partId: string; order: number }> {
  id: string
  /** Null for frontmatter/backmatter so technical labels like "Pré-textuais" never appear as book headers. */
  label: string | null
  section: SectionGroup
  chapters: TChapter[]
}

/**
 * Single source of truth for building a classic literary Table of Contents
 * (used by both the A5/PDF Sumário page and the Digital Book Reader sidebar):
 * - Excludes Cover and TOC itself.
 * - Frontmatter appears cleanly at the top without a technical "Pré-textuais" header.
 * - Textual chapters are grouped by their literary Parts (e.g. "Parte I — ...").
 * - Backmatter (Posfácio, Notas, Glossário, etc.) ALWAYS appears cleanly at the end,
 *   regardless of its stored partId.
 */
export function buildEditorialTocGroups<
  TPart extends { id: string; title: string; order: number },
  TChapter extends { id: string; kind?: ChapterKind; partId: string; order: number },
>(parts: TPart[], chapters: TChapter[]): EditorialTocGroup<TChapter>[] {
  const ordered = [...chapters]
    .filter((c) => c.kind !== 'cover' && c.kind !== 'toc')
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

export interface EditorialTocPageGroup<
  TChapter extends { id: string; title: string; kind?: ChapterKind; partId: string; order: number },
> extends EditorialTocGroup<TChapter> {
  continued?: boolean
}

const TOC_FIRST_PAGE_UNITS = 15.5
const TOC_NEXT_PAGE_UNITS = 19.5
const TOC_GROUP_HEADER_UNITS = 1.9
const TOC_GROUP_GAP_UNITS = 0.85

function estimateTocItemUnits(title: string): number {
  const len = (title || '').trim().length
  const wrappedLines = Math.max(1, Math.ceil(len / 34))
  return wrappedLines + 0.25
}

/**
 * Splits TOC groups cleanly across multiple A5 pages so long books never clip entries.
 * Shared by both EditorialClassicTemplate (rendering) and useBookPagination (page counts).
 */
export function paginateEditorialTocGroups<
  TPart extends { id: string; title: string; order: number },
  TChapter extends { id: string; title: string; kind?: ChapterKind; partId: string; order: number },
>(parts: TPart[], chapters: TChapter[]): EditorialTocPageGroup<TChapter>[][] {
  const groups = buildEditorialTocGroups(parts, chapters)
  if (groups.length === 0) return [[]]

  const pages: EditorialTocPageGroup<TChapter>[][] = []
  let currentPage: EditorialTocPageGroup<TChapter>[] = []
  let usedUnits = 0

  const pageCapacity = () => (pages.length === 0 ? TOC_FIRST_PAGE_UNITS : TOC_NEXT_PAGE_UNITS)
  const flushPage = () => {
    if (currentPage.length > 0) {
      pages.push(currentPage)
      currentPage = []
      usedUnits = 0
    }
  }

  for (const group of groups) {
    if (group.chapters.length === 0) continue

    const firstItemUnits = estimateTocItemUnits(group.chapters[0].title)
    const headerUnits = group.label ? TOC_GROUP_HEADER_UNITS : 0
    const gapUnits = currentPage.length > 0 ? TOC_GROUP_GAP_UNITS : 0

    // Never leave an orphan Part header at the bottom of a page
    if (currentPage.length > 0 && usedUnits + gapUnits + headerUnits + firstItemUnits > pageCapacity()) {
      flushPage()
    }

    let cursor = 0
    let chunkIndex = 0

    while (cursor < group.chapters.length) {
      const isContinued = chunkIndex > 0
      const chunkGap = currentPage.length > 0 ? TOC_GROUP_GAP_UNITS : 0
      const chunkHeader = group.label ? TOC_GROUP_HEADER_UNITS : 0
      const cap = pageCapacity()

      let chunkUnits = chunkGap + chunkHeader
      let end = cursor

      while (end < group.chapters.length) {
        const itemUnits = estimateTocItemUnits(group.chapters[end].title)
        if (end > cursor && usedUnits + chunkUnits + itemUnits > cap) {
          break
        }
        chunkUnits += itemUnits
        end += 1
      }

      if (end === cursor) {
        end = cursor + 1
        chunkUnits += estimateTocItemUnits(group.chapters[cursor].title)
      }

      currentPage.push({
        ...group,
        id: isContinued ? `${group.id}__cont_${chunkIndex}` : group.id,
        chapters: group.chapters.slice(cursor, end),
        continued: isContinued,
      })
      usedUnits += chunkUnits
      cursor = end
      chunkIndex += 1

      if (cursor < group.chapters.length) {
        flushPage()
      }
    }
  }

  flushPage()
  return pages.length > 0 ? pages : [[]]
}
