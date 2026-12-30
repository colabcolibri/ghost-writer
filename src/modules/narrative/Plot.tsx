import './plot.css'
import { BookOpen, ListChecks, Network, Sparkles } from 'lucide-react'
import { PlotMemory } from './PlotMemory'
import type { BookThreadsData } from '@/types/book'
import { PlotPlan } from './PlotPlan'
import { ContinuityChecks } from './ContinuityChecks'
import { useEffect, useState } from 'react'
import { Button } from '@/components'
import type { BookBundle } from '@/types/book'
import { threadsRepository } from '@/lib/threads-repository'
import { type Story, type Report } from '../../../narrative/index'

type PlotView = 'plan' | 'memory' | 'rules'
export function Plot({
  view,
  change,
  openThreads,
  dirty,
  story,
  source,
  bundle,
  report,
  edit,
  en,
  ask,
  play,
  write,
  jump,
}: {
  view: PlotView
  change: (view: PlotView) => void
  openThreads: () => void
  dirty: boolean
  story: Story
  source: string
  bundle: BookBundle
  report: Report
  edit: (text: string) => void
  en: boolean
  ask: (text: string) => void
  play: (path: number[]) => void
  write: (id: string) => void
  jump: (line: number) => void
}) {
  const [memory, setMemory] = useState<BookThreadsData>()
  const entries = [
    ...(memory?.threads ?? []).map((t) => ({ value: 'thread:' + t.id, label: t.title })),
    ...(memory?.canon ?? []).map((f) => ({ value: 'canon:' + f.id, label: f.statement })),
  ]
  const [error, warn] = useState('')
  useEffect(() => {
    let active = true
    threadsRepository
      .getThreads(bundle.meta.id)
      .then((data) => {
        if (active) setMemory(data)
      })
      .catch((e) => {
        if (active) warn(String(e))
      })
    return () => {
      active = false
    }
  }, [bundle.meta.id])
  const options = [
    ...bundle.characters.map((c) => ({ value: 'character:' + c.id, label: c.name })),
    ...entries,
  ]
  const references = options.filter((o) => story.expectations.some((e) => e.ref === o.value))
  return (
    <div className="plot-workspace">
      <div className="plot-heading">
        <div>
          <h2 className="font-serif font-semibold text-2xl">
            {en ? 'Story planning' : 'Planejar a história'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {en
              ? 'Private author notes. Readers only see the scenes.'
              : 'Estas notas orientam a escrita e ficam fora da leitura.'}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={dirty}
          title={dirty ? (en ? 'Save first' : 'Salve o rascunho primeiro') : undefined}
          onClick={() =>
            ask(
              (en
                ? 'Review continuity, knowledge and consequences. Cite IDs.'
                : 'Revise continuidade, conhecimento e consequências. Cite IDs.') +
                '\n' +
                JSON.stringify({
                  references: references.slice(0, 8).map((r) => r.value),
                  issues: report.issues.slice(0, 4).map((i) => i.at),
                }),
            )
          }
        >
          <Sparkles />
          {en ? 'Ask coauthor' : 'Pedir revisão ao coautor'}
        </Button>
      </div>
      <nav className="plot-nav" aria-label={en ? 'Planning tools' : 'Ferramentas de enredo'}>
        {(
          [
            ['plan', BookOpen, en ? 'Outline' : 'Plano da história'],
            ['memory', Network, en ? 'Threads and facts' : 'Fios e fatos'],
            ['rules', ListChecks, en ? 'Continuity checks' : 'Verificar continuidade'],
          ] as const
        ).map(([id, Icon, label]) => (
          <button type="button" key={id} aria-pressed={id === view} onClick={() => change(id)}>
            <Icon aria-hidden />
            {label}
          </button>
        ))}
      </nav>
      {view === 'plan' && <PlotPlan {...{ source, story, en, edit, report, play, write }} />}
      {view === 'memory' && (
        <PlotMemory
          report={report}
          play={play}
          data={memory}
          book={bundle.meta.id}
          manage={openThreads}
          {...{ en, story, write, dirty }}
        />
      )}
      {view !== 'plan' && error && <p role="alert">{error}</p>}
      {view === 'rules' && (
        <ContinuityChecks {...{ story, source, options, edit, en, report, play, jump, write }} />
      )}
    </div>
  )
}
