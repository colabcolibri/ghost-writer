import { resolveBookPaperColor } from '@/lib/editorial-typography'
import {
  DEFAULT_BOOK_IMAGE_STYLE,
  type BookImageStyleConfig,
  type BookLayoutConfig,
} from '@/types/book'

export const PAPER_HIGHLIGHT_HEX = '#f7f3eb'

export interface DuotonePreset {
  id: string
  labelPt: string
  labelEn: string
  shadowColor: string
  highlightColor: string
  matchPaperHighlight: boolean
  intensity: number
  contrast: number
  blendWithPaper: boolean
}

export const DUOTONE_PRESETS: DuotonePreset[] = [
  {
    id: 'ink-paper',
    labelPt: 'Tinta & Papel',
    labelEn: 'Ink & Paper',
    shadowColor: '#1f1c18',
    highlightColor: PAPER_HIGHLIGHT_HEX,
    matchPaperHighlight: true,
    intensity: 100,
    contrast: 110,
    blendWithPaper: true,
  },
  {
    id: 'classic-sepia',
    labelPt: 'Sépia Clássica',
    labelEn: 'Classic Sepia',
    shadowColor: '#3b2616',
    highlightColor: '#f5ebd8',
    matchPaperHighlight: false,
    intensity: 92,
    contrast: 106,
    blendWithPaper: false,
  },
  {
    id: 'burgundy-ivory',
    labelPt: 'Bordô & Marfim',
    labelEn: 'Burgundy & Ivory',
    shadowColor: '#4c1421',
    highlightColor: '#f7f1e6',
    matchPaperHighlight: false,
    intensity: 90,
    contrast: 108,
    blendWithPaper: false,
  },
  {
    id: 'night-indigo',
    labelPt: 'Índigo Noturno',
    labelEn: 'Night Indigo',
    shadowColor: '#162447',
    highlightColor: '#f2f4f8',
    matchPaperHighlight: false,
    intensity: 92,
    contrast: 110,
    blendWithPaper: false,
  },
  {
    id: 'moss-parchment',
    labelPt: 'Musgo & Pergaminho',
    labelEn: 'Moss & Parchment',
    shadowColor: '#1e3326',
    highlightColor: '#f4f0e4',
    matchPaperHighlight: false,
    intensity: 88,
    contrast: 106,
    blendWithPaper: false,
  },
  {
    id: 'antique-gold',
    labelPt: 'Ouro Velho',
    labelEn: 'Antique Gold',
    shadowColor: '#3d2a10',
    highlightColor: '#f7edd4',
    matchPaperHighlight: false,
    intensity: 85,
    contrast: 108,
    blendWithPaper: false,
  },
]

export function resolveBookImageStyle(
  layoutConfig?: BookLayoutConfig | null,
): BookImageStyleConfig {
  const raw = layoutConfig?.imageStyle
  const paperHex = resolveBookPaperColor(layoutConfig)
  if (!raw) return { ...DEFAULT_BOOK_IMAGE_STYLE, highlightColor: paperHex }
  const matchPaperHighlight = Boolean(raw.matchPaperHighlight)
  return {
    mode: raw.mode === 'duotone' || raw.mode === 'grayscale' ? raw.mode : 'none',
    shadowColor: raw.shadowColor || DEFAULT_BOOK_IMAGE_STYLE.shadowColor,
    highlightColor: matchPaperHighlight
      ? paperHex
      : raw.highlightColor || DEFAULT_BOOK_IMAGE_STYLE.highlightColor,
    matchPaperHighlight,
    intensity: clampNumber(raw.intensity, 0, 100, DEFAULT_BOOK_IMAGE_STYLE.intensity),
    contrast: clampNumber(raw.contrast, 75, 150, DEFAULT_BOOK_IMAGE_STYLE.contrast),
    blendWithPaper: Boolean(raw.blendWithPaper),
    border: raw.border === 'thin' || raw.border === 'double' ? raw.border : 'none',
    corners: raw.corners === 'subtle' ? 'subtle' : 'sharp',
    showCaptions: raw.showCaptions !== false,
    applyToCover: Boolean(raw.applyToCover),
  }
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return Math.min(max, Math.max(min, n))
}

function hexToUnitRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '')
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return fallback
  const r = parseInt(normalized.slice(0, 2), 16) / 255
  const g = parseInt(normalized.slice(2, 4), 16) / 255
  const b = parseInt(normalized.slice(4, 6), 16) / 255
  return [r, g, b]
}

/**
 * Builds a single sRGB 4x5 feColorMatrix that performs perceptual Rec. 709 luminance
 * mapping into [shadowColor, highlightColor], smoothly blended by `intensity` (0..100).
 */
export function buildDuotoneColorMatrix(style: BookImageStyleConfig): string | null {
  if (style.mode === 'none' || style.intensity <= 0) return null

  const t = clampNumber(style.intensity, 0, 100, 100) / 100
  const inv = 1 - t

  const [sr, sg, sb] =
    style.mode === 'grayscale'
      ? ([0.08, 0.08, 0.08] as [number, number, number])
      : hexToUnitRgb(style.shadowColor, [0.15, 0.12, 0.1])

  const effectiveHighlight = style.highlightColor || PAPER_HIGHLIGHT_HEX

  const [hr, hg, hb] =
    style.mode === 'grayscale'
      ? style.matchPaperHighlight
        ? hexToUnitRgb(effectiveHighlight, [0.97, 0.95, 0.92])
        : ([0.99, 0.99, 0.99] as [number, number, number])
      : hexToUnitRgb(effectiveHighlight, [0.97, 0.95, 0.92])

  const dr = hr - sr
  const dg = hg - sg
  const db = hb - sb

  // Rec. 709 perceptual luminance weights
  const lr = 0.2126
  const lg = 0.7152
  const lb = 0.0722

  const r1 = inv + t * dr * lr
  const r2 = t * dr * lg
  const r3 = t * dr * lb
  const r5 = t * sr

  const g1 = t * dg * lr
  const g2 = inv + t * dg * lg
  const g3 = t * dg * lb
  const g5 = t * sg

  const b1 = t * db * lr
  const b2 = t * db * lg
  const b3 = inv + t * db * lb
  const b5 = t * sb

  const fmt = (n: number) => n.toFixed(4)
  return [
    fmt(r1), fmt(r2), fmt(r3), '0', fmt(r5),
    fmt(g1), fmt(g2), fmt(g3), '0', fmt(g5),
    fmt(b1), fmt(b2), fmt(b3), '0', fmt(b5),
    '0', '0', '0', '1', '0',
  ].join(' ')
}

export function getEditorialFrameClasses(
  style: BookImageStyleConfig,
  opts?: { isDark?: boolean },
): {
  frameClass: string
  imgClass: string
} {
  const cornerClass = style.corners === 'subtle' ? 'rounded-md' : 'rounded-none'
  const isDark = Boolean(opts?.isDark)
  const blendClass = style.blendWithPaper
    ? isDark
      ? 'mix-blend-screen'
      : 'mix-blend-multiply'
    : ''

  if (style.border === 'double') {
    return {
      frameClass: `inline-block overflow-hidden border-[3px] border-double ${
        isDark ? 'border-stone-600/70 bg-transparent' : 'border-stone-500/70 bg-paper'
      } p-1 ${cornerClass}`,
      imgClass: `${style.corners === 'subtle' ? 'rounded-xs' : 'rounded-none'} ${blendClass}`,
    }
  }

  if (style.border === 'thin') {
    return {
      frameClass: `inline-block overflow-hidden border ${
        isDark ? 'border-stone-700/80' : 'border-stone-400/75'
      } ${cornerClass}`,
      imgClass: `${cornerClass} ${blendClass}`,
    }
  }

  return {
    frameClass: `inline-block overflow-hidden ${cornerClass}`,
    imgClass: `${cornerClass} ${blendClass}`,
  }
}

/**
 * Intelligently adapts a book's editorial image style for Night/Dark reading mode:
 * - Duotone + blendWithPaper (ink/engraving style): inverts shadows/highlights so dark ink glows
 *   in warm bone/ivory while light paper backgrounds dissolve seamlessly into the dark canvas.
 * - Duotone (shaded scenes): softens highlights to warm muted ivory and anchors shadows to the
 *   dark surface, preventing blinding white blocks without turning portraits into X-ray negatives.
 * - Grayscale / Original: disables multiply blend (which would black out on dark bg).
 */
export function adaptImageStyleForTheme(
  style: BookImageStyleConfig,
  theme: { isDark: boolean; bg: string; fg: string },
): BookImageStyleConfig {
  if (!theme.isDark) {
    return style.matchPaperHighlight
      ? { ...style, highlightColor: theme.bg }
      : style
  }

  if (style.mode === 'duotone') {
    if (style.blendWithPaper) {
      return {
        ...style,
        // Invert: original dark ink -> warm luminous text; original light paper -> dark night bg
        shadowColor: theme.fg,
        highlightColor: theme.bg,
        matchPaperHighlight: false,
      }
    }
    return {
      ...style,
      // Keep natural shading (no X-ray inversion) while harmonizing shadows & toning down bright highlights
      shadowColor: theme.bg,
      highlightColor: '#d4cab9',
      matchPaperHighlight: false,
      blendWithPaper: false,
    }
  }

  return {
    ...style,
    blendWithPaper: false,
  }
}
