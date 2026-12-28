import { useI18n } from '@/i18n'
import { BookMarked, FileSpreadsheet, GitBranch, Sparkles } from 'lucide-react'
import { Badge } from '@/components'
import type { HomeTrackContent } from './home-tracks'

interface HomeNonFictionShowcaseProps {
  isEn: boolean
  content: HomeTrackContent
}

export function HomeNonFictionShowcase({ isEn, content }: HomeNonFictionShowcaseProps) {
  const { t: labelText } = useI18n()
  return (
    <section id="galeria" className="space-y-12 py-16 md:py-24">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-xl space-y-3">
          <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
            {content.nonfictionEyebrow}
          </p>
          <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
            {content.nonfictionTitle}
          </h2>
        </div>
        <p className="text-muted-foreground max-w-md text-lg leading-relaxed">
          {content.nonfictionDesc}
        </p>
      </div>

      {/* VISUAL NON-FICTION SAMPLE SPREAD — SELLING THE IDEA CONCRETELEY */}
      <div className="editorial-sheet bg-card/90 grid gap-6 rounded-2xl border p-5 sm:p-7 lg:grid-cols-12">
        {/* Left: Non-Fiction Book Structure & Cover */}
        <div className="flex flex-col justify-between gap-5 lg:col-span-5">
          <div className="flex items-start gap-4">
            <div className="bg-paper text-paper-foreground book-cover-3d border-border/80 flex aspect-[3/4] w-28 shrink-0 flex-col justify-between rounded-lg border p-3.5">
              <span className="font-mono text-xs tracking-widest uppercase opacity-65">
                {isEn ? 'Method · A5' : 'Método · A5'}
              </span>
              <div className="space-y-1">
                <p className="font-serif text-sm leading-tight font-semibold">
                  {isEn ? 'Active Listening' : 'Escuta Ativa'}
                </p>
                <p className="text-xs leading-tight opacity-75">
                  {isEn ? '36 Skills & Practice' : '36 Habilidades & Prática'}
                </p>
              </div>
              <span className="border-t border-current/15 pt-1.5 font-mono text-xs uppercase opacity-60">
                {labelText('labels.gwNonFiction')}
              </span>
            </div>

            <div className="space-y-2">
              <Badge variant="outline" className="text-xs">
                {isEn ? 'Conceptual Example' : 'Exemplo Conceitual'}
              </Badge>
              <h3 className="font-serif text-xl leading-snug font-normal">
                {isEn ? 'Active Listening: Method & Practice' : 'Escuta Ativa: Método & Prática'}
              </h3>
              <p className="text-muted-foreground text-xs leading-relaxed">
                {isEn
                  ? '3 Parts · 12 Chapters · Linked CSV skills matrix & 12 core principles.'
                  : '3 Partes · 12 Capítulos · Matriz CSV de habilidades e 12 princípios.'}
              </p>
            </div>
          </div>

          <div className="bg-background/70 space-y-2 rounded-xl border p-3.5 text-xs">
            <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              {isEn ? 'Structured Parts' : 'Estrutura por Partes'}
            </p>
            {(isEn
              ? [
                  'Part I · Foundations of Attention (Ch. 1–4)',
                  'Part II · The 36 Core Skills (Ch. 5–9)',
                  'Part III · Field Cases & Exercises (Ch. 10–12)',
                ]
              : [
                  'Parte I · Fundamentos da Atenção (Caps. 1–4)',
                  'Parte II · As 36 Habilidades Essenciais (Caps. 5–9)',
                  'Parte III · Estudos de Caso & Prática (Caps. 10–12)',
                ]
            ).map((part) => (
              <div key={part} className="flex items-center gap-2 text-foreground/85">
                <span className="bg-primary/60 size-1.5 rounded-full" />
                <span>{part}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Sample Non-Fiction Chapter + CSV Knowledge + Canon Principle */}
        <div className="bg-paper text-paper-foreground flex flex-col justify-between gap-4 rounded-xl border p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-3">
            <span className="font-mono text-xs tracking-wider uppercase opacity-70">
              {isEn ? 'Ch. 6 · The Three-Second Pause' : 'Cap. 6 · A Pausa de Três Segundos'}
            </span>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2 py-0.5 font-medium text-teal-800 dark:text-teal-300">
                <FileSpreadsheet className="size-3" />
                {labelText('labels.example36HabilidadesCsv')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 font-medium text-indigo-800 dark:text-indigo-300">
                <BookMarked className="size-3" />
                {isEn ? 'Principle #4' : 'Princípio #4'}
              </span>
            </div>
          </div>

          <div className="font-serif space-y-3 text-sm leading-relaxed sm:text-base">
            <p>
              {isEn
                ? 'When a leader interrupts within the first two seconds, the speaker shifts from exploration to defense. Holding a deliberate three-second pause preserves cognitive safety and surfaces the real problem.'
                : 'Quando quem lidera interrompe nos dois primeiros segundos, o interlocutor sai da escuta aberta e entra em defesa. Sustentar uma pausa de três segundos preserva a segurança e revela o problema real.'}
            </p>
          </div>

          {/* Embedded Knowledge & Canon Reference Strip */}
          <div className="grid gap-2.5 border-t border-current/10 pt-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-current/10 bg-black/[0.03] p-2.5 dark:bg-white/[0.03]">
              <p className="mb-1 flex items-center gap-1 font-semibold">
                <FileSpreadsheet className="size-3.5 text-teal-600 dark:text-teal-400" />
                {isEn ? 'Source · 36-habilidades.csv' : 'Fonte · 36-habilidades.csv'}
              </p>
              <p className="opacity-75">
                {isEn
                  ? 'Row #14 · Skill: Reflective Silence · Practice: 3s count before synthesis.'
                  : 'Linha #14 · Habilidade: Silêncio Reflexivo · Prática: 3s antes de sintetizar.'}
              </p>
            </div>
            <div className="rounded-lg border border-current/10 bg-black/[0.03] p-2.5 dark:bg-white/[0.03]">
              <p className="mb-1 flex items-center gap-1 font-semibold">
                <GitBranch className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                {isEn ? 'Linked Pillar · Field Evidence' : 'Pilar Vinculado · Evidência'}
              </p>
              <p className="opacity-75">
                {isEn
                  ? 'Cross-checked by AI Continuity Audit across Ch. 2, Ch. 6 & Ch. 11.'
                  : 'Auditado pela IA entre os Caps. 2, 6 e 11 sem contradições.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Blueprint Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        {(content.nonfictionCards || []).map((card) => (
          <div
            key={card.title}
            className="editorial-sheet bg-card/85 flex flex-col justify-between gap-5 rounded-2xl border p-6"
          >
            <div className="space-y-3">
              <p className="text-primary inline-flex items-center gap-1.5 text-sm font-medium tracking-[0.14em] uppercase">
                <Sparkles className="size-3.5" />
                {card.eyebrow}
              </p>
              <h3 className="font-serif text-2xl leading-snug font-normal">{card.title}</h3>
              <p className="text-muted-foreground text-base leading-relaxed">{card.desc}</p>
            </div>
            <div className="flex flex-wrap gap-1.5 border-t pt-4">
              {card.tags.map((tg) => (
                <Badge key={tg} variant="outline" className="text-xs font-normal">
                  {tg}
                </Badge>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
