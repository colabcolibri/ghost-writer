import { SceneChanges } from './SceneChanges'
import { Button } from '@/components'
import { download } from './useNarrative'
export type Suggestion = { source: string; summary: string; revision: string; id: string }
export function Proposal({
  editing,
  proposal,
  base,
  en,
  blocked,
  busy,
  error,
  apply,
  tryDraft,
  dismiss,
}: {
  editing: boolean
  proposal: Suggestion
  base: string
  en: boolean
  blocked: string
  busy: boolean
  error: string
  apply: () => void
  tryDraft?: () => void
  dismiss: () => void
}) {
  const same = base === proposal.source
  return (
    <>
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap gap-2 sticky top-0 z-10 py-2 bg-card">
          <Button disabled={busy || !!blocked} onClick={apply}>
            {same
              ? en
                ? 'Mark as applied'
                : 'Marcar como aplicada'
              : en
                ? 'Accept and save'
                : 'Aceitar e salvar'}
          </Button>
          {!same && tryDraft && !blocked && (
            <Button variant="outline" disabled={busy} onClick={tryDraft}>
              {en ? 'Edit before accepting' : 'Editar antes de aceitar'}
            </Button>
          )}
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => download('proposta.ghost', proposal.source)}
          >
            {en ? 'Download' : 'Baixar proposta'}
          </Button>
          <Button disabled={busy || editing} variant="ghost" onClick={dismiss}>
            {en ? 'Decline' : 'Recusar proposta'}
          </Button>
        </div>
        <p className="rounded-lg bg-muted p-3">
          {blocked ||
            (same
              ? en
                ? 'Already saved. This clears the pending proposal.'
                : 'O texto já está salvo. Confirme para encerrar a proposta.'
              : en
                ? 'Accepting saves the entire proposal. Find your previous manuscript in Saved versions.'
                : 'Ao aceitar, você salva a proposta inteira. O texto anterior fica em Versões salvas.')}
        </p>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <p className="whitespace-pre-wrap wrap-anywhere">{proposal.summary}</p>
        {!same && (
          <SceneChanges
            base={base}
            next={proposal.source}
            en={en}
            label={en ? 'Coauthor suggestion' : 'Sugestão do coautor'}
          />
        )}
      </div>
    </>
  )
}
