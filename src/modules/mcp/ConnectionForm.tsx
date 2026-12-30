import { useLayoutEffect, useRef, useState } from 'react'
import { AppSelect, Button, Input, Label, Textarea } from '@/components'
import type {
  AccessScope,
  ConnectionDraft,
  ConnectionList,
  ConnectionView,
} from '@/types/mcp-connections'
import { useI18n } from '@/i18n'
import { Plus, Trash2 } from 'lucide-react'

type Props = {
  context: ConnectionList
  item?: ConnectionView
  busy: boolean
  cancel: () => void
  save: (draft: ConnectionDraft, credentials?: Record<string, string>) => void
}
export function ConnectionForm({ context, item, busy, cancel, save }: Props) {
  const en = useI18n().locale === 'en'
  const [name, setName] = useState(item?.name ?? '')
  const [description, describe] = useState(item?.description ?? '')
  const [scope, setScope] = useState<AccessScope>(
    item?.scope ?? (context.bookId ? 'book' : 'library'),
  )
  const [transport, choose] = useState(item?.transport ?? 'http')
  const [url, setUrl] = useState(item?.url ?? '')
  const [command, setCommand] = useState(item?.command ?? '')
  const [args, setArgs] = useState(item?.args?.join('\n') ?? '')
  const [pairs, setPairs] = useState<{ key: string; value: string }[]>([])
  const [replace, setReplace] = useState(false)
  const http = transport === 'http'
  const changed =
    item &&
    (item.transport !== transport ||
      (http ? url !== item.url : command !== item.command || args !== (item.args ?? []).join('\n')))
  const stored = Boolean(item?.credentialKeys.length) && !changed
  const form = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    form.current?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]')?.scrollTo(0, 0)
  }, [])
  const invalid =
    pairs.some((p) => !p.key.trim() || !p.value) ||
    new Set(pairs.map((p) => p.key.trim().toLowerCase())).size !== pairs.length
  const scopeLabel = en ? 'Available to' : 'Disponível para'
  const scopes = [
    ...(context.bookId || item?.scope === 'book'
      ? [{ value: 'book', label: (en ? 'Book · ' : 'Livro · ') + (context.bookId ?? item?.owner) }]
      : []),
    ...(context.collectionId || item?.scope === 'collection'
      ? [
          {
            value: 'collection',
            label: (en ? 'Collection · ' : 'Coleção · ') + (context.collectionId ?? item?.owner),
          },
        ]
      : []),
    { value: 'library', label: en ? 'All books in this library' : 'Toda a biblioteca' },
  ]
  function submit() {
    const base = { name, description, scope, transport }
    const input = http
      ? { ...base, url: url.trim() }
      : { ...base, command: command.trim(), args: args.split(/\r?\n/).filter(Boolean) }
    save(
      input,
      stored && !replace
        ? undefined
        : Object.fromEntries(pairs.map((p) => [p.key.trim(), p.value])),
    )
  }
  return (
    <div ref={form} className="space-y-4 text-sm">
      <h3 className="font-serif text-xl">
        {item
          ? en
            ? 'Edit connection'
            : 'Editar conexão'
          : en
            ? 'New connection'
            : 'Nova conexão'}
      </h3>
      <div className="space-y-1.5">
        <Label htmlFor="mcp-name">{en ? 'Name' : 'Nome'}</Label>
        <Input
          id="mcp-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={en ? 'Reference search' : 'Pesquisa de referências'}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mcp-about">
          {en ? 'When should the coauthor use it?' : 'Quando o coautor deve usar?'}
        </Label>
        <Input
          id="mcp-about"
          value={description}
          onChange={(e) => describe(e.target.value)}
          placeholder={en ? 'Find a source by title' : 'Localizar uma fonte pelo título'}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <Label>{scopeLabel}</Label>
          <AppSelect
            ariaLabel={scopeLabel}
            className="w-full"
            value={scope}
            onValueChange={(v) => setScope(v as AccessScope)}
            options={scopes}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{en ? 'Transport' : 'Transporte'}</Label>
          <AppSelect
            className="w-full"
            ariaLabel={en ? 'Transport' : 'Transporte'}
            value={transport}
            onValueChange={(v) => {
              choose(v as ConnectionDraft['transport'])
              setPairs([])
              setReplace(false)
            }}
            options={[
              { value: 'http', label: 'Streamable HTTP' },
              { value: 'stdio', label: en ? 'Local process (stdio)' : 'Processo local (stdio)' },
            ]}
          />
        </div>
      </div>
      {http ? (
        <div className="space-y-1.5">
          <Label htmlFor="mcp-url">{en ? 'Server URL' : 'URL do servidor'}</Label>
          <Input
            id="mcp-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.org/mcp"
          />
          <p className="text-xs text-muted-foreground">
            {en
              ? 'Use HTTPS or local HTTP without query parameters. For OAuth, save and sign in from the connection card.'
              : 'Use HTTPS ou HTTP local sem parâmetros de consulta. Para entrar com OAuth, salve e escolha Conectar com OAuth na lista.'}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="mcp-command">{en ? 'Executable' : 'Executável'}</Label>
            <Input
              id="mcp-command"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="node"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mcp-args">
              {en ? 'Public arguments, one per line' : 'Argumentos públicos, um por linha'}
            </Label>
            <Textarea
              id="mcp-args"
              value={args}
              onChange={(e) => setArgs(e.target.value)}
              placeholder="/absolute/path/server.mjs"
            />
          </div>
        </>
      )}
      <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
        <p className="font-medium">
          {http
            ? en
              ? 'HTTP headers'
              : 'Cabeçalhos HTTP'
            : en
              ? 'Environment variables'
              : 'Variáveis de ambiente'}
        </p>
        <p className="text-xs text-muted-foreground">
          {en
            ? 'Optional. Enter secrets here, away from chat. Saved values stay hidden.'
            : 'Opcional. Insira segredos aqui, fora do chat. Os valores ficam ocultos após salvar.'}
        </p>
        {http && (
          <p className="text-xs text-muted-foreground">
            {en
              ? 'For a manual token, add Authorization with the value '
              : 'Para usar um token manual, adicione Authorization com o valor '}
            <code>{en ? 'Bearer your_token' : 'Bearer seu_token'}</code>.
            {item?.oauthConnected &&
              !changed &&
              (en
                ? ' Adding Authorization replaces your OAuth login.'
                : ' Adicionar Authorization substitui o login OAuth.')}
          </p>
        )}
        {stored && !replace ? (
          <>
            <p className="break-all">{item?.credentialKeys.join(', ')}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => setReplace(true)}>
              {en ? 'Replace or clear' : 'Substituir ou limpar'}
            </Button>
          </>
        ) : (
          <>
            {stored && replace && (
              <p>
                {en
                  ? 'Saving replaces all credentials. Leave empty to clear.'
                  : 'Salvar substitui todas as credenciais. Deixe vazio para limpar.'}
              </p>
            )}
            {pairs.map((p, i) => (
              <div className="flex items-center gap-2" key={i}>
                <Input
                  className="min-w-0 flex-1"
                  aria-label={(en ? 'Key ' : 'Chave ') + (i + 1)}
                  value={p.key}
                  placeholder={http ? 'Authorization' : 'API_KEY'}
                  onChange={(e) =>
                    setPairs(pairs.map((v, j) => (j === i ? { ...v, key: e.target.value } : v)))
                  }
                />
                <Input
                  className="min-w-0 flex-1"
                  type="password"
                  autoComplete="new-password"
                  aria-label={(en ? 'Value ' : 'Valor ') + (i + 1)}
                  value={p.value}
                  placeholder={http ? 'Bearer …' : '••••'}
                  onChange={(e) =>
                    setPairs(pairs.map((v, j) => (j === i ? { ...v, value: e.target.value } : v)))
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={en ? 'Remove key' : 'Remover chave'}
                  onClick={() => setPairs(pairs.filter((_, j) => i !== j))}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setPairs([
                  ...pairs,
                  { key: http && !pairs.length ? 'Authorization' : '', value: '' },
                ])
              }
            >
              <Plus />
              {http
                ? en
                  ? 'Add header'
                  : 'Adicionar cabeçalho'
                : en
                  ? 'Add variable'
                  : 'Adicionar variável'}
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {changed
          ? en
            ? 'Changing the destination clears old credentials and permissions.'
            : 'Alterar o destino limpa as credenciais anteriores e as permissões.'
          : en
            ? 'Saving leaves this connection disabled until you test it and grant tools.'
            : 'Após salvar, teste a conexão e escolha as ferramentas para ativá-la.'}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={cancel}>
          {en ? 'Cancel' : 'Cancelar'}
        </Button>
        <Button
          type="button"
          disabled={busy || invalid || !name.trim() || !(http ? url : command).trim()}
          onClick={submit}
        >
          {en ? 'Save connection' : 'Salvar conexão'}
        </Button>
      </div>
    </div>
  )
}
