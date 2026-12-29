import { useState } from 'react'
import { AppDialog, Button, Input, Textarea } from '@/components'
import {
  addMilestone,
  removeMilestone,
  setPlot,
  type Story,
  type Report,
} from '../../../narrative/index'
import { useStoryConfirmation } from './useStoryConfirmation'

type Props = {
  source: string
  story: Story
  en: boolean
  edit: (text: string) => void
  report: Report
  play: (path: number[]) => void
  write: (id: string) => void
}
export function PlotPlan({ source, story, en, edit, report, play, write }: Props) {
  const [dialog, open] = useState<'plot' | 'goal'>()
  const [error, warn] = useState('')
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const titles = new Map(story.scenes.map((s) => [s.id, s.title]))
  const outline = en ? 'Story outline' : 'Premissa e enredo'
  const milestone = en ? 'Add milestone' : 'Adicionar marco'
  const help = en
    ? 'A milestone is an event the reader should experience before an ending. If several scenes cover it, reaching any one of them counts.'
    : 'Um marco é algo que o leitor deve descobrir ou viver antes de um final. Se isso acontece em várias cenas, basta passar por uma delas.'
  return (
    <>
      {confirmation}
      <section className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold">{outline}</h2>
          <Button size="sm" onClick={() => open('plot')}>
            {story.plot.length
              ? en
                ? 'Edit outline'
                : 'Editar enredo'
              : en
                ? 'Write outline'
                : 'Escrever enredo'}
          </Button>
        </div>
        {story.plot.length ? (
          story.plot.map((p, i) => (
            <p key={i} className="font-serif text-lg">
              {p}
            </p>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            {en
              ? 'Who is the main character, what do they want and how could the reader change the outcome?'
              : 'Quem protagoniza a história? O que essa pessoa quer? Como as escolhas do leitor podem mudar o desfecho?'}
          </p>
        )}
        <Button size="sm" variant="outline" onClick={() => write(story.scenes[0].id)}>
          {en ? 'Write the opening scene' : 'Escrever a primeira cena'}
        </Button>
      </section>
      <section className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold">
            {en ? 'Milestones' : 'Marcos do enredo'}
          </h2>
          <Button size="sm" variant="outline" onClick={() => open('goal')}>
            {milestone}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{help}</p>
        {story.goals.map((g) => (
          <div key={g.id} className="space-y-2 border-t pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{g.title}</strong>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  requestConfirmation({
                    title: en ? 'Remove this milestone?' : 'Remover este marco?',
                    description:
                      g.title +
                      ' · ' +
                      (en ? 'All scenes will be kept.' : 'As cenas serão mantidas.'),
                    confirmLabel: en ? 'Remove milestone' : 'Remover marco',
                    destructive: false,
                    onConfirm: () => edit(removeMilestone(source, g.id)),
                  })
                }
              >
                {en ? 'Remove milestone' : 'Remover marco'}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {g.targets.map((id) => (
                <Button variant="outline" size="sm" key={id} onClick={() => write(id)}>
                  {titles.get(id)}
                </Button>
              ))}
            </div>
            {report.issues
              .filter((i) => i.reason === 'Marco ausente · ' + g.id)
              .map((i, index) => (
                <Button key={index} variant="link" onClick={() => play(i.path)}>
                  {en ? 'Test missing milestone on the way to ' : 'Testar rota sem o marco até '}
                  {titles.get(i.at)} ▶
                </Button>
              ))}
          </div>
        ))}
      </section>
      {dialog && (
        <AppDialog
          open
          onOpenChange={(v) => {
            if (!v) {
              open(undefined)
              warn('')
            }
          }}
          title={dialog === 'plot' ? outline : milestone}
          description={
            dialog === 'goal'
              ? help
              : en
                ? 'These notes are part of your draft. Save the book to share them with the coauthor.'
                : 'Estas notas entram no rascunho. Salve o livro para que o coautor possa consultá-las.'
          }
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => {
                  open(undefined)
                  warn('')
                }}
              >
                {en ? 'Cancel' : 'Cancelar'}
              </Button>
              <Button form="story-plan" type="submit">
                {dialog === 'plot' ? (en ? 'Apply outline' : 'Aplicar enredo') : milestone}
              </Button>
            </>
          }
        >
          <form
            className="space-y-3 pb-3 text-sm"
            id="story-plan"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              try {
                const next =
                  dialog === 'plot'
                    ? setPlot(source, String(data.get('text')))
                    : addMilestone(
                        source,
                        String(data.get('title')),
                        data.getAll('scene').map(String),
                      )
                edit(next)
                open(undefined)
                warn('')
              } catch (e) {
                warn(e instanceof Error ? e.message : String(e))
              }
            }}
          >
            {dialog === 'plot' ? (
              <Textarea
                className="min-h-56 font-serif md:text-lg"
                name="text"
                aria-label={outline}
                defaultValue={story.plot.join('\n')}
                placeholder={
                  en
                    ? 'A detective receives a letter from her missing sister…'
                    : 'Uma detetive recebe uma carta da irmã desaparecida…'
                }
              />
            ) : (
              <>
                <label className="block space-y-2">
                  {en ? 'What must happen?' : 'O que precisa acontecer?'}
                  <Input
                    name="title"
                    required
                    placeholder={en ? 'Find the letter' : 'Descobrir a carta'}
                  />
                </label>
                <fieldset className="space-y-2">
                  <legend className="font-medium">
                    {en ? 'Which scenes count?' : 'Em quais cenas isso acontece?'}
                  </legend>
                  {story.scenes.map((s, i) => (
                    <label key={s.id} className="flex items-center gap-2">
                      <input type="checkbox" name="scene" value={s.id} />
                      {i + 1} · {s.title}
                    </label>
                  ))}
                </fieldset>
              </>
            )}
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
          </form>
        </AppDialog>
      )}
    </>
  )
}
