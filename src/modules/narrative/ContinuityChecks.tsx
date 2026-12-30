import { useState } from 'react'
import { PencilLine, Plus, Trash2 } from 'lucide-react'
import { Button, Input, AppDialog } from '@/components'
import { GuidedSelect } from './Help'
import { useStoryConfirmation } from './useStoryConfirmation'
import { changeCheck, readCheck, type Story, type Report } from '../../../narrative/index'

export function ContinuityChecks({
  story,
  source,
  options,
  edit,
  en,
  report,
  play,
  jump,
  write,
}: {
  story: Story
  source: string
  options: { value: string; label: string }[]
  edit: (source: string) => void
  en: boolean
  report: Report
  play: (path: number[]) => void
  jump: (line: number) => void
  write: (id: string) => void
}) {
  const [line, open] = useState<number>()
  const [target, select] = useState('')
  const [ref, link] = useState('-')
  const [guard, condition] = useState('')
  const [note, describe] = useState('')
  const [problem, fail] = useState('')
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const add = en ? 'Add check' : 'Adicionar regra'
  const title = line ? (en ? 'Edit check' : 'Editar regra') : add
  function start(index: number) {
    const value = index ? readCheck(source, index) : undefined
    select(value?.target ?? story.scenes[0].id)
    link(value?.reference ?? '-')
    condition(value?.guard ?? '')
    describe(value?.reason ?? '')
    fail('')
    open(index)
  }
  function apply(remove = false) {
    try {
      edit(
        changeCheck(
          source,
          remove ? null : { target, guard, reason: note, reference: ref === '-' ? undefined : ref },
          line || undefined,
        ),
      )
      open(undefined)
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <section className="plot-panel">
      {confirmation}
      <div className="plot-heading">
        <h3>
          {en ? 'Continuity checks' : 'Regras de continuidade'} · {story.expectations.length}
        </h3>
        <Button size="sm" onClick={() => start(0)}>
          <Plus />
          {add}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {en
          ? 'Check what must be true when readers reach a scene. A failed check flags a path for review without blocking readers.'
          : 'Defina o que precisa ser verdade ao chegar a uma cena. Se a condição falhar, você poderá testar o caminho que levou à contradição. A regra não bloqueia o leitor.'}
      </p>
      {!story.expectations.length ? (
        <p className="rounded-xl border border-dashed p-5 text-sm">
          {en
            ? 'For example, check if the reader found a key before entering the vault.'
            : 'Por exemplo, verifique se o leitor encontrou a chave antes de entrar no cofre.'}
        </p>
      ) : (
        <div className="divide-y border-t">
          {story.expectations.map((rule) => {
            const issue = report.issues.find((i) => i.at === rule.at && i.reason === rule.title)
            const reached = Object.hasOwn(report.routes, rule.at)
            const status = issue
              ? en
                ? 'Contradiction'
                : 'Contradição'
              : !reached
                ? en
                  ? 'Not reached'
                  : 'Cena não alcançada'
                : en
                  ? 'No conflict on tested paths'
                  : 'Sem conflito nos caminhos testados'
            return (
              <article key={rule.line} className="space-y-2 py-4">
                <div className="plot-heading">
                  <button
                    type="button"
                    className="min-w-0 text-left font-semibold hover:underline cursor-pointer"
                    onClick={() => write(rule.at)}
                  >
                    {story.scenes.find((s) => s.id === rule.at)?.title}
                  </button>
                  <Button size="sm" variant="outline" onClick={() => start(rule.line)}>
                    <PencilLine />
                    {en ? 'Edit' : 'Editar'}
                  </Button>
                </div>
                <p className="text-sm">{rule.title}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    className="font-mono text-left rounded-md bg-muted px-2 py-1 hover:underline cursor-pointer"
                    title={en ? 'Open code' : 'Abrir código'}
                    onClick={() => jump(rule.line)}
                  >
                    {readCheck(source, rule.line).guard}
                  </button>
                  {rule.ref && (
                    <span>{options.find((r) => r.value === rule.ref)?.label ?? rule.ref}</span>
                  )}
                  <span className={issue ? 'text-destructive' : 'text-muted-foreground'}>
                    {status}
                  </span>
                </div>
                {issue && (
                  <Button variant="outline" size="sm" onClick={() => play(issue.path)}>
                    {en ? 'Replay contradiction' : 'Reproduzir contradição'}
                  </Button>
                )}
              </article>
            )
          })}
        </div>
      )}
      {report.truncated && (
        <p className="text-xs text-muted-foreground">
          {en
            ? 'Partial search. Some paths remain untested.'
            : 'Busca parcial. Alguns caminhos ainda não foram testados.'}
        </p>
      )}
      {line !== undefined && (
        <AppDialog
          open
          onOpenChange={(v) => {
            if (!v) open(undefined)
          }}
          title={title}
          description={
            en
              ? 'Choose a scene and give the expected condition using story variables.'
              : 'Escolha uma cena e escreva a condição esperada usando as variáveis da história.'
          }
          footer={
            <>
              {!!line && (
                <Button
                  variant="ghost"
                  className="mr-auto text-destructive"
                  onClick={() =>
                    requestConfirmation({
                      title: en ? 'Remove check?' : 'Remover regra?',
                      description: readCheck(source, line).reason,
                      confirmLabel: en ? 'Remove' : 'Remover',
                      destructive: true,
                      onConfirm: () => apply(true),
                    })
                  }
                >
                  <Trash2 />
                  {en ? 'Remove' : 'Remover'}
                </Button>
              )}
              <Button variant="outline" onClick={() => open(undefined)}>
                {en ? 'Cancel' : 'Cancelar'}
              </Button>
              <Button disabled={!guard.trim() || !note.trim()} onClick={() => apply()}>
                {line ? (en ? 'Apply changes' : 'Aplicar alterações') : add}
              </Button>
            </>
          }
        >
          <div className="grid gap-3 rounded-lg pb-4">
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
              options={[
                { value: '-', label: en ? 'No reference' : 'Sem vínculo' },
                ...options,
                ...(ref !== '-' && !options.some((o) => o.value === ref)
                  ? [{ value: ref, label: ref }]
                  : []),
              ]}
            />
            <label className="space-y-2 text-sm">
              {en ? 'Expected condition' : 'Condição esperada'}
              <Input
                aria-label={en ? 'Expected condition' : 'Condição esperada'}
                placeholder={en ? 'Condition, e.g. key == true' : 'Condição, ex. chave == true'}
                value={guard}
                onChange={(e) => condition(e.target.value)}
              />
            </label>
            <label className="space-y-2 text-sm">
              {en ? 'Reason' : 'Motivo'}
              <Input
                aria-label={en ? 'Reason' : 'Motivo'}
                placeholder={en ? 'Reason' : 'Motivo'}
                value={note}
                onChange={(e) => describe(e.target.value)}
              />
            </label>

            <p className="text-xs text-muted-foreground">
              {Object.keys(story.initial).length
                ? (en ? 'Variables · ' : 'Variáveis · ') + Object.keys(story.initial).join(', ')
                : en
                  ? 'Create variables in Write before adding a check.'
                  : 'Crie variáveis em Escrita antes de adicionar uma regra.'}
            </p>
            {problem && (
              <p role="alert" className="text-sm text-destructive">
                {problem}
              </p>
            )}
          </div>
        </AppDialog>
      )}
    </section>
  )
}
