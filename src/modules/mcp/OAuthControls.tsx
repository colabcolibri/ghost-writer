import { useEffect, useRef, useState } from 'react'
import { ExternalLink, KeyRound } from 'lucide-react'
import { AppConfirmDialog, Button } from '@/components'
import { useI18n } from '@/i18n'
import type { connectionsApi } from '@/lib/mcp-connections'
import type { ConnectionView } from '@/types/mcp-connections'

type Props = {
  api: ReturnType<typeof connectionsApi>
  item: ConnectionView
  busy: boolean
  reload: () => void
  clearError: () => void
}

export function OAuthControls({ api, item, busy, reload, clearError }: Props) {
  const en = useI18n().locale === 'en'
  const [confirm, ask] = useState<'login' | 'disconnect'>()
  const [error, warn] = useState('')
  const [loading, setLoading] = useState(false)
  const [link, setLink] = useState('')
  const channel = useRef<BroadcastChannel | null>(null)
  useEffect(() => () => channel.current?.close(), [])
  const disconnect = confirm === 'disconnect'
  const login = item.oauthConnected
    ? en
      ? 'Reconnect with OAuth'
      : 'Reconectar com OAuth'
    : en
      ? 'Connect with OAuth'
      : 'Conectar com OAuth'
  const forget = en ? 'Disconnect OAuth' : 'Desconectar OAuth'
  async function proceed() {
    ask(undefined)
    clearError()
    warn('')
    setLink('')
    setLoading(true)
    channel.current?.close()
    const popup = disconnect ? null : window.open('about:blank', '_blank')
    if (popup) popup.opener = null
    try {
      if (disconnect) {
        await api.disconnect(item)
        reload()
        return
      }
      const { state, authorizationUrl } = await api.login(item)
      const events = new BroadcastChannel('writer-mcp-' + state)
      channel.current = events
      events.onmessage = ({ data }) => {
        events.close()
        setLink('')
        if (data === true) reload()
        else
          warn(
            en
              ? 'Login canceled or expired. Try again.'
              : 'Login cancelado ou expirado. Tente novamente.',
          )
      }
      setLink(authorizationUrl)
      popup?.location.replace(authorizationUrl)
    } catch (e) {
      popup?.close()
      warn(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="space-y-2 border-b pb-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy || loading}
          onClick={() => ask('login')}
        >
          <KeyRound />
          {loading ? (en ? 'Please wait…' : 'Aguarde…') : login}
        </Button>
        {item.oauthConnected && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy || loading}
            onClick={() => ask('disconnect')}
          >
            {forget}
          </Button>
        )}
      </div>
      {link ? (
        <p role="status" className="text-xs">
          {en ? 'Finish signing in in the other tab. ' : 'Conclua o login na outra aba. '}
          <a
            className="inline-flex items-center gap-1 underline"
            href={link}
            target="_blank"
            rel="noopener noreferrer"
          >
            {en ? 'Open login' : 'Abrir login'} <ExternalLink className="size-3" />
          </a>
        </p>
      ) : (
        item.oauthConnected &&
        !item.tested && (
          <p role="status" className="text-xs">
            {en
              ? 'Signed in. Test the connection and choose tools.'
              : 'Login concluído. Teste a conexão e escolha as ferramentas.'}
          </p>
        )
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {confirm && (
        <AppConfirmDialog
          open
          onOpenChange={(v) => {
            if (!v) ask(undefined)
          }}
          destructive={disconnect}
          title={disconnect ? forget : login}
          description={
            disconnect
              ? en
                ? 'Remove local tokens and tool permissions for this connection. Revoke remote access in the service itself.'
                : 'Apaga os tokens locais e as permissões desta conexão. Para revogar o acesso no serviço, use as configurações dele.'
              : en
                ? 'Check this address. Writer will register a client and open the service in another tab. Signing in replaces Authorization and clears tool permissions.'
                : 'Confira o endereço. O Writer vai registrar um cliente e abrir o serviço em outra aba. Concluir o login substitui o cabeçalho Authorization e limpa as permissões das ferramentas.'
          }
          confirmLabel={disconnect ? forget : en ? 'Open login' : 'Abrir login'}
          onConfirm={proceed}
        >
          <p className="break-all font-mono text-xs">{item.url}</p>
        </AppConfirmDialog>
      )}
    </div>
  )
}
