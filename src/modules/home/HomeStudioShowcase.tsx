import { useState } from 'react'
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Cpu,
  FileDown,
  GitBranch,
  GitCommitHorizontal,
  History,
  Layers,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react'
import { Badge } from '@/components'
import { useI18n } from '@/i18n'
import type { HomeTrack } from './home-tracks'

type ShowcaseTab = 'mapped' | 'threads' | 'mcp' | 'series' | 'a5'

export function HomeStudioShowcase({ track = 'fiction' }: { track?: HomeTrack }) {
  const { t, locale } = useI18n()
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('mapped')

  const isEn = locale === 'en'
  const isNf = track === 'nonfiction'

  const tabs: { id: ShowcaseTab; label: string; icon: typeof BookOpen }[] = [
    { id: 'mapped', label: t('home.showcaseTabMapped'), icon: BookOpen },
    { id: 'threads', label: t('home.showcaseTabThreads'), icon: GitBranch },
    { id: 'mcp', label: t('home.showcaseTabMcp'), icon: Cpu },
    { id: 'series', label: t('home.showcaseTabSeries'), icon: Layers },
    { id: 'a5', label: t('home.showcaseTabA5'), icon: FileDown },
  ]

  return (
    <div className="animate-gw-fade-up relative mx-auto w-full max-w-5xl">
      {/* Warm ambient glow behind studio frame */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-8 -inset-y-6 -z-10 rounded-3xl bg-[radial-gradient(ellipse_70%_60%_at_50%_40%,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_75%)] blur-2xl"
      />

      <div className="editorial-sheet bg-card/95 border-border/80 overflow-hidden rounded-2xl border backdrop-blur-sm">
        {/* Studio window chrome + interactive mode switcher */}
        <div className="bg-surface/85 border-border/70 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full bg-rose-400/70" />
              <span className="size-2.5 rounded-full bg-amber-400/70" />
              <span className="size-2.5 rounded-full bg-emerald-400/70" />
            </div>
            <span className="text-muted-foreground hidden font-mono text-xs sm:inline">
              {t('labels.gwStudio')}{' '}
              {isNf
                ? isEn
                  ? 'Active Listening: Method & Practice'
                  : 'Escuta Ativa: Método & Prática'
                : isEn
                  ? 'The Art of Listening'
                  : 'A Arte da Escuta'}
            </span>
          </div>

          <div
            role="tablist"
            aria-label={t('labels.gwStudioPreviewModes')}
            className="bg-muted/70 flex flex-wrap items-center gap-1 rounded-lg p-1"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                    selected
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Viewport content */}
        <div className="bg-background/70 min-h-[380px] p-4 sm:p-6">
          {activeTab === 'mapped' && (
            <div className="grid gap-4 md:grid-cols-[200px_1fr_210px]">
              {/* Left structure sidebar */}
              <div className="bg-card/80 hidden flex-col gap-3 rounded-xl border p-3 text-xs md:flex">
                <div>
                  <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wider uppercase">
                    {isEn ? 'Frontmatter' : 'Pré-textual'}
                  </p>
                  <div className="text-muted-foreground space-y-1 pl-1">
                    <div className="truncate">{isEn ? 'Cover & Title Page' : 'Capa & Folha de Rosto'}</div>
                    <div className="truncate">{isEn ? 'Table of Contents' : 'Sumário'}</div>
                  </div>
                </div>
                <div>
                  <p className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wider uppercase">
                    {isEn ? 'Body · Part I' : 'Corpo · Parte I'}
                  </p>
                  <div className="space-y-1">
                    <div className="text-muted-foreground truncate px-2 py-1">
                      {isNf
                        ? isEn
                          ? 'Ch. 1 — Why Teams Stop Listening'
                          : 'Cap. 1 — Por que Equipes Param de Ouvir'
                        : isEn
                          ? 'Ch. 1 — The City of Three Rivers'
                          : 'Cap. 1 — A Cidade dos Três Rios'}
                    </div>
                    <div className="bg-primary/12 text-primary border-primary/25 truncate rounded-md border px-2 py-1 font-medium">
                      {isNf
                        ? isEn
                          ? 'Ch. 2 — The 36 Listening Skills'
                          : 'Cap. 2 — As 36 Habilidades da Escuta'
                        : isEn
                          ? 'Ch. 2 — The Paradox of Nexália'
                          : 'Cap. 2 — O Paradoxo de Nexália'}
                    </div>
                    <div className="text-muted-foreground truncate px-2 py-1">
                      {isNf
                        ? isEn
                          ? 'Ch. 3 — Field Case Studies'
                          : 'Cap. 3 — Estudos de Caso em Campo'
                        : isEn
                          ? 'Ch. 3 — Theater of Whispers'
                          : 'Cap. 3 — Teatro dos Sussurros'}
                    </div>
                  </div>
                </div>
                <div className="mt-auto border-t pt-2.5">
                  <p className="text-muted-foreground mb-1 text-xs font-semibold tracking-wider uppercase">
                    {isEn ? 'Backmatter' : 'Pós-textual'}
                  </p>
                  <div className="text-muted-foreground truncate pl-1">
                    {isEn ? 'Afterword & Author' : 'Posfácio & Sobre o Autor'}
                  </div>
                </div>
              </div>

              {/* Center mapped manuscript */}
              <div className="bg-paper text-paper-foreground editorial-sheet flex flex-col justify-between rounded-xl border p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-muted-foreground">
                      {isNf
                        ? isEn
                          ? 'References:'
                          : 'Referências:'
                        : isEn
                          ? 'In this chapter:'
                          : 'Neste capítulo:'}
                    </span>
                    {isNf ? (
                      <>
                        <span className="rounded-full bg-teal-500/15 px-2 py-0.5 font-medium text-teal-700 dark:text-teal-300">
                          {t('labels.example36HabilidadesCsv')}
                        </span>
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
                          {isEn ? 'Principle #4' : 'Princípio #4'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="rounded-full bg-purple-500/15 px-2 py-0.5 font-medium text-purple-600 dark:text-purple-300">
                          {t('labels.cadenza2')}
                        </span>
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                          {t('labels.lumina2')}
                        </span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                          {t('labels.auris3')}
                        </span>
                      </>
                    )}
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {isEn ? 'Sequence Scroll' : 'Sequência Contínua'}
                  </Badge>
                </div>

                <div className="font-serif space-y-3.5 text-base leading-relaxed">
                  <h4 className="text-base font-semibold tracking-wide uppercase">
                    {isNf
                      ? isEn
                        ? 'The 36 Listening Skills'
                        : 'As 36 Habilidades da Escuta'
                      : isEn
                        ? 'The Paradox of Nexália'
                        : 'O Paradoxo de Nexália'}
                  </h4>
                  <p className="text-paper-foreground/90">
                    {isNf
                      ? isEn
                        ? 'Active listening is not a vague soft skill — it is a trainable cadence of attention, silence, and verification across four measurable layers.'
                        : 'Escuta ativa não é um traço abstrato — é uma cadência treinável de atenção, silêncio e verificação estruturada em quatro camadas mensuráveis.'
                      : isEn
                        ? 'Nexália was no ordinary city. Built at the confluence of three rivers and founded by peoples of different origins, its name came from an ancient word meaning "interweaving."'
                        : 'Nexália não era uma cidade comum. Construída na confluência de três rios e fundada por povos de diferentes origens, seu nome derivava de uma palavra antiga que significava "entrelaçamento".'}
                  </p>
                  <p className="text-paper-foreground/90">
                    {isNf ? (
                      isEn ? (
                        'In our field sample (n = 140 interviews), teams that paused three seconds before replying cut rework by 38%.'
                      ) : (
                        'Em nosso estudo de campo (n = 140 entrevistas), equipes que sustentaram três segundos de pausa antes de responder reduziram retrabalho em 38%.'
                      )
                    ) : isEn ? (
                      <>
                        &ldquo;They call it the Paradox of Nexália,&rdquo; remarked{' '}
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Auris
                        </span>
                        , while{' '}
                        <span className="rounded bg-purple-500/20 px-1.5 py-0.5 font-sans text-xs font-semibold text-purple-700 dark:text-purple-300">
                          Cadenza
                        </span>{' '}
                        listened to the silence between the voices.
                      </>
                    ) : (
                      <>
                        &ldquo;Eles chamam isso de Paradoxo de Nexália,&rdquo; comentou{' '}
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Auris
                        </span>
                        , enquanto{' '}
                        <span className="rounded bg-purple-500/20 px-1.5 py-0.5 font-sans text-xs font-semibold text-purple-700 dark:text-purple-300">
                          Cadenza
                        </span>{' '}
                        escutava o silêncio entre as vozes da praça.
                      </>
                    )}
                  </p>
                </div>

                <div className="text-muted-foreground mt-5 flex items-center justify-between border-t pt-2.5 text-xs">
                  <span>
                    {isEn ? 'Table of contents synced as you scroll' : 'Sumário sincronizado enquanto você escreve'}
                  </span>
                  <span className="font-mono">1.840 {t('common.words')}</span>
                </div>
              </div>

              {/* Right cast inspector */}
              <div className="bg-card/80 hidden flex-col gap-2 rounded-xl border p-3 text-xs md:flex">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-medium">
                    {isNf ? (isEn ? 'Knowledge & Cases' : 'Base & Casos') : isEn ? 'Cast' : 'Elenco'}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {isNf ? (isEn ? '4 linked' : '4 vinculados') : isEn ? '4 in chapter' : '4 neste capítulo'}
                  </span>
                </div>
                {(isNf
                  ? [
                      { name: '36-habilidades.csv', role: isEn ? 'Knowledge CSV' : 'Base CSV', color: '#0ea5e9', shared: false, count: '36' },
                      { name: '12-principios.md', role: isEn ? 'Core Doctrine' : 'Princípios MD', color: '#10b981', shared: true, count: '12' },
                      { name: 'Caso Clínica Sul', role: isEn ? 'Field Case' : 'Estudo de Caso', color: '#a855f7', shared: false, count: '4' },
                      { name: 'Persona Líder', role: isEn ? 'Target Reader' : 'Persona Didática', color: '#f59e0b', shared: true, count: '8' },
                    ]
                  : [
                      { name: 'Nilo', role: isEn ? 'Protagonist' : 'O Protagonista', color: '#0ea5e9', shared: true, count: '72' },
                      { name: 'Auris', role: isEn ? 'The Weaver' : 'O Tecelão', color: '#10b981', shared: true, count: '3' },
                      { name: 'Cadenza', role: isEn ? 'The Conductor' : 'A Maestrina', color: '#a855f7', shared: true, count: '2' },
                      { name: 'Lumina', role: isEn ? 'The Scholar' : 'A Erudita', color: '#f59e0b', shared: false, count: '2' },
                    ]
                ).map((c) => (
                  <div
                    key={c.name}
                    className="bg-background/80 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: c.color }}
                      >
                        {c.name[0]}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate font-medium">{c.name}</span>
                          {c.shared && (
                            <span className="bg-primary/12 text-primary rounded px-1.5 text-xs font-medium">
                              {isEn ? 'Series' : 'Coleção'}
                            </span>
                          )}
                        </div>
                        <p className="text-muted-foreground truncate text-xs">{c.role}</p>
                      </div>
                    </div>
                    <span className="text-muted-foreground font-mono text-xs">{c.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'threads' && (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Left: Canon & Relations */}
              <div className="bg-card flex flex-col justify-between rounded-xl border p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2.5">
                    <div className="flex items-center gap-2">
                      <BookMarked className="text-primary size-4" />
                      <span className="text-sm font-semibold">
                        {isEn ? 'Story Memory & Rules' : 'Memória da Obra & Regras'}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {isEn ? 'Fiction & Non-Fiction' : 'Ficção & Não-Ficção'}
                    </Badge>
                  </div>

                  <div className="bg-background/90 space-y-2.5 rounded-lg border border-l-4 border-l-indigo-500 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="border-indigo-500/35 bg-indigo-500/12 text-xs text-indigo-700 dark:text-indigo-300">
                        {isNf ? (isEn ? 'Principle / Method' : 'Princípio / Método') : isEn ? 'World rule' : 'Regra do mundo'}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {isEn ? 'Collection' : 'Coleção'}
                      </Badge>
                      <Badge variant="outline" className="text-muted-foreground gap-1 text-xs font-normal">
                        <History className="size-3" />
                        {isEn ? 'Audit' : 'Auditoria'}
                      </Badge>
                    </div>
                    <p className="font-serif text-base leading-relaxed">
                      {isNf
                        ? isEn
                          ? '“Listening without premature synthesis reduces diagnostic error across high-stakes interviews.”'
                          : '“Sustentar o silêncio antes de sintetizar reduz erros de diagnóstico em entrevistas complexas.”'
                        : isEn
                          ? '“The Guild’s perceptions are natural forgotten human skills — never supernatural.”'
                          : '“As percepções da Guilda são habilidades humanas naturais esquecidas — nunca sobrenaturais.”'}
                    </p>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <Badge variant="secondary" className="gap-1 font-normal">
                        <Users className="size-3" /> {isNf ? 'Persona Líder' : 'Eco · Cadenza'}
                      </Badge>
                      <Badge variant="secondary" className="gap-1 font-normal">
                        <GitBranch className="size-3" /> {isNf ? 'Pilar II' : '36 Habilidades'}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="text-muted-foreground mt-3 flex items-center justify-between border-t pt-2.5 text-xs">
                  <span>{isEn ? 'Linked characters, pillars, tags & sources' : 'Conecta personagens, fios, tags e fontes'}</span>
                </div>
              </div>

              {/* Right: 6 AI Audits + Coherence Card */}
              <div className="bg-card flex flex-col justify-between rounded-xl border p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2.5">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="text-primary size-4" />
                      <span className="text-sm font-semibold">
                        {isEn ? '6 AI Review Lenses' : '6 Lentes de Revisão da IA'}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {isEn ? 'Zero blind spots' : 'Rastreável'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {(isEn
                      ? ['Threads & Loose Ends', 'Continuity & Canon', 'Cast & Arcs', 'Timeline & Pacing', 'Narrative Voice', 'Cross-Book Series']
                      : ['Fios & Pontas Soltas', 'Continuidade & Cânone', 'Elenco & Arcos', 'Linha do Tempo', 'Tom & Identidade', 'Travessia de Coleção']
                    ).map((lens) => (
                      <div key={lens} className="bg-surface/60 flex items-center gap-1.5 rounded-md border px-2.5 py-1.5">
                        <Sparkles className="text-primary size-3 shrink-0" />
                        <span className="truncate">{lens}</span>
                      </div>
                    ))}
                  </div>

                  <div className="bg-background/90 rounded-lg border border-l-4 border-l-amber-500 p-3.5 text-sm">
                    <div className="mb-1 flex items-center gap-1.5">
                      <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-xs text-amber-800 dark:text-amber-300">
                        {isEn ? 'Warning · Timeline' : 'Atenção · Cronologia'}
                      </Badge>
                      <span className="text-muted-foreground text-xs">
                        {isEn ? 'Ch. 7 vs Ch. 4' : 'Cap. 7 vs Cap. 4'}
                      </span>
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                      {isEn
                        ? 'Season mismatch flagged with exact chapter quotes and 1-click AI fix.'
                        : 'Conflito de estação sinalizado com citações exatas e correção em 1 clique.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mcp' && (
            <div className="grid gap-4 md:grid-cols-2">
              {/* AI surgical edit preview panel */}
              <div className="bg-card flex flex-col justify-between rounded-xl border p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="text-primary size-4" />
                      <span className="text-sm font-semibold">
                        {isEn ? 'Studio AI · Live Edit' : 'IA no Estúdio · Edição ao Vivo'}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {isEn ? 'Paragraph only' : 'Só o trecho pedido'}
                    </Badge>
                  </div>

                  <div className="bg-background/90 space-y-2.5 rounded-lg border p-3.5 text-sm">
                    <div className="text-primary font-medium">
                      {isEn
                        ? 'You: “Make the square’s silence feel more vivid in Ch. 2.”'
                        : 'Você: “Deixe o silêncio da praça mais vivo no Cap. 2.”'}
                    </div>
                    <div className="rounded bg-rose-500/10 px-2.5 py-1.5 font-serif text-base text-rose-700 dark:text-rose-300">
                      {t('labels.beforeSample')}
                    </div>
                    <div className="rounded bg-emerald-500/10 px-2.5 py-1.5 font-serif text-base text-emerald-700 dark:text-emerald-300">
                      {t('labels.afterSample')}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>
                    {isEn
                      ? 'Automatic backup point saved — undo in 1 click'
                      : 'Cópia de segurança salva automaticamente — volte atrás em 1 clique'}
                  </span>
                </div>
              </div>

              {/* Visual Version History panel */}
              <div className="bg-card flex flex-col justify-between rounded-xl border p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2.5">
                    <div className="flex items-center gap-2">
                      <History className="text-primary size-4" />
                      <span className="text-sm font-semibold">
                        {isEn ? 'Version History' : 'Histórico de Versões'}
                      </span>
                    </div>
                    <span className="text-muted-foreground text-xs">
                      {isEn ? 'Auto-backup' : 'Backup automático'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {[
                      {
                        hash: 'a4f8c1',
                        msg: isEn ? 'AI: revised opening of Ch. 2' : 'IA: revisão da abertura do Cap. 2',
                        time: isEn ? 'just now' : 'agora mesmo',
                        active: true,
                      },
                      {
                        hash: '7b2e90',
                        msg: isEn ? 'Saved version before Part II' : 'Ponto salvo antes da Parte II',
                        time: isEn ? '18 min ago' : 'há 18 min',
                        active: false,
                      },
                      {
                        hash: '3d91c4',
                        msg: isEn ? 'Automatic backup before restore' : 'Backup automático antes de restaurar',
                        time: isEn ? 'yesterday' : 'ontem',
                        active: false,
                      },
                    ].map((entry) => (
                      <div
                        key={entry.hash}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          entry.active ? 'border-primary/40 bg-primary/5' : 'bg-background/70'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <GitCommitHorizontal className="text-primary size-4 shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{entry.msg}</p>
                            <p className="text-muted-foreground font-mono text-xs">
                              #{entry.hash} · {entry.time}
                            </p>
                          </div>
                        </div>
                        {!entry.active && (
                          <span className="text-muted-foreground flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-xs">
                            <RotateCcw className="size-3" />
                            {isEn ? 'Restore' : 'Restaurar'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'series' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="text-primary size-4" />
                  <h4 className="font-serif text-lg font-semibold">
                    {isEn ? 'Chronicles of Nexália' : 'Crônicas de Nexália'}
                  </h4>
                  <Badge variant="secondary" className="text-xs">
                    {isEn ? '2 books' : '2 livros'}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    <Users className="mr-1 size-3" />
                    {isEn ? '6 shared cast' : '6 compartilhados'}
                  </Badge>
                </div>
                <span className="text-muted-foreground text-xs">
                  {isEn ? 'Local collection folder' : 'Pasta local da coleção'}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="bg-card flex gap-4 rounded-xl border p-4">
                  <img
                    src="./published/a-arte-da-escuta/assets/capa-nilo-nexalia.webp"
                    alt={t('labels.volumeI')}
                    className="book-cover-3d aspect-[3/4] w-20 shrink-0 rounded-md object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <Badge variant="outline" className="mb-1.5 text-xs">
                        {isEn ? 'Book 1' : 'Livro 1'}
                      </Badge>
                      <h5 className="font-serif text-base font-semibold">
                        {isEn ? 'The Art of Listening' : 'A Arte da Escuta'}
                      </h5>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {isEn
                          ? 'Grown from a standalone book keeping its entire version history.'
                          : 'Promovido de livro avulso preservando todo o histórico de versões.'}
                      </p>
                    </div>
                    <span className="text-muted-foreground font-mono text-xs">
                      19 {t('common.sections')}
                    </span>
                  </div>
                </div>

                <div className="bg-card flex gap-4 rounded-xl border border-dashed p-4">
                  <div className="bg-primary/8 border-primary/20 text-primary flex aspect-[3/4] w-20 shrink-0 flex-col items-center justify-center rounded-md border">
                    <Sparkles className="size-5" />
                    <span className="mt-1 font-serif text-xs font-semibold">{t('labels.ii')}</span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <Badge variant="outline" className="mb-1.5 text-xs">
                        {isEn ? 'Book 2' : 'Livro 2'}
                      </Badge>
                      <h5 className="font-serif text-base font-semibold">
                        {isEn ? 'The Art of Resonance' : 'A Arte da Ressonância'}
                      </h5>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {isEn
                          ? 'Inherits Nilo, Auris, Cadenza, and Lumina automatically from the collection.'
                          : 'Herda Nilo, Auris, Cadenza e Lumina automaticamente da coleção.'}
                      </p>
                    </div>
                    <span className="text-primary text-xs font-medium">
                      {isEn ? 'Shared cast & unified history active' : 'Elenco compartilhado & histórico unificado'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'a5' && (
            <div className="grid gap-5 md:grid-cols-2">
              {/* Left A5 Cover Sheet */}
              <div className="bg-paper editorial-sheet relative mx-auto flex aspect-[148/210] max-h-[340px] w-full max-w-[245px] flex-col overflow-hidden rounded-lg border">
                <img
                  src="./published/a-arte-da-escuta/assets/capa-nilo-nexalia.webp"
                  alt={t('labels.a5Cover')}
                  className="absolute inset-0 size-full object-cover"
                />
                <div className="relative mt-auto bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 text-white">
                  <p className="text-xs tracking-[0.12em] uppercase opacity-85">
                    {isEn ? 'A5 Edition · 14.8 × 21 cm' : 'Edição A5 · 14,8 × 21 cm'}
                  </p>
                  <p className="font-serif text-lg leading-tight font-semibold">
                    {isEn ? 'The Art of Listening' : 'A Arte da Escuta'}
                  </p>
                </div>
              </div>

              {/* Right A5 Interior Typeset Sheet */}
              <div className="bg-paper text-paper-foreground editorial-sheet mx-auto flex aspect-[148/210] max-h-[340px] w-full max-w-[245px] flex-col justify-between rounded-lg border p-5">
                <div className="text-muted-foreground flex items-center justify-between text-xs tracking-wider uppercase">
                  <span>{isEn ? 'Chapter I' : 'Capítulo I'}</span>
                  <span>14</span>
                </div>

                <div className="space-y-2.5">
                  <img
                    src="./published/a-arte-da-escuta/assets/cap01-festival-das-luzes.webp"
                    alt={t('labels.sceneIllustration')}
                    className="aspect-[16/10] w-full rounded object-cover"
                  />
                  <p className="font-serif text-xs leading-relaxed indent-3">
                    {isEn
                      ? 'The lanterns drifted above the three rivers as Nilo watched the crowd gather beneath the arches of Nexália.'
                      : 'As lanternas flutuavam acima dos três rios enquanto Nilo observava a multidão reunir-se sob os arcos de Nexália.'}
                  </p>
                  <p className="font-serif text-xs leading-relaxed indent-3 opacity-85">
                    {isEn
                      ? 'Every voice carried a rhythm that few paused long enough to truly hear.'
                      : 'Cada voz carregava um ritmo que poucos paravam tempo suficiente para escutar.'}
                  </p>
                </div>

                <div className="text-muted-foreground border-t pt-2 text-center font-serif text-xs italic">
                  {isEn ? 'Print-ready · A5 PDF' : 'Pronto para imprimir · PDF A5'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
