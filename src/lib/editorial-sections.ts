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
