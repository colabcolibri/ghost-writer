import { LockOpen } from 'lucide-react'
import { Input, Label, Textarea } from '@/components'
import type { BookPromoPageConfig } from '@/types/book'

interface PromoPageSettingsProps {
  value: BookPromoPageConfig
  isEn: boolean
  onChange: (next: BookPromoPageConfig) => void
}

export function DEFAULT_PROMO_PAGE(isEn: boolean): BookPromoPageConfig {
  return {
    enabled: false,
    eyebrow: isEn ? 'Reading sample' : 'Amostra da obra',
    title: isEn ? 'Continue reading the full book' : 'Continue a leitura da obra completa',
    body: isEn
      ? 'This edition is a preview sample. To read all chapters and exercises, access the complete book below.'
      : 'Esta edição é uma amostra para leitura. Para acessar todos os capítulos, práticas e materiais completos, acesse o livro completo abaixo.',
    ctaLabel: isEn ? 'Get the full edition' : 'Acessar edição completa',
    ctaUrl: '',
  }
}

export function PromoPageSettings({
  value,
  isEn,
  onChange,
}: PromoPageSettingsProps) {
  function patch(partial: Partial<BookPromoPageConfig>) {
    onChange({ ...value, ...partial })
  }

  return (
    <div className="bg-surface/40 space-y-3 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <LockOpen className="text-primary size-3.5" />
            <p className="text-xs font-semibold tracking-wide uppercase opacity-80">
              {isEn ? 'Invitation / Sample End Page (PDF)' : 'Página de Convite / Amostra (PDF)'}
            </p>
          </div>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {isEn
              ? 'When enabled, appends an unnumbered invitation page at the end of exported PDFs (ideal for sharing partial book samples).'
              : 'Quando habilitada, adiciona uma página solta no final do PDF (sem número e fora do Sumário) convidando para ler o livro completo.'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={value.enabled}
          onClick={() => patch({ enabled: !value.enabled })}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
            value.enabled ? 'bg-primary border-primary' : 'bg-muted border-border'
          }`}
        >
          <span
            className={`bg-background inline-block size-4 rounded-full shadow-xs transition-transform ${
              value.enabled ? 'translate-x-5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {value.enabled && (
        <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="promo-eyebrow" className="text-xs">
              {isEn ? 'Eyebrow label' : 'Sobretítulo'}
            </Label>
            <Input
              id="promo-eyebrow"
              value={value.eyebrow || ''}
              onChange={(e) => patch({ eyebrow: e.target.value })}
              placeholder={isEn ? 'Reading sample' : 'Amostra da obra'}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-title" className="text-xs">
              {isEn ? 'Heading' : 'Título do convite'}
            </Label>
            <Input
              id="promo-title"
              value={value.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder={isEn ? 'Continue reading...' : 'Continue a leitura...'}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="promo-body" className="text-xs">
              {isEn ? 'Invitation text (Markdown)' : 'Texto do convite (Markdown)'}
            </Label>
            <Textarea
              id="promo-body"
              rows={3}
              value={value.body}
              onChange={(e) => patch({ body: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-cta-label" className="text-xs">
              {isEn ? 'Call-to-action label' : 'Chamada / Botão'}
            </Label>
            <Input
              id="promo-cta-label"
              value={value.ctaLabel || ''}
              onChange={(e) => patch({ ctaLabel: e.target.value })}
              placeholder={isEn ? 'Get the full book' : 'Ler o livro completo'}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-cta-url" className="text-xs">
              {isEn ? 'Link / URL' : 'Link / URL'}
            </Label>
            <Input
              id="promo-cta-url"
              value={value.ctaUrl || ''}
              onChange={(e) => patch({ ctaUrl: e.target.value })}
              placeholder="https://..."
            />
          </div>
        </div>
      )}
    </div>
  )
}
