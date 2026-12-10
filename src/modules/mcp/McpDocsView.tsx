import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  Search,
  Server,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import {
  AppButton,
  AppCard,
  AppDialog,
  AppMultiSelect,
  AppPageHeader,
  AppSectionHeader,
  AppStatCard,
  AppThemeToggle,
  Badge,
  Input,
  ScrollArea,
  Separator,
} from '@/components'
import type { ThemeMode } from '@/hooks/use-theme'
import { useI18n } from '@/i18n'

interface McpToolDoc {
  name: string
  category: string
  title: string
  description: string
  params: string[]
  readOnly: boolean
  destructive: boolean
}

interface McpResourceDoc {
  name: string
  uri: string
  title: string
  description: string
  content: string
}

interface McpDocsSnapshot {
  serverName: string
  version: string
  endpoint: string
  instructions: string[]
  tools: McpToolDoc[]
  resources: McpResourceDoc[]
}

interface McpDocsViewProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onBack: () => void
}

export function McpDocsView({ theme, onToggleTheme, onBack }: McpDocsViewProps) {
  const { locale } = useI18n()
  const isEn = locale === 'en'

  const [docs, setDocs] = useState<McpDocsSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copiedEndpoint, setCopiedEndpoint] = useState(false)
  const [activeGuide, setActiveGuide] = useState<McpResourceDoc | null>(null)
  const [query, setQuery] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])

  useEffect(() => {
    let active = true
    void fetch('/api/system/mcp-docs')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return (await res.json()) as McpDocsSnapshot
      })
      .then((data) => {
        if (active) setDocs(data)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(() => {
    if (!docs) return []
    const counts = new Map<string, number>()
    for (const tool of docs.tools) {
      counts.set(tool.category, (counts.get(tool.category) || 0) + 1)
    }
    return Array.from(counts.entries()).map(([cat, count]) => ({
      value: cat,
      label: `${cat} (${count})`,
    }))
  }, [docs])

  const filteredTools = useMemo(() => {
    if (!docs) return []
    const q = query.trim().toLocaleLowerCase('pt-BR')
    return docs.tools.filter((tool) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(tool.category)) {
        return false
      }
      if (!q) return true
      const hay = `${tool.name} ${tool.title} ${tool.description} ${tool.category} ${tool.params.join(' ')}`.toLocaleLowerCase('pt-BR')
      return hay.includes(q)
    })
  }, [docs, query, selectedCategories])

  const groupedTools = useMemo(() => {
    const map = new Map<string, McpToolDoc[]>()
    for (const tool of filteredTools) {
      const list = map.get(tool.category) || []
      list.push(tool)
      map.set(tool.category, list)
    }
    return Array.from(map.entries())
  }, [filteredTools])

  async function copyEndpoint() {
    if (!docs?.endpoint) return
    await navigator.clipboard.writeText(docs.endpoint)
    setCopiedEndpoint(true)
    window.setTimeout(() => setCopiedEndpoint(false), 2000)
  }

  return (
    <div className="bg-background flex h-screen flex-col overflow-hidden">
      <AppPageHeader
        title={isEn ? 'MCP Architecture & Guide' : 'Arquitetura & Guia MCP'}
        subtitle={
          isEn
            ? 'Live introspection of all MCP tools, editorial guides, and agent instructions'
            : 'Catálogo vivo das ferramentas MCP, guias editoriais e instruções lidas pelos agentes'
        }
        leading={<Server className="text-primary size-4 shrink-0" />}
        onBack={onBack}
        actions={
          <>
            {docs && (
              <Badge variant="outline" className="tabular-nums">
                {docs.tools.length} tools · {docs.resources.length} {isEn ? 'guides' : 'guias'}
              </Badge>
            )}
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          </>
        }
      />

      <ScrollArea className="min-h-0 flex-1">
        <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
          {loading && (
            <p className="text-muted-foreground text-sm">
              {isEn ? 'Loading MCP catalog...' : 'Carregando catálogo MCP...'}
            </p>
          )}
          {error && (
            <div className="border-destructive/40 bg-destructive/10 text-destructive rounded-lg border px-4 py-3 text-sm">
              {error}
            </div>
          )}

          {docs && (
            <>
              {/* 1. Metrics & Connection */}
              <section className="space-y-4">
                <AppSectionHeader
                  title={isEn ? '1. Overview & Connection' : '1. Visão Geral & Conexão'}
                  subtitle={
                    isEn
                      ? 'Streamable HTTP endpoint and automatic rules injected into every connected AI client.'
                      : 'Endpoint Streamable HTTP e regras automáticas recebidas por qualquer agente ao conectar.'
                  }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <AppStatCard
                    label={isEn ? 'MCP Tools' : 'Tools MCP'}
                    value={docs.tools.length}
                    hint={`${categories.length} ${isEn ? 'domains' : 'domínios'}`}
                    icon={<Wrench className="size-4" />}
                  />
                  <AppStatCard
                    label={isEn ? 'Editorial Guides' : 'Guias Editoriais'}
                    value={docs.resources.length}
                    hint="gw://guide/*"
                    icon={<BookOpen className="size-4" />}
                  />
                  <AppStatCard
                    label={isEn ? 'Parallel Subagents' : 'Subagentes'}
                    value="gw_spawn_subtask"
                    hint={isEn ? 'Background execution' : 'Execução paralela'}
                    icon={<Cpu className="size-4" />}
                  />
                  <AppStatCard
                    label={isEn ? 'Safety' : 'Segurança'}
                    value="Git Snapshots"
                    hint={isEn ? 'Auto snapshot on write' : 'Snapshot em toda escrita'}
                    icon={<ShieldCheck className="size-4" />}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <AppCard
                    title={isEn ? 'Local Streamable HTTP Endpoint' : 'Endpoint Local (Streamable HTTP)'}
                    description={`${docs.serverName} v${docs.version}`}
                    headerAction={
                      <AppButton
                        size="sm"
                        variant="outline"
                        onClick={() => void copyEndpoint()}
                      >
                        {copiedEndpoint ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                        {copiedEndpoint ? (isEn ? 'Copied' : 'Copiado') : isEn ? 'Copy' : 'Copiar'}
                      </AppButton>
                    }
                  >
                    <div className="bg-surface rounded-lg border px-3.5 py-2.5">
                      <code className="font-mono text-sm">{docs.endpoint}</code>
                    </div>
                  </AppCard>

                  <AppCard
                    title={isEn ? 'Supported Clients' : 'Clientes Compatíveis'}
                    description={
                      isEn
                        ? 'Zero manual duplication: any MCP client sees the exact same tools and guides.'
                        : 'Qualquer cliente MCP conectado recebe exatamente as mesmas tools e protocolos.'
                    }
                  >
                    <div className="flex flex-wrap gap-2">
                      {['Antigravity', 'Claude Code', 'Codex CLI', 'Gemini CLI', 'Cursor'].map((client) => (
                        <Badge key={client} variant="secondary">
                          {client}
                        </Badge>
                      ))}
                    </div>
                  </AppCard>
                </div>

                <AppCard
                  title={isEn ? 'Active Server Instructions' : 'Instruções Ativas do Servidor'}
                  description={
                    isEn
                      ? 'Automatically sent to the AI on connection.'
                      : 'Enviadas automaticamente para a IA assim que a conexão MCP é estabelecida.'
                  }
                >
                  <ul className="space-y-2 text-sm leading-relaxed">
                    {docs.instructions.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-muted-foreground font-mono text-xs tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </AppCard>
              </section>

              <Separator />

              {/* 2. Editorial Guides / Resources */}
              <section className="space-y-4">
                <AppSectionHeader
                  title={isEn ? '2. Editorial Guides (Resources)' : '2. Guias Editoriais (Resources MCP)'}
                  subtitle={
                    isEn
                      ? 'Playbooks read by agents before formatting, auditing, reviewing prose, or creating books.'
                      : 'Protocolos consultados pelos agentes antes de formatar, auditar, revisar escrita ou criar um livro.'
                  }
                />

                <div className="grid gap-4 md:grid-cols-2">
                  {docs.resources.map((res) => (
                    <AppCard
                      key={res.uri}
                      title={res.title}
                      description={res.description}
                      footer={
                        <div className="flex w-full items-center justify-between gap-2">
                          <code className="bg-secondary text-secondary-foreground rounded px-2 py-0.5 font-mono text-xs">
                            {res.uri}
                          </code>
                          <AppButton
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveGuide(res)}
                          >
                            <ExternalLink className="size-3.5" />
                            {isEn ? 'Read protocol' : 'Ler protocolo'}
                          </AppButton>
                        </div>
                      }
                    >
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {res.content
                          .split('\n')
                          .find((l) => l.trim() && !l.startsWith('#'))
                          ?.trim() || res.description}
                      </p>
                    </AppCard>
                  ))}
                </div>
              </section>

              <Separator />

              {/* 3. Complete Tools Catalog */}
              <section className="space-y-4">
                <AppSectionHeader
                  title={isEn ? '3. Complete Tools Catalog' : '3. Catálogo Completo de Tools'}
                  subtitle={
                    isEn
                      ? 'Dynamically introspected from the live MCP server.'
                      : 'Lido dinamicamente do servidor MCP — sempre sincronizado com o código.'
                  }
                />

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-56 flex-1 sm:max-w-xs">
                    <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        isEn ? 'Search tool, parameter, or topic...' : 'Buscar tool, parâmetro ou assunto...'
                      }
                      className="h-8 pl-8 text-xs"
                    />
                  </div>

                  <AppMultiSelect
                    options={categories}
                    value={selectedCategories}
                    onChange={setSelectedCategories}
                    placeholder={
                      isEn
                        ? `All domains (${docs.tools.length})`
                        : `Todos os domínios (${docs.tools.length})`
                    }
                    clearLabel={isEn ? 'Clear selection' : 'Limpar seleção'}
                    className="w-[260px]"
                  />
                </div>

                <div className="space-y-6">
                  {groupedTools.map(([category, tools]) => (
                    <AppCard key={category} title={`${category} (${tools.length})`}>
                      <div className="divide-y">
                        {tools.map((tool) => (
                          <div key={tool.name} className="space-y-1.5 py-3.5 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <code className="text-primary font-mono text-sm font-semibold">
                                  {tool.name}
                                </code>
                                <span className="text-sm font-medium">{tool.title}</span>
                              </div>
                              <Badge variant={tool.destructive ? 'destructive' : tool.readOnly ? 'secondary' : 'outline'}>
                                {tool.destructive
                                  ? isEn
                                    ? 'Destructive'
                                    : 'Destrutiva'
                                  : tool.readOnly
                                    ? isEn
                                      ? 'Read-only'
                                      : 'Leitura'
                                    : isEn
                                      ? 'Write'
                                      : 'Escrita'}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground text-sm leading-relaxed">
                              {tool.description}
                            </p>
                            {tool.params.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span className="text-muted-foreground text-xs">
                                  {isEn ? 'Params:' : 'Parâmetros:'}
                                </span>
                                {tool.params.map((p) => (
                                  <code
                                    key={p}
                                    className="bg-secondary text-secondary-foreground rounded px-1.5 py-0.5 font-mono text-xs"
                                  >
                                    {p}
                                  </code>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </AppCard>
                  ))}
                </div>
              </section>
            </>
          )}
        </main>
      </ScrollArea>

      <AppDialog
        open={Boolean(activeGuide)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setActiveGuide(null)
        }}
        title={activeGuide?.title || ''}
        description={activeGuide?.uri}
        maxWidthClass="max-w-3xl"
      >
        {activeGuide && (
          <div className="bg-surface rounded-lg border p-4 font-serif text-sm leading-relaxed whitespace-pre-wrap">
            {activeGuide.content}
          </div>
        )}
      </AppDialog>
    </div>
  )
}
