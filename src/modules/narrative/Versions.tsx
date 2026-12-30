import { AppDialog, Button } from '@/components'
import { History } from './History'
import { DraftRecovery } from './DraftRecovery'
import { Proposal } from './Proposal'
import type { useNarrative } from './useNarrative'
import type { useStoryConfirmation } from './useStoryConfirmation'

export type VersionPage = 'history' | 'recovery' | 'proposal'
type Props = {
  id: string
  en: boolean
  page: VersionPage
  navigate: (page: VersionPage) => void
  close: () => void
  session: ReturnType<typeof useNarrative>
  pendingReview: boolean
  writing: () => void
  loadDraft: (text: string, proposalId?: string) => void
  requestConfirmation: ReturnType<typeof useStoryConfirmation>['requestConfirmation']
}
export function Versions({
  id,
  en,
  page,
  navigate,
  close,
  session,
  pendingReview,
  writing,
  loadDraft,
  requestConfirmation,
}: Props) {
  const {
    file,
    source,
    url,
    drafts,
    proposal,
    discard,
    resume,
    busy,
    error,
    accept,
    review,
    editingProposal,
  } = session
  if (!file) return null
  const dirty = source !== file.source
  const blocked = busy || dirty || pendingReview
  const pages = [
    ['history', en ? 'Saved versions' : 'Versões salvas'],
    ['proposal', en ? 'Coauthor proposal' : 'Proposta do coautor'],
    ['recovery', en ? 'Local copies' : 'Cópias locais'],
  ] as const
  return (
    <AppDialog
      open
      onOpenChange={(v) => {
        if (!v && !busy) close()
      }}
      title={en ? 'Manuscript versions' : 'Versões do manuscrito'}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-1 border-b pb-3">
          {pages.map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              disabled={busy}
              aria-pressed={page === key}
              variant={page === key ? 'secondary' : 'ghost'}
              onClick={() => navigate(key)}
            >
              {label}
              {key === 'recovery' && drafts.length > 0
                ? ' · ' + drafts.length
                : key === 'proposal' && proposal
                  ? ' · 1'
                  : ''}
            </Button>
          ))}
        </div>
        {page === 'history' && (
          <History
            {...{ url, en, blocked }}
            source={file.source}
            restore={(text) => {
              close()
              loadDraft(text)
            }}
          />
        )}
        {page === 'recovery' && !drafts.length && (
          <p className="text-sm">
            {en
              ? 'No other unsaved work on this browser.'
              : 'Nenhuma outra edição pendente neste navegador.'}
          </p>
        )}
        {page === 'proposal' && !proposal && (
          <div className="space-y-3 text-sm">
            <p>
              {en
                ? 'No proposal awaiting approval. Ask the coauthor to suggest a rewrite. A conversation or simulation alone does not create a proposal.'
                : 'Nenhuma proposta para revisar. Peça ao coautor que proponha uma mudança. Conversas e simulações ficam no chat.'}
            </p>
            <Button size="sm" variant="outline" onClick={() => review()}>
              {en ? 'Refresh' : 'Atualizar'}
            </Button>
            {error && <p role="status">{error}</p>}
          </div>
        )}
        {page === 'recovery' && drafts.length > 0 && (
          <DraftRecovery
            {...{ en, id, drafts, base: file, discard }}
            blocked={busy || dirty || pendingReview}
            close={() => close()}
            resume={(d) => {
              resume(d)
              close()
              writing()
            }}
          />
        )}
        {proposal && page === 'proposal' && (
          <Proposal
            editing={editingProposal}
            proposal={proposal}
            en={en}
            base={file.source}
            busy={busy}
            error={error}
            blocked={
              editingProposal
                ? en
                  ? 'Finish editing the proposal in the editor.'
                  : 'Conclua os ajustes da proposta no editor.'
                : pendingReview
                  ? en
                    ? 'Save your review first.'
                    : 'Salve a revisão antes de aceitar.'
                  : dirty && source !== proposal.source
                    ? en
                      ? 'Your draft has changes. Save it or undo your changes before comparing.'
                      : 'Há alterações no rascunho. Salve ou desfaça as edições antes de comparar com o texto salvo.'
                    : file.source !== proposal.source && proposal.revision !== file.revision
                      ? en
                        ? 'The book changed. Compare changes and request an updated proposal.'
                        : 'O livro mudou desde a proposta. Compare as cenas e baixe o que quiser manter. Recuse a proposta antiga para pedir outra sobre a versão atual.'
                      : ''
            }
            tryDraft={
              dirty
                ? undefined
                : () => {
                    close()
                    loadDraft(proposal.source, proposal.id)
                  }
            }
            apply={async () => {
              if (await accept()) {
                close()
                writing()
              }
            }}
            dismiss={() => {
              if (editingProposal) return
              close()
              requestConfirmation({
                title: en ? 'Discard this proposal?' : 'Descartar esta proposta?',
                description: en
                  ? 'The coauthor proposal will be deleted. Your manuscript stays unchanged.'
                  : 'A proposta do coautor será excluída. O manuscrito será mantido.',
                confirmLabel: en ? 'Discard proposal' : 'Descartar proposta',
                onConfirm: async () => {
                  await review(true)
                },
              })
            }}
          />
        )}
      </div>
    </AppDialog>
  )
}
