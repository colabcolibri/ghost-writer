import { Button } from '@/components'
import { download } from './useNarrative'
export type Suggestion = { source: string; summary: string; revision: string; id: string }
export function Proposal({
  proposal,
  base,
  en,
  stale,
  apply,
  dismiss,
}: {
  proposal: Suggestion
  base: string
  en: boolean
  stale: boolean
  apply: () => void
  dismiss: () => void
}) {
  return (
    <details className="space-y-3 rounded-xl border p-4">
      <summary>
        {en ? 'Coauthor proposal' : 'Proposta do coautor'} · {proposal.summary}
      </summary>
      <Diff base={base} next={proposal.source} en={en} />
      {stale && (
        <p>
          {en ? 'Source differs from the original revision.' : 'A fonte mudou desde a proposta.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={stale} onClick={apply}>
          {en ? 'Try as draft' : 'Testar no rascunho'}
        </Button>
        <Button variant="outline" onClick={() => download('proposta.ghost', proposal.source)}>
          {en ? 'Download' : 'Baixar'}
        </Button>
        <Button variant="ghost" onClick={dismiss}>
          {en ? 'Dismiss' : 'Descartar proposta'}
        </Button>
      </div>
    </details>
  )
}

export function Diff({ base, next, en }: { base: string; next: string; en: boolean }) {
  const a = base.split('\n'),
    b = next.split('\n')
  let start = 0,
    end = 0
  while (start < a.length && a[start] === b[start]) start++
  while (
    end < Math.min(a.length, b.length) - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++
  return (
    <>
      <p>
        {en ? 'Changes from line' : 'Alterações a partir da linha'} {start + 1}
      </p>
      <div className="max-h-96 overflow-auto font-mono text-sm">
        <pre className="whitespace-pre-wrap bg-red-500/10">
          {a
            .slice(start, a.length - end)
            .map((l) => '- ' + l)
            .join('\n')}
        </pre>
        <pre className="whitespace-pre-wrap bg-green-500/10">
          {b
            .slice(start, b.length - end)
            .map((l) => '+ ' + l)
            .join('\n')}
        </pre>
      </div>
    </>
  )
}
