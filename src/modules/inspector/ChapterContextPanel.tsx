import { useState } from 'react'
import { ArrowUpRight, FileText, Link2, ShieldAlert, X } from 'lucide-react'
import { Button, Input, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { getBookKindLabels, resolveBookKind } from '@/lib/book-kind'
import type { BookMeta } from '@/types/book'
import type { ChapterContext } from './use-chapter-context'

interface Props {
  context: ChapterContext
  book: BookMeta
  onRefs: (refs: string[]) => void
  onKnowledge: () => void
  onThreads: () => void
}

export function ChapterContextPanel({ context, book, onRefs, onKnowledge, onThreads }: Props) {
  const { t } = useI18n()
  const labels = getBookKindLabels(resolveBookKind(book), t)
  const { chapter, threads, facts, issues, direct, inherited, files, loading, unavailable } = context
  const [query, setQuery] = useState('')
  const available = files.filter(file => !direct.includes(file.path))
  const choices = available.filter(file =>
    (file.name + ' ' + file.path).toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="chapter-context space-y-5 p-4 pb-20">
        <h3 className="font-serif text-lg font-semibold">{chapter.title}</h3>
        {issues.length > 0 && <section className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <h4><ShieldAlert className="size-4" />{t('editor.ctxIssuesBadge', { count: issues.length })}</h4>
          {issues.map(issue => <div key={issue.id}><strong>{issue.title}</strong><p>{issue.description}</p></div>)}
        </section>}
        <section>
          <h4>{t('editor.ctxRefsButton')} · {direct.length}</h4>
          {direct.map(path => <div key={path} className="flex items-start gap-2">
            <FileText className="mt-1 size-4 shrink-0" />
            <span className="min-w-0 flex-1">{path}</span>
            <Button size="icon" variant="ghost" className="size-7 shrink-0"
              aria-label={t('editor.ctxUnlink') + ' ' + path}
              onClick={() => onRefs(direct.filter(ref => ref !== path))}><X /></Button>
          </div>)}
          {loading && <p role="status">{t('library.loadingBooks')}</p>}
          {unavailable && <p role="status">{t('editor.ctxUnavailable')}</p>}
          {available.length > 0 && (
            <details>
              <summary className="text-primary cursor-pointer font-medium">{t('editor.ctxAdd')}</summary>
              <Input type="search" className="my-2" value={query} onChange={event => setQuery(event.target.value)}
                placeholder={t('editor.ctxFind')} aria-label={t('editor.ctxFind')} />
              {!choices.length && <p>{t('editor.ctxNoMatches')}</p>}
              {choices.map(file => <button key={file.scope + file.path} type="button" className="hover:bg-muted flex w-full cursor-pointer items-start gap-2 rounded-lg p-2 text-left"
                onClick={() => { onRefs([...direct, file.path]); setQuery('') }}>
                <Link2 className="mt-1 size-4 shrink-0" /><span className="min-w-0">{file.path}
                  {file.scope === 'collection' && <small className="text-muted-foreground block">{t('inspector.collectionBadge')}</small>}
                </span>
              </button>)}
            </details>
          )}
          {inherited.length > 0 && <div>
            <strong>{t('editor.ctxInherited')}</strong>
            {inherited.map(path => <p key={path}>{path}</p>)}
          </div>}
          <button type="button" className="text-primary inline-flex cursor-pointer items-center gap-1" onClick={onKnowledge}>
            {t('knowledge.tabLabel')}<ArrowUpRight className="size-4" />
          </button>
        </section>
        {facts.length > 0 && <section>
          <h4>{labels.canonTitle} · {facts.length}</h4>
          {facts.map(fact => <div key={fact.id}>
            <strong>{fact.statement}</strong>{fact.notes && <p>{fact.notes}</p>}{fact.sourceRef && <p>{fact.sourceRef}</p>}
          </div>)}
        </section>}
        {threads.length > 0 && <section>
          <h4>{labels.threadsTab} · {threads.length}</h4>
          {threads.map(thread => <div key={thread.id}><strong>{thread.title}</strong>
            {thread.beats.filter(beat => beat.chapterId === chapter.id).map(beat => <p key={beat.id}>{beat.summary}</p>)}
          </div>)}
        </section>}
        <Button size="sm" variant="outline" className="max-w-full whitespace-normal" onClick={onThreads}>{labels.threadsNav}<ArrowUpRight /></Button>
      </div>
    </ScrollArea>
  )
}
