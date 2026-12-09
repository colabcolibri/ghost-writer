import { Link2, Lock, Sparkles } from 'lucide-react'
import { useI18n } from '@/i18n'
import { PAPER_COLOR_PRESETS } from '@/lib/editorial-typography'
import {
  DUOTONE_PRESETS,
  PAPER_HIGHLIGHT_HEX,
} from '@/lib/image-filter-engine'
import { EditorialImage } from '@/modules/editorial/EditorialImage'
import {
  DEFAULT_BOOK_IMAGE_STYLE,
  type BookImageBorderStyle,
  type BookImageCornerStyle,
  type BookImageFilterMode,
  type BookImageStyleConfig,
} from '@/types/book'

interface BookImageStyleSettingsProps {
  value: BookImageStyleConfig
  onChange: (next: BookImageStyleConfig) => void
  previewImageUrl?: string | null
  paperColor?: string
}

const FALLBACK_PREVIEW_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f3e6cf"/>
          <stop offset="60%" stop-color="#d6a87c"/>
          <stop offset="100%" stop-color="#7c4f3d"/>
        </linearGradient>
      </defs>
      <rect width="320" height="220" fill="url(#sky)"/>
      <circle cx="220" cy="64" r="28" fill="#fff7e6"/>
      <path d="M0 165 Q80 110 165 148 T320 135 L320 220 L0 220 Z" fill="#3a4c5e"/>
      <path d="M0 185 Q110 140 210 175 T320 165 L320 220 L0 220 Z" fill="#1b222c"/>
    </svg>`,
  )

export function BookImageStyleSettings({
  value,
  onChange,
  previewImageUrl,
  paperColor,
}: BookImageStyleSettingsProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const effectivePaperHex = paperColor || PAPER_HIGHLIGHT_HEX
  const effectivePreviewStyle: BookImageStyleConfig = value.matchPaperHighlight
    ? { ...value, highlightColor: effectivePaperHex }
    : value

  function patch(partial: Partial<BookImageStyleConfig>) {
    onChange({ ...value, ...partial })
  }

  const modes: Array<{ id: BookImageFilterMode; label: string }> = [
    { id: 'none', label: t('overview.imageModeOriginal') },
    { id: 'duotone', label: t('overview.imageModeDuotone') },
    { id: 'grayscale', label: t('overview.imageModeGrayscale') },
  ]

  const borders: Array<{ id: BookImageBorderStyle; label: string }> = [
    { id: 'none', label: t('overview.imageBorderNone') },
    { id: 'thin', label: t('overview.imageBorderThin') },
    { id: 'double', label: t('overview.imageBorderDouble') },
  ]

  const corners: Array<{ id: BookImageCornerStyle; label: string }> = [
    { id: 'sharp', label: t('overview.imageCornersSharp') },
    { id: 'subtle', label: t('overview.imageCornersSubtle') },
  ]

  return (
    <div className="space-y-4">
      {/* Live editorial paper preview */}
      <div
        className="text-paper-foreground rounded-xl border p-4 transition-colors"
        style={{ backgroundColor: effectivePaperHex }}
      >
        <div className="mb-2 flex items-center justify-between text-[10px] tracking-[0.16em] uppercase opacity-60">
          <span>{t('overview.imagePreviewTitle')}</span>
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_BOOK_IMAGE_STYLE })}
            className="hover:text-foreground underline cursor-pointer normal-case tracking-normal text-[11px]"
          >
            {t('overview.imageResetDefault')}
          </button>
        </div>
        <div className="flow-root">
          <figure className="float-left mr-3.5 mb-1.5 w-32 text-center">
            <EditorialImage
              src={previewImageUrl || FALLBACK_PREVIEW_SVG}
              alt={t('overview.imagePreviewTitle')}
              imageStyle={effectivePreviewStyle}
              frameClassName="w-full"
              className="aspect-[4/3] w-full object-cover"
            />
            {value.showCaptions !== false && (
              <figcaption className="mt-1 text-[10px] italic opacity-65">
                {t('overview.imagePreviewCaption')}
              </figcaption>
            )}
          </figure>
          <p className="font-serif text-xs leading-relaxed indent-4 opacity-85">
            {t('overview.imagePreviewSample')}
          </p>
        </div>
      </div>

      {/* Filter mode */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium">{t('overview.imageFilterMode')}</p>
        <div className="grid grid-cols-3 gap-2">
          {modes.map((m) => {
            const active = value.mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => patch({ mode: m.id })}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'bg-card text-muted-foreground hover:bg-accent/50'
                }`}
              >
                {m.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Duotone presets & colors */}
      {value.mode === 'duotone' && (
        <div className="space-y-3 rounded-xl border bg-surface/40 p-3.5">
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-medium">
              <Sparkles className="text-primary size-3.5" />
              {t('overview.imageDuotonePresets')}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DUOTONE_PRESETS.map((preset) => {
                const isSelected =
                  value.shadowColor.toLowerCase() === preset.shadowColor.toLowerCase() &&
                  (value.matchPaperHighlight
                    ? PAPER_HIGHLIGHT_HEX
                    : value.highlightColor
                  ).toLowerCase() === preset.highlightColor.toLowerCase()
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      patch({
                        mode: 'duotone',
                        shadowColor: preset.shadowColor,
                        highlightColor: preset.highlightColor,
                        matchPaperHighlight: preset.matchPaperHighlight,
                        intensity: preset.intensity,
                        contrast: preset.contrast,
                        blendWithPaper: preset.blendWithPaper,
                      })
                    }
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-primary bg-primary/10 font-medium'
                        : 'bg-card hover:bg-accent/50'
                    }`}
                  >
                    <span className="flex shrink-0 items-center -space-x-1">
                      <span
                        className="size-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.shadowColor }}
                      />
                      <span
                        className="size-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.highlightColor }}
                      />
                    </span>
                    <span className="truncate">
                      {isEn ? preset.labelEn : preset.labelPt}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground block">
                {t('overview.imageShadowColor')}
              </span>
              <div className="bg-card flex items-center gap-2 rounded-lg border px-2.5 py-1.5">
                <input
                  type="color"
                  value={value.shadowColor}
                  onChange={(e) => patch({ shadowColor: e.target.value })}
                  className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs uppercase">{value.shadowColor}</span>
              </div>
            </label>

            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t('overview.imageHighlightColor')}
                </span>
                {value.matchPaperHighlight && (
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        matchPaperHighlight: false,
                        highlightColor: effectivePaperHex,
                      })
                    }
                    className="text-primary hover:underline cursor-pointer text-[11px] font-medium"
                  >
                    {t('overview.imageUnlockHighlight')}
                  </button>
                )}
              </div>
              {value.matchPaperHighlight ? (
                <div className="bg-muted/60 text-muted-foreground flex items-center justify-between gap-2 rounded-lg border border-dashed px-2.5 py-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-5 shrink-0 rounded border border-black/20"
                      style={{ backgroundColor: effectivePaperHex }}
                    />
                    <span className="truncate font-mono text-xs uppercase">
                      {effectivePaperHex}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium">
                    <Lock className="size-3" />
                    {t('overview.imageLinkedToPaper')}
                  </span>
                </div>
              ) : (
                <label className="bg-card flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5">
                  <input
                    type="color"
                    value={value.highlightColor}
                    onChange={(e) =>
                      patch({ highlightColor: e.target.value, matchPaperHighlight: false })
                    }
                    className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs uppercase">{value.highlightColor}</span>
                </label>
              )}
            </div>
          </div>

          {/* Quick paper-tone pills for image highlights */}
          <div className="space-y-1.5 pt-0.5">
            <span className="text-muted-foreground block text-[11px]">
              {t('overview.imageHighlightQuickTones')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  patch({
                    matchPaperHighlight: true,
                    highlightColor: effectivePaperHex,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                  value.matchPaperHighlight
                    ? 'border-primary bg-primary/10 font-medium text-foreground'
                    : 'bg-card text-muted-foreground hover:bg-accent/50'
                }`}
              >
                <Link2 className="size-3" />
                <span>{t('overview.imageSameAsPageBg')}</span>
              </button>

              {PAPER_COLOR_PRESETS.map((preset) => {
                const isSelected =
                  !value.matchPaperHighlight &&
                  value.highlightColor.toLowerCase() === preset.hex.toLowerCase()
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      patch({
                        matchPaperHighlight: false,
                        highlightColor: preset.hex,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-primary bg-primary/10 font-medium text-foreground'
                        : 'bg-card text-muted-foreground hover:bg-accent/50'
                    }`}
                  >
                    <span
                      className="size-3 rounded-full border border-black/20"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{isEn ? preset.labelEn : preset.labelPt}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Intensity + contrast sliders when filter active */}
      {value.mode !== 'none' && (
        <div className="grid grid-cols-2 gap-4">
          <label className="space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t('overview.imageIntensity')}</span>
              <span className="font-mono">{value.intensity}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              step={5}
              value={value.intensity}
              onChange={(e) => patch({ intensity: Number(e.target.value) })}
              className="accent-primary w-full cursor-pointer"
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t('overview.imageContrast')}</span>
              <span className="font-mono">{value.contrast}%</span>
            </div>
            <input
              type="range"
              min={80}
              max={140}
              step={2}
              value={value.contrast}
              onChange={(e) => patch({ contrast: Number(e.target.value) })}
              className="accent-primary w-full cursor-pointer"
            />
          </label>
        </div>
      )}

      {/* Borders & Corners */}
      <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <p className="text-xs font-medium">{t('overview.imageBorderStyle')}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {borders.map((b) => {
              const active = value.border === b.id
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => patch({ border: b.id })}
                  className={`rounded-lg border px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-primary bg-primary/10 font-medium text-foreground'
                      : 'bg-card text-muted-foreground hover:bg-accent/50'
                  }`}
                >
                  {b.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium">{t('overview.imageCornerStyle')}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {corners.map((c) => {
              const active = value.corners === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => patch({ corners: c.id })}
                  className={`rounded-lg border px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-primary bg-primary/10 font-medium text-foreground'
                      : 'bg-card text-muted-foreground hover:bg-accent/50'
                  }`}
                >
                  {c.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Captions, Paper blend & Cover toggle */}
      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-3 text-xs">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={value.showCaptions !== false}
            onChange={(e) => patch({ showCaptions: e.target.checked })}
            className="accent-primary size-3.5 rounded"
          />
          <span>{t('overview.imageShowCaptions')}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={Boolean(value.blendWithPaper)}
            onChange={(e) => patch({ blendWithPaper: e.target.checked })}
            className="accent-primary size-3.5 rounded"
          />
          <span>{t('overview.imageBlendWithPaper')}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={Boolean(value.applyToCover)}
            onChange={(e) => patch({ applyToCover: e.target.checked })}
            className="accent-primary size-3.5 rounded"
          />
          <span>{t('overview.imageApplyToCover')}</span>
        </label>
      </div>
    </div>
  )
}
