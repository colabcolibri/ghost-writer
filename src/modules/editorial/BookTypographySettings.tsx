import { AlignJustify, AlignLeft, Palette, RotateCcw, Type } from 'lucide-react'
import { Input, Label } from '@/components'
import { useI18n } from '@/i18n'
import {
  BOOK_FONT_OPTIONS,
  PAPER_COLOR_PRESETS,
  resolveParagraphTypography,
} from '@/lib/editorial-typography'
import {
  DEFAULT_BOOK_LAYOUT,
  type BookLayoutConfig,
  type BookTextAlign,
} from '@/types/book'

interface BookTypographySettingsProps {
  value: BookLayoutConfig
  onChange: (next: BookLayoutConfig) => void
  showPreview?: boolean
}

export function BookTypographySettings({
  value,
  onChange,
  showPreview = true,
}: BookTypographySettingsProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const typography = resolveParagraphTypography(value)

  function patch(partial: Partial<BookLayoutConfig>) {
    onChange({ ...value, ...partial })
  }

  function handleReset() {
    onChange({
      ...DEFAULT_BOOK_LAYOUT,
      imageStyle: value.imageStyle,
    })
  }

  const alignments: Array<{ id: BookTextAlign; label: string; Icon: typeof AlignJustify }> = [
    { id: 'justify', label: t('overview.layoutAlignJustify'), Icon: AlignJustify },
    { id: 'left', label: t('overview.layoutAlignLeft'), Icon: AlignLeft },
  ]

  return (
    <div className="space-y-4">
      {showPreview && (
        <div
          className="text-paper-foreground rounded-xl border p-4 transition-colors"
          style={{ backgroundColor: typography.paperColor }}
        >
          <div className="mb-2.5 flex items-center justify-between text-[10px] tracking-[0.16em] uppercase opacity-60">
            <span>{t('overview.layoutPreviewTitle')}</span>
            <button
              type="button"
              onClick={handleReset}
              className="hover:text-foreground inline-flex items-center gap-1 underline cursor-pointer normal-case tracking-normal text-[11px]"
            >
              <RotateCcw className="size-3" />
              {t('overview.imageResetDefault')}
            </button>
          </div>
          <div
            className="flex flex-col font-serif"
            style={{
              ...typography.proseStyle,
              fontSize: `${value.fontSize}px`,
              lineHeight: value.lineHeight,
              gap: `${value.paragraphGap}px`,
            }}
          >
            <p
              className={typography.alignClass}
              style={{ textIndent: `${value.firstLineIndent}px` }}
            >
              {t('overview.layoutPreviewPara1')}
            </p>
            <p
              className={typography.alignClass}
              style={{ textIndent: `${value.firstLineIndent}px` }}
            >
              {t('overview.layoutPreviewPara2')}
            </p>
          </div>
        </div>
      )}

      {/* Font family picker */}
      <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
          <Type className="size-3.5" />
          {t('overview.layoutSectionFont')}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {BOOK_FONT_OPTIONS.map((font) => {
            const active = typography.fontFamily === font.id
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => patch({ fontFamily: font.id })}
                className={`flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'bg-card text-muted-foreground hover:bg-accent/50'
                }`}
              >
                <span
                  className="text-foreground text-sm font-medium leading-snug"
                  style={{ fontFamily: font.cssFamily }}
                >
                  {font.label}
                </span>
                <span className="text-[10px] opacity-75">
                  {isEn ? font.categoryEn : font.categoryPt}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Typography metrics */}
      <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
        <p className="text-xs font-semibold tracking-wide uppercase opacity-75">
          {t('overview.layoutSectionMetrics')}
        </p>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="layout-font-size" className="text-xs">
              {t('overview.layoutFontSize')}
            </Label>
            <Input
              id="layout-font-size"
              type="number"
              min={12}
              max={20}
              step={0.5}
              value={value.fontSize}
              onChange={(e) => patch({ fontSize: Number(e.target.value) || 15 })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="layout-line-height" className="text-xs">
              {t('overview.layoutLineHeight')}
            </Label>
            <Input
              id="layout-line-height"
              type="number"
              min={1.2}
              max={2.2}
              step={0.04}
              value={value.lineHeight}
              onChange={(e) => patch({ lineHeight: Number(e.target.value) || 1.38 })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="layout-paragraph-gap" className="text-xs">
              {t('overview.layoutParagraphGap')}
            </Label>
            <Input
              id="layout-paragraph-gap"
              type="number"
              min={0}
              max={24}
              step={1}
              value={value.paragraphGap}
              onChange={(e) =>
                patch({ paragraphGap: Math.max(0, Number(e.target.value) || 0) })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="layout-first-indent" className="text-xs">
              {t('overview.layoutFirstIndent')}
            </Label>
            <Input
              id="layout-first-indent"
              type="number"
              min={0}
              max={48}
              step={4}
              value={value.firstLineIndent}
              onChange={(e) =>
                patch({ firstLineIndent: Math.max(0, Number(e.target.value) || 0) })
              }
            />
          </div>
        </div>
      </div>

      {/* Alignment & Hyphenation */}
      <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
        <p className="text-xs font-semibold tracking-wide uppercase opacity-75">
          {t('overview.layoutSectionParagraphs')}
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {alignments.map(({ id, label, Icon }) => {
            const active = typography.textAlign === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => patch({ textAlign: id })}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'bg-card text-muted-foreground hover:bg-accent/50'
                }`}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            )
          })}
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs">
          <input
            type="checkbox"
            checked={typography.hyphenation}
            onChange={(e) => patch({ hyphenation: e.target.checked })}
            className="accent-primary mt-0.5 size-3.5 shrink-0 rounded"
          />
          <span className="leading-relaxed">
            <strong className="font-medium">{t('overview.layoutHyphenation')}</strong>
            <span className="text-muted-foreground block text-[11px]">
              {t('overview.layoutHyphenationHint')}
            </span>
          </span>
        </label>
      </div>

      {/* Page / PDF Paper Background Color */}
      <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase opacity-75">
            <Palette className="size-3.5" />
            {t('overview.layoutSectionPaper')}
          </p>
          <span className="text-muted-foreground font-mono text-[11px] uppercase">
            {typography.paperColor}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PAPER_COLOR_PRESETS.map((preset) => {
            const active =
              typography.paperColor.toLowerCase() === preset.hex.toLowerCase()
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => patch({ paperColor: preset.hex })}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? 'border-primary bg-primary/10 font-medium text-foreground'
                    : 'bg-card text-muted-foreground hover:bg-accent/50'
                }`}
              >
                <span
                  className="size-4 shrink-0 rounded-full border border-black/20 shadow-2xs"
                  style={{ backgroundColor: preset.hex }}
                />
                <span className="truncate">{isEn ? preset.labelEn : preset.labelPt}</span>
              </button>
            )
          })}

          <label className="bg-card hover:bg-accent/50 flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors">
            <input
              type="color"
              value={typography.paperColor}
              onChange={(e) => patch({ paperColor: e.target.value })}
              className="size-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="truncate">{t('overview.layoutPaperCustom')}</span>
          </label>
        </div>
      </div>
    </div>
  )
}
