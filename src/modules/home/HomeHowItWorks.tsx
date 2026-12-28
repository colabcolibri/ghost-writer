import { useI18n } from '@/i18n'
import { useState } from 'react'
import {
  BookOpen,
  Check,
  FileSpreadsheet,
  MessageSquareText,
  Mic,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import type { HomeTrack } from './home-tracks'

interface HomeHowItWorksProps {
  track: HomeTrack
  isEn: boolean
}

export function HomeHowItWorks({ track, isEn }: HomeHowItWorksProps) {
  const { t: labelText } = useI18n()
  const isNf = track === 'nonfiction'
  const [activeStep, setActiveStep] = useState(0)

  const steps = isNf
    ? [
        {
          number: '01',
          icon: Mic,
          title: isEn ? 'Talk through your idea' : 'Fale a sua ideia',
          desc: isEn
            ? 'Write or speak into the mic — AI turns it into a clear chapter plan.'
            : 'Escreva ou fale no microfone — a IA organiza seus capítulos com você.',
        },
        {
          number: '02',
          icon: MessageSquareText,
          title: isEn ? 'Write side by side' : 'Escreva lado a lado',
          desc: isEn
            ? 'Ask for edits right beside your text. Only the passage you choose changes.'
            : 'Peça ajustes ao lado do texto. Só o trecho escolhido muda, sem copia-e-cola.',
        },
        {
          number: '03',
          icon: ShieldCheck,
          title: isEn ? 'Catch gaps & undo freely' : 'Revise sem medo',
          desc: isEn
            ? 'AI checks your real notes for contradictions, with 1-click auto-backup.'
            : 'A IA cruza suas notas para evitar contradições, com backup em 1 clique.',
        },
        {
          number: '04',
          icon: BookOpen,
          title: isEn ? 'Export a real book' : 'Vire livro de verdade',
          desc: isEn
            ? 'Preview page by page and download a clean, print-ready A5 PDF.'
            : 'Folheie página por página e baixe o PDF A5 pronto para imprimir.',
        },
      ]
    : [
        {
          number: '01',
          icon: Mic,
          title: isEn ? 'Tell your story out loud' : 'Conte sua ideia sem travar',
          desc: isEn
            ? 'Write or speak into the mic — AI helps shape chapters and cast.'
            : 'Escreva ou fale no microfone — a IA organiza capítulos e personagens.',
        },
        {
          number: '02',
          icon: MessageSquareText,
          title: isEn ? 'Write side by side' : 'Escreva lado a lado',
          desc: isEn
            ? 'Refine a scene or dialogue live on the page, with zero copy-paste.'
            : 'Lapide uma cena ou diálogo direto na página, sem copia-e-cola.',
        },
        {
          number: '03',
          icon: ShieldCheck,
          title: isEn ? 'AI remembers every clue' : 'A IA lembra de tudo',
          desc: isEn
            ? 'Spots plot holes and tone shifts — and lets you undo in 1 click.'
            : 'Avisa sobre furos na trama e deixa você voltar atrás em 1 clique.',
        },
        {
          number: '04',
          icon: BookOpen,
          title: isEn ? 'Turn it into a real book' : 'Vire livro de verdade',
          desc: isEn
            ? 'Keep illustrations consistent and export a print-ready A5 PDF.'
            : 'Mantenha ilustrações coerentes e baixe o PDF A5 pronto para gráfica.',
        },
      ]

  const comparisons = [
    {
      before: isEn ? 'Regular chat forgets your characters' : 'Chat solto esquece seus personagens',
      after: isEn ? 'AI reads your cast & notes first' : 'IA consulta suas fichas e capítulos',
    },
    {
      before: isEn ? 'Endless copy-paste with Word' : 'Copia-e-cola infinito com o Word',
      after: isEn ? 'Live edits right on the page' : 'Edição direta na página, ao vivo',
    },
    {
      before: isEn ? 'Fear of ruining good chapters' : 'Medo de estragar o que estava bom',
      after: isEn ? 'Auto-backup & 1-click undo' : 'Backup automático e voltar em 1 clique',
    },
    {
      before: isEn ? 'Formatting nightmare at the end' : 'Dor de cabeça para diagramar',
      after: isEn ? 'Print-ready A5 PDF included' : 'Livro pronto em PDF A5',
    },
  ]

  return (
    <section id="como-funciona" className="space-y-16 py-12 md:py-20">
      {/* INTERACTIVE VISUAL WALKTHROUGH */}
      <div className="space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
            {isEn ? 'How it works' : 'Como funciona'}
          </p>
          <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
            {isEn
              ? 'Four simple steps from idea to finished book.'
              : 'Quatro passos simples da ideia ao livro pronto.'}
          </h2>
        </div>

        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* LEFT: CLEAN, SCANNABLE 4-STEP LIST */}
          <div className="space-y-2 lg:col-span-5">
            {steps.map((step, index) => {
              const Icon = step.icon
              const isActive = activeStep === index
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStep(index)}
                  className={`group flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-300 ${
                    isActive
                      ? 'border-primary/45 bg-card/90 shadow-lg'
                      : 'border-transparent bg-transparent opacity-70 hover:bg-card/40 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                      isActive
                        ? 'border-primary/40 bg-primary/15 text-primary'
                        : 'border-border/60 bg-card/60 text-muted-foreground'
                    }`}
                  >
                    <Icon className="size-4.5" />
                  </span>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-primary/80 font-mono text-xs font-semibold">
                        {step.number}
                      </span>
                      <h3 className="font-serif text-xl font-normal tracking-tight text-foreground sm:text-2xl">
                        {step.title}
                      </h3>
                    </div>
                    <p className="text-muted-foreground text-base leading-snug">
                      {step.desc}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          {/* RIGHT: BRIGHT, TACTILE VISUAL STAGE */}
          <div className="lg:col-span-7">
            <div className="editorial-sheet border-border/70 bg-card/80 relative flex min-h-[360px] flex-col justify-center overflow-hidden rounded-3xl border p-6 sm:p-8">
              {/* Soft warm backdrop glow */}
              <div
                aria-hidden
                className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full blur-3xl"
                style={{
                  background:
                    'radial-gradient(circle, color-mix(in oklab, var(--primary) 22%, transparent), transparent 70%)',
                }}
              />

              {/* STEP 0 VISUAL: VOICE -> CHAPTERS */}
              {activeStep === 0 && (
                <div className="animate-gw-fade-up relative space-y-5">
                  <div className="bg-background/85 border-border/70 flex items-center gap-3.5 rounded-2xl border p-4 shadow-sm">
                    <span className="bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full shadow-md">
                      <Mic className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-primary text-xs font-semibold tracking-wider uppercase">
                        {isEn ? 'Voice or text' : 'Por voz ou texto'}
                      </p>
                      <p className="font-serif text-lg text-foreground italic">
                        {isNf
                          ? isEn
                            ? '“Turn my workshop notes into a 10-chapter practical guide.”'
                            : '“Quero transformar minhas aulas num guia prático de 10 capítulos.”'
                          : isEn
                            ? '“A mystery in a coastal town where everyone hides a secret.”'
                            : '“Um suspense numa cidade litorânea cheia de segredos.”'}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {(isNf
                      ? [
                          isEn ? 'Ch. 1 · The Method' : 'Cap. 1 · O Método',
                          isEn ? 'Ch. 2 · Core Skills' : 'Cap. 2 · Prática',
                          isEn ? 'Ch. 3 · Real Cases' : 'Cap. 3 · Casos Reais',
                        ]
                      : [
                          isEn ? 'Ch. 1 · The Arrival' : 'Cap. 1 · A Chegada',
                          isEn ? 'Ch. 2 · The Secret' : 'Cap. 2 · O Segredo',
                          isEn ? 'Ch. 3 · The Clue' : 'Cap. 3 · A Pista',
                        ]
                    ).map((chap, i) => (
                      <div
                        key={chap}
                        className="rounded-xl border border-stone-200/80 bg-[#faf6ef] p-3.5 text-[#231d17] shadow-sm"
                      >
                        <span className="font-mono text-xs text-stone-500">0{i + 1}</span>
                        <p className="mt-1 font-serif text-base font-medium leading-snug">
                          {chap}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 1 VISUAL: WARM PAPER SHEET + LIVE AI EDIT */}
              {activeStep === 1 && (
                <div className="animate-gw-fade-up relative space-y-4">
                  <div className="rounded-2xl border border-stone-200 bg-[#faf6ef] p-6 text-[#231d17] shadow-md">
                    <p className="mb-3 font-mono text-xs tracking-wider text-stone-500 uppercase">
                      {isNf
                        ? isEn
                          ? 'Chapter 2 · Draft'
                          : 'Capítulo 2 · Rascunho'
                        : isEn
                          ? 'Chapter 2 · Scene'
                          : 'Capítulo 2 · Cena'}
                    </p>
                    <p className="font-serif text-lg leading-relaxed">
                      {isNf ? (
                        isEn ? (
                          <>
                            Teams rarely fail from lack of ideas.{' '}
                            <span className="rounded bg-amber-200/80 px-1.5 py-0.5 font-medium text-stone-950">
                              A deliberate three-second pause cuts rework by 38%.
                            </span>
                          </>
                        ) : (
                          <>
                            Equipes raramente falham por falta de ideias.{' '}
                            <span className="rounded bg-amber-200/80 px-1.5 py-0.5 font-medium text-stone-950">
                              Uma pausa de três segundos reduz o retrabalho em 38%.
                            </span>
                          </>
                        )
                      ) : isEn ? (
                        <>
                          Clara stared at the harbor lights.{' '}
                          <span className="rounded bg-amber-200/80 px-1.5 py-0.5 font-medium text-stone-950">
                            The silence in the square hummed before the first note.
                          </span>
                        </>
                      ) : (
                        <>
                          Clara encarou as luzes do porto.{' '}
                          <span className="rounded bg-amber-200/80 px-1.5 py-0.5 font-medium text-stone-950">
                            O silêncio da praça vibrava antes da primeira nota.
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="bg-background/90 border-primary/35 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
                    <div className="flex items-center gap-2.5 text-sm">
                      <Sparkles className="text-primary size-4 shrink-0" />
                      <span className="text-foreground font-medium">
                        {isNf
                          ? isEn
                            ? '“Make this punchier with my study data.”'
                            : '“Deixe mais direto usando o dado da pesquisa.”'
                          : isEn
                            ? '“Make this opening more vivid.”'
                            : '“Deixe essa abertura mais intensa.”'}
                      </span>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-400">
                      {isEn ? 'Updated live' : 'Atualizado ao vivo'}
                    </span>
                  </div>
                </div>
              )}

              {/* STEP 2 VISUAL: LIVING MEMORY + 1-CLICK UNDO */}
              {activeStep === 2 && (
                <div className="animate-gw-fade-up relative space-y-4">
                  <div className="grid gap-4 sm:grid-cols-12">
                    <div className="overflow-hidden rounded-2xl border border-border/70 sm:col-span-5">
                      {isNf ? (
                        <div className="flex h-full min-h-[180px] flex-col justify-between bg-[#faf6ef] p-4 text-[#231d17]">
                          <FileSpreadsheet className="size-6 text-rose-600" />
                          <div>
                            <p className="font-serif text-lg font-semibold">
                              {isEn ? 'Your Research' : 'Suas Pesquisas'}
                            </p>
                            <p className="text-sm text-stone-600">
                              {isEn ? '36 skills · 12 notes' : '36 habilidades · 12 notas'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <img
                          src="./published/a-arte-da-escuta/assets/guilda-artistas-escuta.webp"
                          alt={labelText('labels.storyCast')}
                          className="h-full min-h-[180px] w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                      <div className="bg-background/90 border-amber-500/35 rounded-2xl border p-4">
                        <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                          {isEn ? 'Consistency check' : 'Aviso de coerência'}
                        </span>
                        <p className="mt-2 text-base font-medium text-foreground">
                          {isNf
                            ? isEn
                              ? 'Chapter 6 conflicts with Rule #2 from Chapter 2.'
                              : 'O Cap. 6 contradiz a Regra #2 explicada no Cap. 2.'
                            : isEn
                              ? 'The silver key from Ch. 2 hasn’t returned yet.'
                              : 'A chave de prata do Cap. 2 ainda ficou sem desfecho.'}
                        </p>
                      </div>

                      <div className="bg-background/75 border-border/70 flex items-center justify-between rounded-xl border px-4 py-3 text-sm">
                        <span className="text-muted-foreground">
                          {isEn ? 'Every edit saved automatically' : 'Tudo salvo automaticamente'}
                        </span>
                        <span className="text-primary inline-flex items-center gap-1.5 font-medium">
                          <RotateCcw className="size-3.5" />
                          {isEn ? '1-click undo' : 'Voltar em 1 clique'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 VISUAL: REAL BOOK COVER + PRINT PAGE */}
              {activeStep === 3 && (
                <div className="animate-gw-fade-up relative flex flex-col items-center justify-center gap-6 sm:flex-row">
                  {isNf ? (
                    <div className="book-cover-3d flex aspect-[148/210] w-40 shrink-0 flex-col justify-between rounded-xl border border-stone-200 bg-[#faf6ef] p-4 text-[#231d17] shadow-xl">
                      <span className="font-mono text-xs tracking-widest text-stone-500 uppercase">
                        {labelText('labels.a5Pdf')}
                      </span>
                      <div>
                        <p className="font-serif text-lg leading-tight font-semibold">
                          {isEn ? 'Active Listening' : 'Escuta Ativa'}
                        </p>
                        <p className="mt-1 text-xs text-stone-600">
                          {isEn ? 'Method & Practice' : 'Método & Prática'}
                        </p>
                      </div>
                      <span className="border-t border-stone-300 pt-2 font-mono text-xs text-stone-500">
                        Ghost Writer
                      </span>
                    </div>
                  ) : (
                    <img
                      src="./published/a-arte-da-escuta/assets/capa-nilo-nexalia.webp"
                      alt={labelText('labels.bookCover')}
                      className="book-cover-3d aspect-[148/210] w-40 shrink-0 rounded-xl object-cover shadow-xl"
                    />
                  )}

                  <div className="flex aspect-[148/210] w-44 shrink-0 flex-col justify-between rounded-xl border border-stone-200 bg-[#faf6ef] p-4 text-[#231d17] shadow-xl">
                    <div className="flex items-center justify-between text-xs tracking-wider text-stone-500 uppercase">
                      <span>{isEn ? 'Chapter I' : 'Capítulo I'}</span>
                      <span>14</span>
                    </div>
                    <div className="space-y-2">
                      {!isNf && (
                        <img
                          src="./published/a-arte-da-escuta/assets/cap01-festival-das-luzes.webp"
                          alt={labelText('labels.chapterIllustration')}
                          className="aspect-[16/10] w-full rounded object-cover"
                        />
                      )}
                      <p className="font-serif text-xs leading-relaxed text-stone-800">
                        {isNf
                          ? isEn
                            ? 'Holding a three-second pause preserves clarity and reveals the real issue.'
                            : 'Sustentar uma pausa de três segundos preserva a clareza e revela o problema real.'
                          : isEn
                            ? 'Lanterns drifted above the three rivers as Nilo watched the square below.'
                            : 'As lanternas flutuavam acima dos três rios enquanto Nilo observava a praça.'}
                      </p>
                    </div>
                    <span className="border-t border-stone-200 pt-1.5 text-center font-mono text-xs text-stone-500">
                      {isEn ? 'Print-ready PDF A5' : 'PDF A5 pronto'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ULTRA-SCANNABLE BEFORE VS AFTER */}
      <div className="editorial-sheet border-border/70 bg-card/55 rounded-2xl border p-6 sm:p-8">
        <h3 className="mb-5 font-serif text-2xl font-normal tracking-tight sm:text-3xl">
          {isEn ? 'Regular chat + Word vs. Ghost Writer' : 'Chat solto + Word vs. Ghost Writer'}
        </h3>

        <div className="grid gap-2.5">
          {comparisons.map((row, idx) => (
            <div key={idx} className="grid gap-2.5 md:grid-cols-2">
              <div className="bg-background/45 border-border/50 flex items-center gap-3 rounded-xl border px-4 py-3 text-base">
                <X className="size-4 shrink-0 text-rose-400" />
                <span className="text-muted-foreground">{row.before}</span>
              </div>
              <div className="bg-primary/[0.07] border-primary/25 flex items-center gap-3 rounded-xl border px-4 py-3 text-base">
                <Check className="text-primary size-4 shrink-0" />
                <span className="text-foreground font-medium">{row.after}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
