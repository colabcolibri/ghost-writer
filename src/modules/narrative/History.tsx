import { useEffect, useState } from 'react'
import type { BookHistoryEntry } from '@ghost/engine'
import { GitCommitHorizontal } from 'lucide-react'
import { Button } from '@/components'
import { SceneChanges } from './SceneChanges'
import { download } from './useNarrative'
import type { Snapshot } from '../../../narrative/index'

export function History({
  blocked,
  url,
  source,
  restore,
  en,
}: {
  blocked: boolean
  url: string
  source: string
  restore: (text: string) => void
  en: boolean
}) {
  const [rows, list] = useState<Snapshot[]>()
  const [commits, history] = useState<BookHistoryEntry[]>([])
  const [count, limit] = useState(5)
  const [unavailable, missing] = useState({ git: false, backups: false })
  const [preview, show] = useState<{ source: string; revision: string }>()
  const [error, warn] = useState('')
  const [loading, busy] = useState(false)
  async function read(revision = '', git = false) {
    busy(true)
    warn('')
    show(undefined)
    try {
      const res = await fetch(url + (git ? '?commit=' : '?history=') + revision)
      const data = await res.json()
      if (!res.ok) throw Error(data.error)
      if (revision) show({ source: data.source, revision })
      else {
        list(data.versions)
        history(data.git ?? [])
        missing({ git: data.gitUnavailable, backups: data.backupsUnavailable })
      }
    } catch (e) {
      warn(String(e))
    } finally {
      busy(false)
    }
  }
  useEffect(() => {
    void read()
  }, [url])
  return (
    <div className="space-y-3 pb-4 text-sm">
      <div className="flex items-center gap-2 font-semibold">
        <GitCommitHorizontal className="size-5" />
        {en ? 'Manuscript Git history' : 'Histórico Git do manuscrito'}
      </div>
      <p className="text-muted-foreground">
        {en
          ? 'Compare a commit with the saved text. Open it as a draft and save to create a new version. Other volumes stay unchanged.'
          : 'Compare um registro com o texto salvo. Abra como rascunho e salve para criar uma nova versão. Os outros volumes ficam intactos.'}
      </p>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">{en ? 'Loading…' : 'Carregando…'}</p>}
      {unavailable.git ? (
        <p role="alert">
          {en
            ? 'Git unavailable. Check the backups below.'
            : 'Git indisponível. Confira as cópias de segurança abaixo.'}
        </p>
      ) : rows && !commits.length ? (
        <p>
          {en
            ? 'No commits for this manuscript yet.'
            : 'Ainda não há registros Git para este manuscrito.'}
        </p>
      ) : null}
      <div className="divide-y rounded-xl border empty:hidden">
        {commits.slice(0, count).map((entry, i) => (
          <button
            type="button"
            className="grid gap-1 w-full text-left px-4 py-3 hover:bg-muted/50 aria-pressed:bg-muted cursor-pointer disabled:cursor-wait"
            key={entry.hash}
            disabled={loading}
            aria-pressed={preview?.revision === entry.hash}
            onClick={() => read(entry.hash, true)}
          >
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <code>{entry.shortHash}</code>
              {new Date(entry.date).toLocaleString(en ? 'en' : 'pt-BR')}
              {i === 0 && <strong>{en ? 'Latest commit' : 'Último registro'}</strong>}
            </span>
            <span className="font-medium wrap-anywhere">{entry.message}</span>
          </button>
        ))}
      </div>
      {commits.length > count && (
        <Button size="sm" variant="ghost" onClick={() => limit(count + 10)}>
          {en ? 'Show older commits' : 'Ver registros anteriores'}
        </Button>
      )}
      {unavailable.backups && (
        <p role="alert">{en ? 'Backups unavailable' : 'Cópias de segurança indisponíveis'}</p>
      )}
      {!!rows?.length && (
        <details open={!commits.length || undefined}>
          <summary className="cursor-pointer font-medium">
            {en ? 'Safety copies before saving' : 'Cópias de segurança antes de salvar'} ·{' '}
            {rows.length}
          </summary>
          <p className="my-2 text-muted-foreground">
            {en
              ? 'Earlier text kept independently of Git. Dates refer to the time of replacement.'
              : 'Textos anteriores guardados separadamente do Git. A data indica quando cada texto foi substituído.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {rows.map((r) => (
              <Button
                size="sm"
                key={r.revision}
                variant={preview?.revision === r.revision ? 'default' : 'outline'}
                disabled={loading}
                onClick={() => read(r.revision)}
              >
                {new Date(r.time).toLocaleString(en ? 'en' : 'pt-BR')}
              </Button>
            ))}
          </div>
        </details>
      )}
      {preview && (
        <div className="space-y-3" aria-live="polite">
          <h3 className="font-semibold">
            {en ? 'Comparison with saved text' : 'Comparação com o texto salvo'} ·{' '}
            {preview.revision.slice(0, 8)}
          </h3>
          {preview.source === source ? (
            en ? (
              'Identical text'
            ) : (
              'Texto idêntico'
            )
          ) : (
            <SceneChanges
              base={source}
              next={preview.source}
              en={en}
              label={en ? 'Earlier version' : 'Versão anterior'}
            />
          )}
          {blocked && (
            <p role="status">
              {en
                ? 'Finish your current edits before opening a version.'
                : 'Conclua a edição atual antes de abrir outra versão.'}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={blocked || source === preview.source}
              onClick={() => restore(preview.source)}
            >
              {en ? 'Open as draft' : 'Abrir como rascunho'}
            </Button>
            <Button
              variant="outline"
              onClick={() => download(preview.revision.slice(0, 8) + '.ghost', preview.source)}
            >
              {en ? 'Download version' : 'Baixar versão'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
