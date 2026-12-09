import type {
  BookCoverConfig,
  CoverFrameStyle,
  CoverLayoutId,
  CoverLogoSize,
  CoverOverlayStrength,
} from '@/types/book'

export interface CoverLayoutOption {
  id: CoverLayoutId
  label: string
  hint: string
}

export const COVER_LAYOUT_OPTIONS: CoverLayoutOption[] = [
  {
    id: 'imagem-central',
    label: 'Clássico Emoldurado',
    hint: 'Título acima, ilustração centralizada em destaque e rodapé limpo.',
  },
  {
    id: 'imagem-cheia',
    label: 'Imagem Cheia (texto sobreposto)',
    hint: 'Arte ocupando a capa inteira com véu de contraste para o texto.',
  },
  {
    id: 'imagem-topo',
    label: 'Imagem no Topo + Texto abaixo',
    hint: 'Faixa ilustrada superior com bloco editorial limpo na metade inferior.',
  },
  {
    id: 'tipografico',
    label: 'Tipográfico (sem imagem)',
    hint: 'Composição puramente tipográfica — combina com paletas escuras e moldura.',
  },
  {
    id: 'arte-pronta',
    label: 'Arte Pronta (100% imagem)',
    hint: 'Exibe sua capa pronta (Canva/Figma/IA) ocupando 100% do A5 sem texto sobreposto.',
  },
]

export interface CoverPalettePreset {
  id: string
  label: string
  backgroundColor: string
  textColor: string
}

export const COVER_PALETTE_PRESETS: CoverPalettePreset[] = [
  { id: 'paper', label: 'Papel do miolo', backgroundColor: '', textColor: '' },
  { id: 'ivory', label: 'Marfim', backgroundColor: '#faf7f0', textColor: '#1f1b16' },
  { id: 'sand', label: 'Areia Quente', backgroundColor: '#ebe1cf', textColor: '#261e18' },
  { id: 'navy', label: 'Azul Noite', backgroundColor: '#14213d', textColor: '#f8f5ef' },
  { id: 'moss', label: 'Verde Musgo', backgroundColor: '#1b3022', textColor: '#f5f2ea' },
  { id: 'burgundy', label: 'Vinho Clássico', backgroundColor: '#4a1525', textColor: '#faf4ee' },
  { id: 'charcoal', label: 'Grafite Fosco', backgroundColor: '#1c1917', textColor: '#f5f3ef' },
]

export const COVER_LOGO_HEIGHT_CLASS: Record<CoverLogoSize, string> = {
  sm: 'max-h-7',
  md: 'max-h-10',
  lg: 'max-h-14',
}

export const COVER_FRAME_OPTIONS: Array<{ id: CoverFrameStyle; label: string }> = [
  { id: 'none', label: 'Sem moldura' },
  { id: 'thin', label: 'Fio fino' },
  { id: 'double', label: 'Dupla clássica' },
]

export const COVER_OVERLAY_OPTIONS: Array<{ id: CoverOverlayStrength; label: string }> = [
  { id: 'soft', label: 'Suave' },
  { id: 'medium', label: 'Médio' },
  { id: 'strong', label: 'Forte' },
]

export const COVER_OVERLAY_CLASSES: Record<
  'light' | 'dark',
  Record<CoverOverlayStrength, string>
> = {
  light: {
    soft: 'bg-gradient-to-b from-black/45 via-black/10 to-black/55',
    medium: 'bg-gradient-to-b from-black/65 via-black/25 to-black/75',
    strong: 'bg-gradient-to-b from-black/80 via-black/45 to-black/85',
  },
  dark: {
    soft: 'bg-gradient-to-b from-white/55 via-white/15 to-white/60',
    medium: 'bg-gradient-to-b from-white/75 via-white/30 to-white/80',
    strong: 'bg-gradient-to-b from-white/88 via-white/50 to-white/90',
  },
}

function isHexDark(hex: string): boolean {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance < 0.52
}

export interface ResolvedCoverTheme {
  backgroundColor?: string
  textColor?: string
  isDarkBackground: boolean
  logoSize: CoverLogoSize
  logoInvert: boolean
  frameStyle: CoverFrameStyle
  overlayStrength: CoverOverlayStrength
}

export function resolveCoverTheme(
  coverConfig?: BookCoverConfig,
  paperColor?: string,
): ResolvedCoverTheme {
  const customBg = coverConfig?.backgroundColor?.trim() || ''
  const effectiveBg = customBg || paperColor || undefined
  const isDarkBackground = effectiveBg ? isHexDark(effectiveBg) : false
  const customText = coverConfig?.textColor?.trim() || ''
  const effectiveText =
    customText || (customBg ? (isDarkBackground ? '#f8f5ef' : '#1f1b16') : undefined)

  return {
    backgroundColor: effectiveBg,
    textColor: effectiveText,
    isDarkBackground,
    logoSize: coverConfig?.logoSize || 'md',
    logoInvert: Boolean(coverConfig?.logoInvert),
    frameStyle: coverConfig?.frameStyle || 'none',
    overlayStrength: coverConfig?.overlayStrength || 'medium',
  }
}
