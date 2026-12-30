import { ChoiceAvailability, type Availability } from './ChoiceAvailability'
import { useState } from 'react'
import { AppDialog, Button, Input, Textarea } from '@/components'
import { Plus } from 'lucide-react'
import { GuidedSelect } from './Help'
import { useStoryConfirmation } from './useStoryConfirmation'
import { compile, deletePassage, linkPassage, newPassage, sections } from '../../../narrative/index'

type Props = {
  source: string
  id: string
  edit: (text: string) => void
  select: (id: string) => void
  en: boolean
}
export function AddChoice({
  source,
  id,
  edit,
  select,
  en,
  disabled,
}: Props & { disabled?: boolean }) {
  const [open, show] = useState(false)
  const [availability, change] = useState<Availability>({ once: false })
  const [target, pick] = useState('-')
  const [error, warn] = useState('')
  const nodes = sections(source)
  const current = nodes.find((n) => n.id === id)!
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    try {
      const next =
        target === '-' ? newPassage(source, String(form.get('title'))) : { source, id: target }
      const linked = linkPassage(
        next.source,
        id,
        next.id,
        String(form.get('label')),
        String(form.get('note') ?? '').trim(),
        availability,
      )
      compile(linked)
      edit(linked)
      show(false)
      select(
        (e.nativeEvent as SubmitEvent).submitter?.getAttribute('name') === 'stay' ? id : next.id,
      )
    } catch (error) {
      warn(error instanceof Error ? error.message : String(error))
    }
  }
  return (
    <>
      <Button
        size="sm"
        disabled={disabled}
        onClick={() => {
          change({ once: false })
          pick('-')
          warn('')
          show(true)
        }}
      >
        <Plus />
        {en ? 'Add choice' : 'Adicionar escolha'}
      </Button>
      <AppDialog
        open={open}
        onOpenChange={show}
        title={en ? 'Add a choice' : 'Adicionar escolha'}
        description={
          en
            ? 'What can the reader do after “' + current.title + '”?'
            : 'O que o leitor pode fazer depois de “' + current.title + '”?'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => show(false)}>
              {en ? 'Cancel' : 'Cancelar'}
            </Button>
            <Button variant="outline" type="submit" name="stay" form={'branch-' + id}>
              {en ? 'Add and stay here' : 'Adicionar e ficar aqui'}
            </Button>
            <Button type="submit" form={'branch-' + id}>
              {en ? 'Add and open scene' : 'Adicionar e abrir cena'}
            </Button>
          </>
        }
      >
        <form className="space-y-4 pb-4 text-sm" id={'branch-' + id} onSubmit={submit}>
          <label className="block space-y-1.5 font-medium">
            <span>{en ? '1. Action shown to readers' : '1. Ação que o leitor pode escolher'}</span>
            <Input
              name="label"
              required
              pattern="[^|]+"
              placeholder={en ? 'Open the letter' : 'Abrir a carta'}
            />
          </label>
          <GuidedSelect
            ariaLabel={en ? '2. Where does it lead?' : '2. Para onde essa escolha leva?'}
            help={
              en
                ? 'Create a new scene or reuse one to join different paths.'
                : 'Crie uma cena ou escolha uma que já existe para reunir caminhos diferentes. A cena de origem deixa de ser um final.'
            }
            value={target}
            onValueChange={pick}
            options={[
              { value: '-', label: en ? 'Create a new scene' : 'Criar uma nova cena' },
              ...nodes.map((n, i) => ({
                value: n.id,
                label:
                  i +
                  1 +
                  ' · ' +
                  n.title +
                  (n.id === id ? (en ? ' (same scene)' : ' (mesma cena)') : ''),
              })),
            ]}
          />
          {target === '-' && (
            <label className="block space-y-1.5 font-medium">
              <span>{en ? 'New scene title' : 'Título da nova cena'}</span>
              <Input
                name="title"
                required
                pattern="[^|]+"
                placeholder={en ? 'The secret' : 'O segredo'}
              />
            </label>
          )}
          <ChoiceAvailability value={availability} change={change} en={en} />
          <details>
            <summary className="cursor-pointer font-medium">
              {en ? 'Arrival note (optional)' : 'Nota de chegada (opcional)'}
            </summary>
            <p className="my-2 text-sm text-muted-foreground">
              {en
                ? 'Add a reflection for this choice only. It will appear above the next scene. Markdown is supported.'
                : 'Escreva um aprendizado para quem seguir este caminho. O cartão aparece antes do texto da próxima cena e aceita Markdown.'}
            </p>
            <Textarea
              name="note"
              aria-label={en ? 'Arrival note' : 'Nota de chegada'}
              placeholder={en ? 'What did this choice change?' : 'O que essa escolha mudou?'}
            />
          </details>
          <p className="rounded-lg bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            {en
              ? 'Stay here to offer another choice or open the destination to write what happens next.'
              : 'Fique aqui para criar outra escolha ou abra a cena de destino para escrever a continuação.'}
          </p>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </form>
      </AppDialog>
    </>
  )
}

export function PassageTools(props: Props & { map?: boolean }) {
  const { source, id, edit, select, en, map } = props
  const nodes = sections(source)
  const current = nodes.find((n) => n.id === id)!
  const { confirmation, requestConfirmation } = useStoryConfirmation()
  const [error, warn] = useState('')
  function apply(fn: () => { id: string; source: string }) {
    try {
      const result = fn()
      compile(result.source)
      edit(result.source)
      select(result.id)
      warn('')
    } catch (e) {
      warn(String(e))
    }
  }
  return (
    <div className="space-y-2 text-sm">
      {confirmation}
      <div className="flex flex-wrap gap-2">
        {map && <AddChoice {...props} />}
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            apply(() => newPassage(source, current.title + (en ? ' (copy)' : ' (cópia)'), id))
          }
        >
          {en ? 'Duplicate scene' : 'Duplicar cena'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={current === nodes[0]}
          onClick={() =>
            requestConfirmation({
              title: en ? 'Delete this scene?' : 'Excluir esta cena?',
              description:
                '“' +
                current.title +
                '” · ' +
                (en
                  ? 'Its text and outgoing choices will be removed from this draft.'
                  : 'O texto e as escolhas desta cena serão removidos do rascunho.'),
              confirmLabel: en ? 'Delete scene' : 'Excluir cena',
              destructive: false,
              onConfirm: () =>
                apply(() => ({ source: deletePassage(source, id), id: nodes[0].id })),
            })
          }
        >
          {en ? 'Delete scene' : 'Excluir cena'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {en
          ? 'Copies keep their original destinations. To delete a scene, remove incoming links and make sure another scene opens the book.'
          : 'A cópia mantém os destinos originais. Para excluir uma cena, remova as ligações que levam até ela e garanta que outra abra o livro.'}
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
