import { CircleAlert, Loader2 } from 'lucide-react'
import { Button } from '@/components'
import type { Recovery } from '@/lib/agent-run'

const labels: Record<Recovery, [string, string]> = {
  reconnecting: ['Reconectando à mesma execução…', 'Reconnecting to the same run…'],
  interrupted: [
    'A execução foi interrompida. Confira o que já mudou antes de continuar.',
    'The run was interrupted. Check what changed before continuing.',
  ],
  missing: [
    'A resposta não está disponível. O servidor pode ter reiniciado ou o registro expirou. Confira o trabalho salvo antes de repetir o pedido.',
    'The response is unavailable. The server may have restarted or the record expired. Check saved work before repeating the request.',
  ],
  offline: [
    'Não foi possível reconectar. A execução pode continuar no servidor. Verifique a resposta antes de repetir o pedido.',
    'Could not reconnect. The run may still be active. Check for a response before repeating the request.',
  ],
  stopped: [
    'Acompanhamento encerrado. Alterações já feitas podem estar salvas.',
    'Tracking stopped. Changes may already be saved.',
  ],
  empty: [
    'O agente terminou sem enviar texto ou registrar operações.',
    'The agent finished without sending text or reporting operations.',
  ],
}

export function RunNotice({
  reason,
  en,
  retry,
  prepare,
}: {
  reason: Recovery
  en: boolean
  retry?: () => void
  prepare?: () => void
}) {
  const waiting = reason === 'reconnecting'
  return (
    <div role="status" className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
      {waiting ? (
        <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />
      ) : (
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" />
      )}
      <div className="space-y-2">
        <p>{labels[reason][en ? 1 : 0]}</p>
        {retry && (
          <Button variant="outline" size="sm" onClick={retry}>
            {en ? 'Check response' : 'Verificar resposta'}
          </Button>
        )}
        {prepare && (
          <Button variant="outline" size="sm" onClick={prepare}>
            {en ? 'Prepare follow-up' : 'Preparar retomada'}
          </Button>
        )}
      </div>
    </div>
  )
}
