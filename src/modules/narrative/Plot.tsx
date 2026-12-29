import { PlotPlan } from './PlotPlan'
import { GuidedSelect } from './Help'
import { useEffect, useState } from 'react'
import { Button, Input } from '@/components'
import type { BookBundle } from '@/types/book'
import { threadsRepository } from '@/lib/threads-repository'
import { compile, type Story, type Report } from '../../../narrative/index'

export function Plot({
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
  const [entries, setEntries] = useState<{ value: string; label: string }[]>([])
  const [error, warn] = useState('')
  const [target, select] = useState(story.scenes[0].id)
  const [ref, link] = useState('-')
  const [guard, condition] = useState('')
  const [note, describe] = useState('')
  const [problem, fail] = useState('')
  useEffect(() => {
    let active = true
    threadsRepository
      .getThreads(bundle.meta.id)
      .then((data) => {
        if (active)
          setEntries([
            ...data.threads.map((t) => ({ value: 'thread:' + t.id, label: t.title })),
            ...data.canon.map((f) => ({ value: 'canon:' + f.id, label: f.statement })),
          ])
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
  function add() {
    const lines = source.split('\n')
    lines.splice(
      story.scenes[0].line - 1,
      0,
      '@expect ' + target + ' | ' + guard + ' | ' + note + (ref === '-' ? '' : ' | ' + ref),
    )
    const next = lines.join('\n')
    try {
      compile(next)
      edit(next)
    } catch (e) {
      fail(String(e))
    }
  }
  return (
    <div className="space-y-4">
      <PlotPlan {...{ source, story, en, edit, report, play, write }} />
      <details
        className="space-y-3 rounded-xl border p-4"
        open={story.expectations.length > 0 || undefined}
      >
        <summary className="cursor-pointer font-medium">
          {en ? 'Continuity checks (optional)' : 'Regras de continuidade (opcional)'}
        </summary>
        <p className="text-sm text-muted-foreground">
          {en
            ? 'Check whether the reader meets a condition on arrival, such as having a key. Define variables in Write → World and rules.'
            : 'Verifique se o leitor chega à cena nas condições previstas. Por exemplo, para abrir uma porta, ele precisa ter a chave. Crie as variáveis em Escrita → Universo e regras.'}
        </p>
        {error && <p role="alert">{error}</p>}
        {story.expectations.map((rule) => {
          const issue = report.issues.find((i) => i.at === rule.at && i.reason === rule.title)
          return (
            <div className="rounded-lg border p-3" key={rule.line}>
              <Button variant="link" onClick={() => jump(rule.line)}>
                {rule.at} · {rule.title}
              </Button>
              {rule.ref && (
                <p>
                  {options.find((r) => r.value === rule.ref)?.label ??
                    (en ? 'Unresolved reference' : 'Referência não encontrada') + ' · ' + rule.ref}
                </p>
              )}
              {issue && (
                <Button variant="outline" onClick={() => play(issue.path)}>
                  {en ? 'Replay contradiction' : 'Reproduzir contradição'}
                </Button>
              )}
            </div>
          )
        })}
        <div className="grid gap-3 rounded-lg border p-4 md:grid-cols-2">
          <GuidedSelect
            help={
              en
                ? 'Check the rule when entering this passage.'
                : 'O Writer verifica a condição na chegada a essa passagem, depois de aplicar os eventos.'
            }
            ariaLabel={en ? 'Passage' : 'Passagem'}
            value={target}
            onValueChange={select}
            options={story.scenes.map((s) => ({ value: s.id, label: s.title }))}
          />
          <GuidedSelect
            help={
              en
                ? 'Link an editorial record to explain the rule.'
                : 'Associe um personagem, fio ou fato do cânone à regra para contextualizar possíveis contradições. O vínculo é opcional.'
            }
            ariaLabel={en ? 'Reference' : 'Referência'}
            value={ref}
            onValueChange={link}
            options={[{ value: '-', label: en ? 'No reference' : 'Sem vínculo' }, ...options]}
          />
          <Input
            aria-label={en ? 'Expected condition' : 'Condição esperada'}
            placeholder={en ? 'Condition, e.g. key == true' : 'Condição, ex. chave == true'}
            value={guard}
            onChange={(e) => condition(e.target.value)}
          />
          <Input
            aria-label={en ? 'Reason' : 'Motivo'}
            placeholder={en ? 'Reason' : 'Motivo'}
            value={note}
            onChange={(e) => describe(e.target.value)}
          />
          <Button disabled={!guard.trim() || !note.trim()} onClick={add}>
            {en ? 'Add rule' : 'Adicionar regra'}
          </Button>
          {problem && <p role="alert">{problem}</p>}
        </div>
      </details>
      <Button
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
        {en ? 'Ask coauthor' : 'Pedir revisão ao coautor'}
      </Button>
    </div>
  )
}
