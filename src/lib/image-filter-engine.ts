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
 * Adapts a book's editorial image style for Night/Dark reading mode WITHOUT
 * inverting luminance (which turns shaded faces/portraits into X-ray negatives):
 * - Keeps positive polarity (dark shadows stay dark, highlights stay warm muted ivory)
 *   so faces and shading remain 100% natural and comfortable in the dark.
 * - Anchors duotone shadows to the dark canvas (#131211) and softens highlights (#cfc5b4)
 *   to eliminate harsh white glare.
 * - Disables paper multiply/screen blending on dark backgrounds so artwork never vanishes.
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
    return {
      ...style,
      shadowColor: theme.bg,
      highlightColor: '#cfc5b4',
      matchPaperHighlight: false,
      blendWithPaper: false,
      contrast: Math.min(style.contrast, 108),
    }
  }

  if (style.mode === 'grayscale') {
    return {
      ...style,
      matchPaperHighlight: false,
      blendWithPaper: false,
      contrast: Math.min(style.contrast, 106),
    }
  }

  return {
    ...style,
    blendWithPaper: false,
  }
}

export type PdfImageQualityPreset = 'digital' | 'print'

const PDF_QUALITY_SPECS: Record<
  PdfImageQualityPreset,
  { dpi: number; maxEdge: number; jpegQuality: number }
> = {
  digital: { dpi: 150, maxEdge: 1100, jpegQuality: 0.78 },
  print: { dpi: 300, maxEdge: 1800, jpegQuality: 0.85 },
}

/**
 * Computes optimal print pixel dimensions based on rendered CSS box and target DPI,
 * never upscaling past natural dimensions.
 */
function computePrintDimensions(
  img: HTMLImageElement,
  preset: PdfImageQualityPreset,
): { w: number; h: number } | null {
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  if (!nw || !nh) return null

  const spec = PDF_QUALITY_SPECS[preset]
  const rect = img.getBoundingClientRect()
  const cssW = rect.width || nw
  const cssH = rect.height || nh

  // 96 CSS px = 1 inch
  const targetScale = spec.dpi / 96
  let w = Math.min(nw, Math.round(cssW * targetScale))
  let h = Math.min(nh, Math.round(cssH * targetScale))

  // Preserve exact natural aspect ratio
  const aspect = nw / nh
  if (w / h > aspect) {
    w = Math.round(h * aspect)
  } else {
    h = Math.round(w / aspect)
  }

  if (Math.max(w, h) > spec.maxEdge) {
    const down = spec.maxEdge / Math.max(w, h)
    w = Math.round(w * down)
    h = Math.round(h * down)
  }

  return { w: Math.max(1, w), h: Math.max(1, h) }
}

/**
 * Bakes the exact Rec. 709 duotone/grayscale + contrast + paper-blend filter onto an
 * offscreen canvas sized precisely for the chosen PDF DPI preset (digital 150 DPI or print 300 DPI).
 */
export function bakeFilteredImageToDataUrl(
  img: HTMLImageElement,
  style: BookImageStyleConfig,
  paperColor?: string,
  preset: PdfImageQualityPreset = 'digital',
): string | null {
  const dims = computePrintDimensions(img, preset)
  if (!dims) return null

  const spec = PDF_QUALITY_SPECS[preset]
  const applyColorFilter = style.mode !== 'none' && style.intensity > 0
  const needsResize = img.naturalWidth > dims.w * 1.15 || img.naturalHeight > dims.h * 1.15
  if (!applyColorFilter && !needsResize) return null

  const { w, h } = dims
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  try {
    // Fill with paper color first so transparent PNGs can be compressed as compact JPEG
    ctx.fillStyle = paperColor || PAPER_HIGHLIGHT_HEX
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, w, h)

    if (applyColorFilter) {
      const imageData = ctx.getImageData(0, 0, w, h)
      const data = imageData.data

      const t = clampNumber(style.intensity, 0, 100, 100) / 100
      const inv = 1 - t
      const contrastFactor = clampNumber(style.contrast, 75, 150, 100) / 100
      const [pr, pg, pb] = hexToUnitRgb(paperColor || PAPER_HIGHLIGHT_HEX, [0.98, 0.97, 0.94])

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

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255
        const g = data[i + 1] / 255
        const b = data[i + 2] / 255

        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        let nr = inv * r + t * (sr + dr * lum)
        let ng = inv * g + t * (sg + dg * lum)
        let nb = inv * b + t * (sb + db * lum)

        if (contrastFactor !== 1) {
          nr = (nr - 0.5) * contrastFactor + 0.5
          ng = (ng - 0.5) * contrastFactor + 0.5
          nb = (nb - 0.5) * contrastFactor + 0.5
        }

        nr = Math.max(0, Math.min(1, nr))
        ng = Math.max(0, Math.min(1, ng))
        nb = Math.max(0, Math.min(1, nb))

        if (style.blendWithPaper) {
          nr *= pr
          ng *= pg
          nb *= pb
        }

        data[i] = Math.round(nr * 255)
        data[i + 1] = Math.round(ng * 255)
        data[i + 2] = Math.round(nb * 255)
      }

      ctx.putImageData(imageData, 0, 0)
    }

    return canvas.toDataURL('image/jpeg', spec.jpegQuality)
  } catch {
    return null
  }
}
