import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Search,
  Server,
  Wrench,
} from 'lucide-react'
import {
  AppCard,
  AppMultiSelect,
  AppPageHeader,
  AppSectionHeader,
  AppThemeToggle,
  Badge,
  Button,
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
  const [expandedGuides, setExpandedGuides] = useState<Record<string, boolean>>({})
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
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {docs && (
            <>
              {/* 1. Connection & Instructions */}
              <section className="space-y-4">
                <AppSectionHeader
                  title={isEn ? '1. Server & Instructions' : '1. Conexão & Instruções Globais'}
                  subtitle={
                    isEn
                      ? 'Streamable HTTP endpoint and automatic rules injected into every connected AI client.'
                      : 'Endpoint Streamable HTTP e regras automáticas recebidas por qualquer agente ao conectar.'
                  }
                />

                <div className="grid gap-4 md:grid-cols-3">
                  <AppCard
                    title={isEn ? 'Local Endpoint' : 'Endpoint Local'}
                    description="Streamable HTTP (MCP)"
                  >
                    <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
                      <code className="truncate font-mono text-xs">{docs.endpoint}</code>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 shrink-0 gap-1 px-2 text-xs"
                        onClick={() => void copyEndpoint()}
                      >
                        {copiedEndpoint ? (
                          <Check className="size-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        {copiedEndpoint ? (isEn ? 'Copied' : 'Copiado') : isEn ? 'Copy' : 'Copiar'}
                      </Button>
                    </div>
                  </AppCard>

                  <AppCard
                    title={isEn ? 'Registered Capabilities' : 'Capacidades Registradas'}
                    description={`${docs.serverName} v${docs.version}`}
                  >
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary" className="gap-1.5 text-xs">
                        <Wrench className="size-3" />
                        {docs.tools.length} Tools
                      </Badge>
                      <Badge variant="secondary" className="gap-1.5 text-xs">
                        <BookOpen className="size-3" />
                        {docs.resources.length} Resources
                      </Badge>
                      <Badge variant="secondary" className="gap-1.5 text-xs">
                        <Cpu className="size-3" />
                        Subagentes + Vetores
                      </Badge>
                    </div>
                  </AppCard>

                  <AppCard
                    title={isEn ? 'How Agents Work' : 'Como os Agentes Operam'}
                    description={isEn ? 'Read-only vs Write + Snapshots' : 'Leitura, Escrita & Snapshots'}
                  >
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {isEn
                        ? 'Every write operation automatically creates an internal Git snapshot in the book before saving.'
                        : 'Toda escrita cria automaticamente um snapshot Git interno no livro, permitindo diff e restauração a qualquer momento.'}
                    </p>
                  </AppCard>
                </div>

                <AppCard
                  title={isEn ? 'Active Server Instructions' : 'Instruções Ativas do Servidor'}
                  description={
                    isEn
                      ? 'Automatically sent to Claude, Codex, Gemini, Cursor, and Antigravity on connect.'
                      : 'Enviadas automaticamente para Claude, Codex, Gemini, Cursor e Antigravity ao conectar.'
                  }
                >
                  <ul className="space-y-2 text-xs leading-relaxed">
                    {docs.instructions.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-muted-foreground mt-0.5 font-mono tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span className="text-foreground/90">{line}</span>
                      </li>
                    ))}
                  </ul>
                </AppCard>
              </section>

              <Separator />

              {/* 2. Guides / Resources */}
              <section className="space-y-4">
                <AppSectionHeader
                  title={isEn ? '2. Editorial Guides (Resources)' : '2. Guias Editoriais (Resources MCP)'}
                  subtitle={
                    isEn
                      ? 'Structured playbooks read by agents before formatting, auditing, reviewing prose, or creating books.'
                      : 'Protocolos que os agentes consultam antes de formatar, auditar, revisar escrita ou criar um livro.'
                  }
                />

                <div className="grid gap-4 md:grid-cols-2">
                  {docs.resources.map((res) => {
                    const isExpanded = Boolean(expandedGuides[res.uri])
                    return (
                      <AppCard
                        key={res.uri}
                        title={res.title}
                        description={res.description}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <code className="bg-muted rounded px-2 py-0.5 font-mono text-xs">
                              {res.uri}
                            </code>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1 px-2.5 text-xs"
                              onClick={() =>
                                setExpandedGuides((prev) => ({
                                  ...prev,
                                  [res.uri]: !prev[res.uri],
                                }))
                              }
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="size-3.5" />
                                  {isEn ? 'Hide content' : 'Ocultar conteúdo'}
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="size-3.5" />
                                  {isEn ? 'Read guide' : 'Ler protocolo'}
                                </>
                              )}
                            </Button>
                          </div>

                          {isExpanded && (
                            <pre className="bg-surface/60 text-foreground/90 max-h-96 overflow-auto rounded-lg border p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                              {res.content}
                            </pre>
                          )}
                        </div>
                      </AppCard>
                    )
                  })}
                </div>
              </section>

              <Separator />

              {/* 3. Full Tools Catalog */}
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
                    <AppCard
                      key={category}
                      title={`${category} (${tools.length})`}
                    >
                      <div className="divide-y">
                        {tools.map((tool) => (
                          <div key={tool.name} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <code className="text-primary font-mono text-xs font-semibold">
                                  {tool.name}
                                </code>
                                <span className="text-sm font-medium">{tool.title}</span>
                              </div>
                              <Badge
                                variant="outline"
                                className={
                                  tool.destructive
                                    ? 'border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300'
                                    : tool.readOnly
                                      ? 'border-sky-500/40 bg-sky-500/10 text-xs text-sky-700 dark:text-sky-300'
                                      : 'border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300'
                                }
                              >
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
                            <p className="text-muted-foreground text-xs leading-relaxed">
                              {tool.description}
                            </p>
                            {tool.params.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                <span className="text-muted-foreground text-xs">
                                  {isEn ? 'Params:' : 'Parâmetros:'}
                                </span>
                                {tool.params.map((p) => (
                                  <code
                                    key={p}
                                    className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs"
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
    </div>
  )
}
