import { MilestoneScenes } from './MilestoneScenes'
import { ArrowRight, ArrowUpRight, BookOpen, PencilLine, Play, Plus, Trash2 } from 'lucide-react'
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
  const [selected, choose] = useState<Story['goals'][number]>()
  const [error, warn] = useState('')
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const titles = new Map(story.scenes.map((s) => [s.id, s.title]))
  const outline = en ? 'Story outline' : 'Premissa e enredo'
  const milestone = en ? 'Add milestone' : 'Adicionar marco'
  const action = selected ? (en ? 'Edit milestone' : 'Editar marco') : milestone
  const help = en
    ? 'A milestone is an event the reader should experience before an ending. If several scenes cover it, reaching any one of them counts.'
    : 'Um marco é algo que o leitor deve descobrir ou viver antes de um final. Se isso acontece em várias cenas, basta passar por uma delas.'
  return (
    <>
      {confirmation}
      <section className="plot-premise">
        <div className="plot-heading">
          <h3>{en ? 'Premise' : 'Premissa'}</h3>
          <Button size="sm" variant="outline" onClick={() => open('plot')}>
            <PencilLine />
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
            <p key={i} className="max-w-[72ch] text-lg leading-relaxed font-serif">
              {p}
            </p>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            {en
              ? 'Who wants what, and how can the reader change the outcome?'
              : 'Quem protagoniza a história? O que essa pessoa quer? Como o leitor muda o desfecho?'}
          </p>
        )}
        <button
          type="button"
          className="inline-flex max-w-full items-center gap-2 text-left text-sm font-medium text-primary hover:underline"
          onClick={() => write(story.scenes[0].id)}
        >
          <BookOpen className="size-4 shrink-0" />
          {en ? 'Opening' : 'Abertura'} · {story.scenes[0].title}
          <ArrowRight className="size-4 shrink-0" />
        </button>
      </section>
      <section className="plot-panel">
        <div className="plot-heading">
          <h3>
            {en ? 'Milestones' : 'Marcos do enredo'}{' '}
            <span className="text-muted-foreground text-sm font-normal">{story.goals.length}</span>
          </h3>
          <Button
            size="sm"
            onClick={() => {
              choose(undefined)
              open('goal')
            }}
          >
            <Plus />
            {milestone}
          </Button>
        </div>
        <p className="text-muted-foreground text-sm">{help}</p>
        {!story.goals.length && (
          <p className="rounded-lg border border-dashed p-5 text-sm">
            {en
              ? 'Try “Discover the letter”. Select each scene where the reader can find it.'
              : 'Experimente criar “Descobrir a carta”. Selecione as cenas em que o leitor pode encontrá-la.'}
          </p>
        )}
        <ol className="plot-timeline">
          {story.goals.map((g, index) => {
            const missing = report.issues.filter((i) => i.reason === 'Marco ausente · ' + g.id)
            return (
              <li key={g.id}>
                <span className="plot-number">{String(index + 1).padStart(2, '0')}</span>
                <div className="min-w-0 space-y-3">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold leading-snug">{g.title}</h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {g.targets.length === 1
                          ? en
                            ? 'Required scene'
                            : 'Cena necessária'
                          : en
                            ? 'Reach any one of these scenes'
                            : 'Basta passar por uma destas cenas'}
                        {g.when.some((group) => group.length > 0) &&
                          (en ? ' · Conditional' : ' · Condicional')}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={(en ? 'Edit milestone' : 'Editar marco') + ' · ' + g.title}
                      onClick={() => {
                        choose(g)
                        open('goal')
                      }}
                    >
                      <PencilLine />
                      {en ? 'Edit' : 'Editar'}
                    </Button>
                  </div>
                  <div className="plot-links">
                    {g.targets.map((id) => (
                      <button type="button" key={id} onClick={() => write(id)}>
                        <span>{titles.get(id)}</span>
                        <ArrowUpRight aria-hidden />
                      </button>
                    ))}
                  </div>
                  {missing.map((i) => (
                    <button
                      type="button"
                      key={i.at}
                      className="flex items-center gap-2 text-left text-sm text-destructive underline underline-offset-4"
                      onClick={() => play(i.path)}
                    >
                      <Play className="size-4 shrink-0" />
                      {en
                        ? 'Replay a path missing this milestone to '
                        : 'Testar caminho sem este marco até '}
                      {titles.get(i.at)}
                    </button>
                  ))}
                </div>
              </li>
            )
          })}
        </ol>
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
          title={dialog === 'plot' ? outline : action}
          description={
            dialog === 'goal'
              ? help
              : en
                ? 'These notes are part of your draft. Save the book to share them with the coauthor.'
                : 'Estas notas entram no rascunho. Salve o livro para que o coautor possa consultá-las.'
          }
          footer={
            <>
              {dialog === 'goal' && selected && (
                <Button
                  className="mr-auto text-destructive"
                  variant="ghost"
                  onClick={() =>
                    requestConfirmation({
                      title: en ? 'Remove this milestone?' : 'Remover este marco?',
                      description:
                        selected.title +
                        ' · ' +
                        (en ? 'All scenes will be kept.' : 'As cenas serão mantidas.'),
                      confirmLabel: en ? 'Remove milestone' : 'Remover marco',
                      destructive: true,
                      onConfirm: () => {
                        edit(removeMilestone(source, selected.id))
                        open(undefined)
                      },
                    })
                  }
                >
                  <Trash2 />
                  {en ? 'Remove' : 'Remover'}
                </Button>
              )}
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
                {dialog === 'plot'
                  ? en
                    ? 'Apply outline'
                    : 'Aplicar enredo'
                  : selected
                    ? en
                      ? 'Apply changes'
                      : 'Aplicar alterações'
                    : milestone}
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
                        selected?.id,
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
                    defaultValue={selected?.title}
                    required
                    placeholder={en ? 'Find the letter' : 'Descobrir a carta'}
                  />
                </label>
                <MilestoneScenes story={story} en={en} selected={selected?.targets ?? []} />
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
