import { useStoryConfirmation } from './useStoryConfirmation'
import { useState } from 'react'
import { Button } from '@/components'
import type { LocalDraft } from './drafts'
import { Diff } from './Proposal'
import { download } from './useNarrative'
export function DraftRecovery({
  en,
  id,
  drafts,
  base,
  discard,
  resume,
  skip,
}: {
  en: boolean
  id: string
  drafts: LocalDraft[]
  base: { source: string; revision: string }
  discard: (d: LocalDraft) => void
  resume: (d: LocalDraft) => void
  skip: () => void
}) {
  const { requestConfirmation, confirmation } = useStoryConfirmation()
  const [index, show] = useState(0)
  const draft = drafts[index] ?? drafts[0]
  const conflict = draft.revision !== base.revision
  return (
    <section className="space-y-3 rounded-xl border p-4">
      {confirmation}
      <h2 className="font-serif text-xl">
        {en ? 'Local drafts' : 'Rascunhos locais'} · {drafts.length}
      </h2>
      <p className="text-sm text-muted-foreground">
        {en
          ? 'This browser has unsaved changes. Restore to keep writing, or open the saved version and keep the draft for later.'
          : 'Este navegador guardou alterações locais. Recupere o rascunho para continuar escrevendo ou abra a versão salva e mantenha o rascunho para depois.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {drafts.map((d, i) => (
          <Button
            size="sm"
            key={d.key}
            variant={d === draft ? 'default' : 'outline'}
            onClick={() => show(i)}
          >
            #{i + 1} {d.time ? new Date(d.time).toLocaleString(en ? 'en' : 'pt-BR') : ''}
          </Button>
        ))}
      </div>
      {conflict && (
        <p role="alert">
          {en
            ? 'Different revision. Compare before saving.'
            : 'Revisão diferente. Compare com a versão salva antes de substituir o texto.'}
        </p>
      )}
      <Diff base={base.source} next={draft.source} en={en} />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            if (!conflict) return resume(draft)
            requestConfirmation({
              title: en
                ? 'Restore a draft from another version?'
                : 'Recuperar rascunho de outra versão?',
              description: en
                ? 'This opens the draft for editing. Saving it later will replace the current manuscript.'
                : 'O rascunho será aberto para edição. A versão salva só será substituída se você salvar o texto depois.',
              confirmLabel: en ? 'Restore draft' : 'Recuperar rascunho',
              destructive: false,
              onConfirm: () => resume(draft),
            })
          }}
        >
          {en ? 'Restore' : 'Recuperar'}
        </Button>
        <Button variant="outline" onClick={() => download(id + '.ghost', draft.source)}>
          {en ? 'Download' : 'Baixar'}
        </Button>
        <Button variant="outline" onClick={skip}>
          {en ? 'Open saved manuscript' : 'Abrir versão salva'}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            requestConfirmation({
              title: en ? 'Discard this draft?' : 'Descartar este rascunho?',
              description:
                (draft.time
                  ? new Date(draft.time).toLocaleString(en ? 'en' : 'pt-BR') + ' · '
                  : '') +
                (en
                  ? 'Only this local draft will be removed. Your saved manuscript and other drafts will be kept.'
                  : 'Apenas este rascunho local será excluído. A versão salva e os outros rascunhos serão mantidos.'),
              confirmLabel: en ? 'Discard draft' : 'Descartar rascunho',
              onConfirm: () => {
                discard(draft)
                show(0)
              },
            })
          }}
        >
          {en ? 'Discard draft' : 'Descartar rascunho'}
        </Button>
      </div>
    </section>
  )
}
