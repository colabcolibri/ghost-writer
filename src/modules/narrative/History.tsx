import { useEffect, useState } from 'react'
import { Button } from '@/components'
import { Diff } from './Proposal'
import { download } from './useNarrative'
import type { Snapshot } from '../../../narrative/index'

export function History({
  url,
  source,
  restore,
  en,
}: {
  url: string
  source: string
  restore: (text: string) => void
  en: boolean
}) {
  const [rows, list] = useState<Snapshot[]>()
  const [preview, show] = useState<{ source: string; revision: string }>()
  const [error, warn] = useState('')
  const [loading, busy] = useState(false)
  async function read(revision = '') {
    busy(true)
    warn('')
    show(undefined)
    try {
      const res = await fetch(url + '?history=' + revision)
      const data = await res.json()
      if (!res.ok) throw Error(data.error)
      if (revision) show({ source: data.source, revision })
      else list(data.versions)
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
      <p>
        {en
          ? 'Previous manuscripts only. Compare with the current draft. Save explicitly to replace the manuscript.'
          : 'Compare o manuscrito anterior com o rascunho atual. Restaurar muda só o rascunho. Salve para substituir a versão atual. Mídias e notas ficam à parte.'}
      </p>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">{en ? 'Loading…' : 'Carregando…'}</p>}
      {rows?.length === 0 && (en ? 'No previous versions.' : 'Nenhuma versão anterior.')}
      <div className="flex max-h-40 flex-wrap gap-2 overflow-auto">
        {rows?.map((r) => (
          <Button
            size="sm"
            variant={r.revision === preview?.revision ? 'default' : 'outline'}
            key={r.revision}
            disabled={loading}
            onClick={() => read(r.revision)}
          >
            {new Date(r.time).toLocaleString(en ? 'en' : 'pt-BR')} · {r.revision.slice(0, 8)}
          </Button>
        ))}
      </div>
      {preview && (
        <>
          {preview.source === source ? (
            en ? (
              'Identical text'
            ) : (
              'Texto idêntico'
            )
          ) : (
            <Diff base={source} next={preview.source} en={en} />
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={source === preview.source} onClick={() => restore(preview.source)}>
              {en ? 'Restore as draft' : 'Restaurar como rascunho'}
            </Button>
            <Button
              variant="outline"
              onClick={() => download(preview.revision.slice(0, 8) + '.ghost', preview.source)}
            >
              {en ? 'Download version' : 'Baixar versão'}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
