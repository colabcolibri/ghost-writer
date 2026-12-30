import { editorialContext } from '../../lib/editorial-context'
import type { TranslationKey } from '@/i18n'
import type {
  BookBundle,
  BookIllustration,
  CharacterProfile,
  IllustrationAspect,
  IllustrationStatus,
} from '@/types/book'

export const ILLUSTRATION_STATUS_META: Record<
  IllustrationStatus,
  { labelKey: TranslationKey; dotClass: string; badgeClass: string }
> = {
  planejada: {
    labelKey: 'illustrations.statusPlanned',
    dotClass: 'bg-zinc-400',
    badgeClass: 'border-zinc-400/35 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
  },
  em_revisao: {
    labelKey: 'illustrations.statusReview',
    dotClass: 'bg-amber-500',
    badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  },
  gerada: {
    labelKey: 'illustrations.statusGenerated',
    dotClass: 'bg-sky-500',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  },
  aprovada: {
    labelKey: 'illustrations.statusApproved',
    dotClass: 'bg-emerald-500',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  },
}

export const ILLUSTRATION_ASPECT_OPTIONS: Array<{
  value: IllustrationAspect
  labelKey: TranslationKey
}> = [
  { value: '3:4', labelKey: 'illustrations.aspect34' },
  { value: '1:1', labelKey: 'illustrations.aspect11' },
  { value: '4:3', labelKey: 'illustrations.aspect43' },
  { value: '16:9', labelKey: 'illustrations.aspect169' },
]

export const ILLUSTRATION_PLACEMENT_OPTIONS = [
  { value: 'center', labelPt: 'Centralizada no texto', labelEn: 'Centered in text' },
  { value: 'left', labelPt: 'Lateral esquerda (texto ao lado)', labelEn: 'Float left (text wrap)' },
  { value: 'right', labelPt: 'Lateral direita (texto ao lado)', labelEn: 'Float right (text wrap)' },
  { value: 'opening', labelPt: 'Abertura de capítulo', labelEn: 'Chapter opening' },
  { value: 'full-page', labelPt: 'Página inteira', labelEn: 'Full page' },
] as const

const PLACEMENT_NORMALIZE_MAP: Record<string, string> = {
  center: 'center',
  centro: 'center',
  centralizada: 'center',
  left: 'left',
  esquerda: 'left',
  right: 'right',
  direita: 'right',
  opening: 'opening',
  abertura: 'opening',
  'full-page': 'full-page',
  'pagina-inteira': 'full-page',
}

export function normalizePlacementValue(raw?: string): string {
  if (!raw) return 'center'
  const key = raw.trim().toLowerCase()
  return PLACEMENT_NORMALIZE_MAP[key] || raw.trim()
}

export function formatPlacementLabel(raw: string | undefined, isEn: boolean): string {
  if (!raw?.trim()) return ''
  const normalized = normalizePlacementValue(raw)
  const found = ILLUSTRATION_PLACEMENT_OPTIONS.find((opt) => opt.value === normalized)
  if (found) return isEn ? found.labelEn : found.labelPt
  return raw.trim()
}

export function buildIllustrationBriefing(item: BookIllustration, bundle: BookBundle): string {
  const chapter = bundle.meta.chapters.find((c) => c.id === item.chapterId)
  const chars = (item.characterIds ?? [])
    .map((id) => bundle.characters.find((c) => c.id === id))
    .filter((c): c is CharacterProfile => Boolean(c))

  const lines: string[] = [
    `# Briefing de Ilustração — ${item.title || item.id}`,
    `- Livro: ${bundle.meta.title}`,
    `- Capítulo: ${chapter ? chapter.title : 'Geral / Sem capítulo'}`,
    `- Posicionamento: ${formatPlacementLabel(item.placement, false) || 'Não especificado'}`,
    `- Formato / Proporção: ${item.aspectRatio || '3:4'}`,
    `- Status atual: ${item.status || 'planejada'}`,
  ]

  const context = editorialContext(bundle.meta.agentContext, bundle.collection?.agentContext)
  if (context.imageStyleGuide) {
    lines.push('', '## Estilo Visual do Livro', context.imageStyleGuide)
  }
  if (context.worldRules) {
    lines.push('', '## Regras do Mundo', context.worldRules)
  }

  lines.push('', '## Descrição da Cena', item.description || '(Sem descrição)')

  if (chars.length > 0) {
    lines.push('', '## Personagens na Cena')
    for (const ch of chars) {
      const refs = ch.referenceImages?.length
        ? ` | Referências: ${ch.referenceImages.join(', ')}`
        : ''
      lines.push(
        `- **${ch.name}** (${ch.role}): ${ch.visualStyle || ch.traits || ch.summary}${refs}`,
      )
    }
  }

  const refFiles = item.referenceFiles ?? []
  if (refFiles.length > 0) {
    lines.push('', '## Imagens de Referência (referencias/imagens/)')
    for (const ref of refFiles) {
      lines.push(`- referencias/imagens/${ref}`)
    }
  }

  if (item.promptNotes?.trim()) {
    lines.push('', '## Notas de Direção / Prompt', item.promptNotes.trim())
  }

  if (item.assetName) {
    lines.push('', `## Arquivo vinculado: assets/${item.assetName}`)
  }

  return lines.join('\n')
}
