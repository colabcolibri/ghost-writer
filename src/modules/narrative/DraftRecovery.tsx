import { useState } from 'react'
import { Button, AppSelect } from '@/components'
import { useStoryConfirmation } from './useStoryConfirmation'
import type { LocalDraft } from './drafts'
import { SceneChanges } from './SceneChanges'
import { download } from './useNarrative'

type Props = {
  en: boolean
  id: string
  drafts: LocalDraft[]
  base: { source: string; revision: string }
  blocked: boolean
  discard: (d: LocalDraft) => void
  resume: (d: LocalDraft) => void
  close: () => void
}

export function DraftRecovery({ en, id, drafts, base, blocked, discard, resume, close }: Props) {
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const [selected, select] = useState('')
  const draft = drafts.find((d) => d.key === selected) ?? drafts[0]
  const when = (d: LocalDraft) =>
    d.time ? new Date(d.time).toLocaleString(en ? 'en' : 'pt-BR') : en ? 'Unknown date' : 'Sem data'
  const conflict = draft.revision !== base.revision
  return (
    <>
      {confirmation}
      <div className="space-y-4 text-sm">
        {drafts.length > 1 ? (
          <AppSelect
            ariaLabel={en ? 'Choose copy' : 'Escolher cópia'}
            value={draft.key}
            onValueChange={select}
            options={drafts.map((d, i) => ({
              value: d.key,
              label: when(d) + ' · ' + (i + 1) + '/' + drafts.length,
            }))}
          />
        ) : (
          <p className="text-muted-foreground">{when(draft)}</p>
        )}
        <p>
          {en
            ? 'This browser kept a copy while you wrote. You can open it in the editor. Your book changes only when you save.'
            : 'Enquanto você escrevia, o navegador guardou esta cópia. Você pode abri-la no editor. O livro só muda quando você salva.'}
        </p>
        {conflict && (
          <p className="rounded-lg p-3 bg-muted">
            {en
              ? 'This copy started from a different version. Check for newer writing in the saved book.'
              : 'Esta cópia partiu de outra versão. Confira se o livro salvo tem trechos mais recentes.'}
          </p>
        )}
        {blocked && (
          <p role="status">
            {en
              ? 'Finish your current edits before opening a copy.'
              : 'Conclua a edição atual antes de abrir outra cópia.'}
          </p>
        )}
        <SceneChanges
          key={draft.key}
          base={base.source}
          next={draft.source}
          en={en}
          label={en ? 'Browser copy' : 'Cópia deste navegador'}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={blocked}
            onClick={() => {
              if (!conflict) return resume(draft)
              requestConfirmation({
                title: en ? 'Open a different version?' : 'Abrir outra versão?',
                description: en
                  ? 'Saving later will replace the entire book, including scenes you have not changed.'
                  : 'Se você salvar depois, o texto desta cópia substituirá o livro inteiro, inclusive as cenas que você não editou.',
                confirmLabel: en ? 'Open copy' : 'Abrir cópia',
                destructive: false,
                onConfirm: () => resume(draft),
              })
            }}
          >
            {en ? 'Continue editing' : 'Continuar escrevendo'}
          </Button>
          <Button variant="outline" onClick={close}>
            {en ? 'Close' : 'Fechar'}
          </Button>
          <Button variant="ghost" onClick={() => download(id + '.ghost', draft.source)}>
            {en ? 'Download copy' : 'Baixar cópia'}
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              requestConfirmation({
                title: en ? 'Delete this copy?' : 'Excluir esta cópia?',
                description:
                  when(draft) +
                  (en
                    ? ' · The saved book and other copies will stay intact.'
                    : ' · O livro salvo e as outras cópias serão mantidos.'),
                confirmLabel: en ? 'Delete copy' : 'Excluir cópia',
                destructive: true,
                onConfirm: () => {
                  discard(draft)
                  if (drafts.length === 1) close()
                },
              })
            }
          >
            {en ? 'Delete copy' : 'Excluir cópia'}
          </Button>
        </div>
      </div>
    </>
  )
}
