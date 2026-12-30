import { useState } from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Button, AppDialog } from '@/components'
import type { ContextReceipt } from '@/lib/context-evidence'

export function ContextSources({ receipt, en }: { receipt?: ContextReceipt; en: boolean }) {
  const [open, show] = useState(false)
  if (!receipt) return null
  if (receipt.status === 'paused')
    return (
      <p className="text-muted-foreground text-xs">
        {en ? 'Book context paused' : 'Contexto da obra pausado'}
      </p>
    )
  const { items, focus, terms, notes, research, skill, status } = receipt
  const editorial = receipt.editorial ?? []
  const count = items.length + editorial.length + (notes?.length ?? 0) + (research?.length ?? 0)
  const title = en ? 'Context for this request' : 'Contexto deste pedido'
  const kinds = en
    ? {
        canon: 'Established fact',
        event: 'Story event',
        scene: 'Scene',
        chapter: 'Chapter',
        concept: 'Concept',
        character: 'Character',
        research: 'Research',
        knowledge: 'Material',
        author: 'Earlier request',
      }
    : {
        canon: 'Fato confirmado',
        event: 'Acontecimento',
        scene: 'Cena',
        chapter: 'Capítulo',
        concept: 'Conceito',
        character: 'Personagem',
        research: 'Pesquisa',
        knowledge: 'Material',
        author: 'Pedido anterior',
      }
  const methods = en
    ? { literal: 'Text match', semantic: 'Possible semantic match', selected: 'Your selection' }
    : { literal: 'Busca textual', semantic: 'Possível relação de sentido', selected: 'Sua seleção' }
  const warning =
    status === 'partial'
      ? en
        ? 'Partial search'
        : 'Busca parcial'
      : status === 'unavailable'
        ? en
          ? 'Search unavailable'
          : 'Busca indisponível'
        : undefined
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="h-auto max-w-full justify-start gap-1 px-0 text-xs text-muted-foreground whitespace-normal"
        onClick={() => show(true)}
      >
        <BookOpen className="size-3.5" />
        {en ? 'Sources' : 'Fontes'} ·{' '}
        {warning ?? (count || (en ? 'No matches' : 'Sem correspondências'))}
        <ChevronRight className="size-3.5" />
      </Button>
      {open && (
        <AppDialog open onOpenChange={show} title={title} maxWidthClass="max-w-xl">
          <div className="space-y-5 pb-4 text-sm break-words">
            <p className="text-muted-foreground">
              {en
                ? 'The Writer prepared these excerpts before the response. See tool activity for subsequent lookups.'
                : 'O Writer reuniu estes trechos antes da resposta. As consultas posteriores aparecem nas operações do coautor.'}
            </p>
            {(focus || skill) && (
              <p className="border-l-2 border-primary pl-3">
                {[focus, skill && '/skill ' + skill].filter(Boolean).join(' · ')}
              </p>
            )}
            {warning && (
              <p role="status">
                {warning}.{' '}
                {en ? 'Some sources could not be included.' : 'Algumas fontes ficaram de fora.'}
              </p>
            )}
            {!!terms.length && (
              <p className="text-xs text-muted-foreground">
                {en ? 'Search terms' : 'Termos da busca'} · {terms.join(' · ')}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {receipt.model
                ? (en ? 'Local semantic model' : 'Modelo semântico local') + ' · ' + receipt.model
                : en
                  ? 'Text search only'
                  : 'Somente busca textual'}
            </p>
            {!count && (
              <p>
                {en
                  ? 'No excerpts matched. Quote text or choose a section to narrow the request.'
                  : 'Nenhum trecho encontrado. Cite um trecho ou selecione uma parte da obra no chat.'}
              </p>
            )}
            {editorial.map((note) => (
              <section
                key={JSON.stringify([note.scope, note.kind, note.id])}
                className="space-y-2 border-t pt-4"
              >
                <h3 className="text-sm font-medium">
                  {note.kind === 'canon'
                    ? kinds.canon
                    : note.kind === 'thread'
                      ? en
                        ? 'Story thread'
                        : 'Fio narrativo'
                      : note.kind === 'intentional'
                        ? en
                          ? 'Intentional choice'
                          : 'Decisão intencional'
                        : en
                          ? 'Open issue'
                          : 'Alerta em aberto'}{' '}
                  ·{' '}
                  {note.scope === 'collection'
                    ? en
                      ? 'Collection'
                      : 'Coleção'
                    : en
                      ? 'Book'
                      : 'Livro'}
                </h3>
                <p>{note.text}</p>
                <p className="text-xs text-muted-foreground">{note.id}</p>
              </section>
            ))}
            {items.map((item) => (
              <section key={item.id} className="space-y-2 border-t pt-4">
                <p className="text-xs text-muted-foreground">
                  {kinds[item.kind]} · {methods[item.method]}
                  {item.scope === 'collection' && (en ? ' · Collection' : ' · Coleção')}
                </p>
                <h3 className="font-semibold">{item.title}</h3>
                <blockquote className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 font-serif leading-relaxed">
                  {item.method === 'literal'
                    ? item.snippet
                        .split(/(\*\*[^*]+\*\*)/g)
                        .map((part, i) =>
                          i % 2 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
                        )
                    : item.snippet}
                </blockquote>
                {item.kind !== 'author' && (
                  <p className="text-muted-foreground text-xs">{item.id}</p>
                )}
              </section>
            ))}
            {[
              { title: en ? 'Editorial notes' : 'Memória editorial', lines: notes },
              { title: en ? 'Related research' : 'Pesquisas relacionadas', lines: research },
            ].map((group) =>
              group.lines?.length ? (
                <section className="border-t pt-4" key={group.title}>
                  <h3 className="font-semibold">{group.title}</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    {group.lines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )}
          </div>
        </AppDialog>
      )}
    </>
  )
}
