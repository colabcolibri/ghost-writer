import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Plug, Terminal, Globe, Loader2 } from 'lucide-react'
import { AppConfirmDialog, AppDialog, Badge, Button, Switch, Input } from '@/components'
import { useI18n } from '@/i18n'
import { connectionsApi } from '@/lib/mcp-connections'
import type { ConnectionList, ConnectionView } from '@/types/mcp-connections'
import { OAuthControls } from './OAuthControls'
import { ConnectionForm } from './ConnectionForm'

function target(item: ConnectionView) {
  return item.transport === 'http' ? item.url : JSON.stringify([item.command, ...(item.args ?? [])])
}
function Permissions({
  item,
  busy,
  apply,
}: {
  item: ConnectionView
  busy: boolean
  apply: (names: string[]) => void
}) {
  const en = useI18n().locale === 'en'
  const [selected, select] = useState(item.allowed)
  const [filter, search] = useState('')
  const matches = item.tools.filter((t) =>
    (t.name + ' ' + t.description).toLowerCase().includes(filter.toLowerCase()),
  )
  return (
    <div className="space-y-3 border-t pt-3">
      <p>
        {en
          ? 'The coauthor and its subtasks may send data and perform actions with the tools you allow. Only grant trusted tools.'
          : 'O coautor e seus subagentes poderão enviar dados e executar ações com as ferramentas liberadas. Autorize apenas as que você conhece.'}
      </p>
      {item.tools.length > 8 && (
        <Input
          placeholder={en ? 'Find a tool' : 'Buscar ferramenta'}
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {matches.slice(0, 40).map((t) => (
        <div key={t.name} className="flex items-start gap-3">
          <Switch
            aria-label={t.name}
            checked={selected.includes(t.name)}
            onCheckedChange={(v) =>
              select(v ? [...selected, t.name] : selected.filter((n) => n !== t.name))
            }
          />
          <div className="min-w-0 break-words">
            <p className="break-all font-mono text-xs font-medium">{t.name}</p>
            <p className="text-xs text-muted-foreground">{t.description}</p>
            {!t.readOnly && (
              <p className="text-xs font-medium">{en ? 'May modify data' : 'Pode alterar dados'}</p>
            )}
          </div>
        </div>
      ))}
      {matches.length > 40 && (
        <p>{en ? 'Refine your search to see more.' : 'Refine a busca para ver mais.'}</p>
      )}
      <Button type="button" disabled={busy} size="sm" onClick={() => apply(selected)}>
        {en ? 'Save permissions' : 'Salvar permissões'} · {selected.length}
      </Button>
    </div>
  )
}

type Confirm = { item: ConnectionView; action: 'remove' | 'test' }
export function Connections({ bookId }: { bookId?: string }) {
  const en = useI18n().locale === 'en'
  const api = useMemo(() => connectionsApi(bookId), [bookId])
  const [data, show] = useState<ConnectionList>()
  const [error, warn] = useState('')
  const [errorId, setErrorId] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [form, edit] = useState<ConnectionView | 'new'>()
  const [expanded, expand] = useState<string>()
  const [confirm, ask] = useState<Confirm>()
  useEffect(() => {
    let active = true
    show(undefined)
    edit(undefined)
    ask(undefined)
    api
      .list()
      .then((d) => {
        if (active) show(d)
      })
      .catch((e) => {
        if (active) warn(e.message)
      })
    return () => {
      active = false
    }
  }, [api])
  async function run(task?: () => Promise<unknown>, openId?: string) {
    setErrorId(openId)
    setBusy(true)
    warn('')
    try {
      await task?.()
      const result = await api.list()
      show(result)
      edit(undefined)
      expand(openId)
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const removing = confirm?.action === 'remove'
  const local = confirm?.item.transport === 'stdio'
  const current = form === 'new' ? undefined : form
  const refresh = en ? 'Refresh connections' : 'Atualizar conexões'
  return (
    <section className="min-w-0 space-y-4 pb-2 text-sm">
      {data && form ? (
        <ConnectionForm
          context={data}
          busy={busy}
          item={current}
          cancel={() => {
            edit(undefined)
            warn('')
          }}
          save={(draft, credentials) => run(() => api.save(draft, credentials, current))}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl">
                {en ? 'External servers' : 'Servidores externos'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {bookId
                  ? en
                    ? 'Available to this book'
                    : 'Disponíveis para esta obra'
                  : en
                    ? 'All connections in this library'
                    : 'Todas as conexões da biblioteca'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={refresh}
                title={refresh}
                disabled={busy}
                onClick={() => run()}
              >
                <RefreshCw />
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy || !data}
                onClick={() => {
                  edit('new')
                  warn('')
                }}
              >
                <Plus />
                {en ? 'New connection' : 'Nova conexão'}
              </Button>
            </div>
          </div>
          {data?.connections.length === 0 && (
            <div className="rounded-xl border border-dashed p-6 text-center">
              <Plug className="mx-auto mb-2 size-6 text-muted-foreground" />
              <p className="font-medium">
                {en ? 'Connect a service to your coauthor' : 'Conecte um serviço ao coautor'}
              </p>
              <p className="mx-auto mt-2 max-w-md text-muted-foreground">
                {en
                  ? 'Add a remote URL or a local process. You can also ask the coauthor to register a server, then test it and choose which tools to allow here.'
                  : 'Adicione uma URL ou um processo local. Você também pode pedir ao coautor para cadastrar o servidor e voltar aqui para testá-lo e liberar ferramentas.'}
              </p>
            </div>
          )}
          {data?.connections.map((item) => {
            const active = !item.paused && item.allowed.length > 0
            const inherited = bookId && item.scope !== 'book'
            const Icon = item.transport === 'http' ? Globe : Terminal
            const scope =
              item.scope === 'library'
                ? en
                  ? 'Library'
                  : 'Biblioteca'
                : item.scope === 'book'
                  ? en
                    ? 'Book'
                    : 'Livro'
                  : en
                    ? 'Collection'
                    : 'Coleção'
            return (
              <article className="min-w-0 space-y-3 rounded-xl border p-4" key={item.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <Icon className="size-4" />
                  <strong className="break-all">{item.name}</strong>
                  <Badge variant={active ? 'default' : 'outline'}>
                    {item.paused
                      ? en
                        ? 'Paused for this book'
                        : 'Pausada neste livro'
                      : active
                        ? en
                          ? 'Active'
                          : 'Ativa'
                        : item.tested
                          ? en
                            ? 'Inactive'
                            : 'Inativa'
                          : en
                            ? 'Pending test'
                            : 'Aguardando teste'}
                  </Badge>
                  {item.fromAgent && (
                    <Badge variant="secondary">{en ? 'Coauthor' : 'Coautor'}</Badge>
                  )}
                </div>
                <div className="break-words text-xs text-muted-foreground">
                  <p>
                    {scope}
                    {item.owner ? ' · ' + item.owner : ''}
                  </p>
                  {item.description && <p>{item.description}</p>}
                </div>
                {inherited && (
                  <p className="text-xs text-muted-foreground">
                    {en
                      ? 'Edits and permissions affect all books in this scope.'
                      : 'Edições e permissões valem para todas as obras deste escopo.'}
                  </p>
                )}
                <p className="break-all rounded-lg bg-muted/50 p-2 font-mono text-xs">
                  {target(item)}
                </p>
                {error && errorId === item.id && (
                  <p role="alert" className="text-destructive">
                    {error}
                  </p>
                )}
                {item.transport === 'http' && (
                  <OAuthControls
                    key={'oauth-' + item.version}
                    item={item}
                    api={api}
                    busy={busy}
                    reload={() => run(undefined, item.id)}
                    clearError={() => warn('')}
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    variant={item.tested ? 'outline' : 'default'}
                    onClick={() => ask({ action: 'test', item })}
                  >
                    {en ? 'Test connection' : 'Testar conexão'}
                  </Button>
                  {!!item.tools.length && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-expanded={expanded === item.id}
                      onClick={() => expand(expanded === item.id ? undefined : item.id)}
                    >
                      {en ? 'Tools' : 'Ferramentas'} · {item.allowed.length}/{item.tools.length}
                    </Button>
                  )}
                  {inherited && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      variant="outline"
                      onClick={() => run(() => api.pause(item, !item.paused))}
                    >
                      {item.paused
                        ? en
                          ? 'Resume for this book'
                          : 'Retomar neste livro'
                        : en
                          ? 'Pause for this book'
                          : 'Pausar neste livro'}
                    </Button>
                  )}
                  {active && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      variant="outline"
                      onClick={() => run(() => api.permit(item, []))}
                    >
                      {inherited
                        ? en
                          ? 'Disable for all'
                          : 'Desativar para todos'
                        : en
                          ? 'Disable'
                          : 'Desativar'}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    variant="ghost"
                    onClick={() => {
                      edit(item)
                      warn('')
                    }}
                  >
                    {en ? 'Edit' : 'Editar'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => ask({ action: 'remove', item })}
                  >
                    {en ? 'Remove' : 'Remover'}
                  </Button>
                </div>
                {item.tested && !item.tools.length && (
                  <p>
                    {en
                      ? 'Connected. No tools found.'
                      : 'Conectado. Nenhuma ferramenta encontrada.'}
                  </p>
                )}
                {expanded === item.id && !!item.tools.length && (
                  <Permissions
                    key={item.version}
                    item={item}
                    busy={busy}
                    apply={(names) => run(() => api.permit(item, names))}
                  />
                )}
              </article>
            )
          })}
        </>
      )}
      {busy && (
        <p role="status" className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" />
          {en ? 'Please wait…' : 'Aguarde…'}
        </p>
      )}
      {error && (!errorId || form || !data?.connections.some((c) => c.id === errorId)) && (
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
          destructive={removing || local}
          title={
            removing
              ? en
                ? 'Remove connection?'
                : 'Remover conexão?'
              : local
                ? en
                  ? 'Run this local program?'
                  : 'Executar este programa local?'
                : en
                  ? 'Connect to this address?'
                  : 'Conectar a este endereço?'
          }
          description={
            removing
              ? en
                ? 'The registration and credentials will be removed for its entire scope.'
                : 'O cadastro e as credenciais serão removidos para todo o escopo.'
              : local
                ? en
                  ? 'This program will run with your user permissions. Review all arguments and trust its source before continuing.'
                  : 'Este programa será executado com suas permissões de usuário. Confira todos os argumentos e a procedência antes de continuar.'
                : en
                  ? 'This sends the saved headers to this server to list its tools.'
                  : 'O Writer enviará os cabeçalhos salvos a este servidor para listar as ferramentas.'
          }
          confirmLabel={removing ? (en ? 'Remove' : 'Remover') : en ? 'Test' : 'Testar'}
          onConfirm={() => {
            const { item } = confirm
            ask(undefined)
            return removing ? run(() => api.remove(item)) : run(() => api.test(item), item.id)
          }}
        >
          <p className="break-all font-mono text-xs">
            {confirm.item.name} · {target(confirm.item)}
          </p>
        </AppConfirmDialog>
      )}
    </section>
  )
}

export function ConnectionsDialog({ bookId, close }: { bookId?: string; close: () => void }) {
  const en = useI18n().locale === 'en'
  return (
    <AppDialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={en ? 'MCP connections' : 'Conexões MCP'}
      maxWidthClass="max-w-2xl"
    >
      <Connections bookId={bookId} />
    </AppDialog>
  )
}
