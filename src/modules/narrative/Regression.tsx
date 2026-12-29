import { useEffect, useState } from 'react'
import { Button } from '@/components'
import type { compareRevisions, simulate } from '../../../narrative/regression'

type Analysis = {
  result?: ReturnType<typeof simulate>
  comparison?: ReturnType<typeof compareRevisions>
  error?: string
}
export function Regression({
  base,
  source,
  en,
  seed,
  run,
}: {
  base: string
  source: string
  en: boolean
  seed: number
  run: (path: number[], seed: number) => void
}) {
  const [{ result, comparison, error }, set] = useState<Analysis>({})
  useEffect(() => {
    const worker = new Worker(new URL('./regression.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = ({ data }) => {
      set(data)
      worker.terminate()
    }
    worker.onerror = (e) => set({ error: e.message })
    worker.postMessage({ source, base, seed })
    return () => worker.terminate()
  }, [base, source, seed])
  const labels: Record<string, string> = {
    first: 'Primeira',
    last: 'Última',
    random: 'Aleatória',
    explore: 'Exploração',
    end: 'Final',
    blocked: 'Bloqueio',
    limit: 'Limite',
  }
  return (
    <div className="space-y-3 rounded-xl border p-4">
      <h3 className="font-semibold">{en ? 'Simulation · 24 seeds' : 'Simulação · 24 sementes'}</h3>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>
            {result.scenes} {en ? 'passages' : 'passagens'} · {result.choices}{' '}
            {en ? 'choices' : 'escolhas'}
          </p>
          <details>
            <summary>{en ? 'Replay runs' : 'Reproduzir partidas'}</summary>
            <div className="grid gap-1 md:grid-cols-2">
              {result.runs.map((r) => (
                <Button variant="outline" key={r.seed} onClick={() => run(r.path, r.seed)}>
                  {en ? r.profile : labels[r.profile]} · {r.at} · {en ? r.result : labels[r.result]}{' '}
                  ▶
                </Button>
              ))}
            </div>
          </details>
        </>
      )}
      {comparison && (
        <div>
          <h3>{en ? 'Compared with saved source' : 'Comparação com a fonte salva'}</h3>
          <p>
            {en ? 'Changed passages' : 'Passagens alteradas'} ·{' '}
            {comparison.changes.join(', ') || '—'}
          </p>
          {comparison.truncated && <p>{en ? 'Partial search' : 'Busca parcial'}</p>}
          {comparison.routes.map((r) => (
            <p key={r.id}>
              {r.id} · {r.broken ? (en ? 'Route changed' : 'Rota alterada') : r.vars.join(', ')}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
