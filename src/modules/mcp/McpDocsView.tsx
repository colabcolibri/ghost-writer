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
  Sparkles,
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

function slugifySectionId(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function McpDocsView({ theme, onToggleTheme, onBack }: McpDocsViewProps) {
  const { t: labelText } = useI18n()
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
      count,
      anchor: `mcp-cat-${slugifySectionId(cat)}`,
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

  function jumpToSection(id: string) {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="writer-guide bg-background flex h-dvh flex-col overflow-hidden">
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
                {docs.tools.length} {labelText('labels.tools')} {docs.resources.length} {isEn ? 'guides' : 'guias'}
              </Badge>
            )}
            <AppThemeToggle theme={theme} onToggle={onToggleTheme} />
          </>
        }
      />

      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto max-w-6xl px-6 py-8">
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
            <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
              {/* Left Sticky Navigation Index */}
              <aside className="guide-index">
                <ScrollArea className="guide-links">
                <nav className="space-y-5 p-3">
                  <div className="space-y-1">
                    <p className="text-muted-foreground px-2 text-xs font-semibold tracking-wider uppercase">
                      {isEn ? 'On this page' : 'Nesta página'}
                    </p>
                    <button
                      type="button"
                      onClick={() => jumpToSection('mcp-what-is')}
                      className="text-muted-foreground hover:text-foreground hover:bg-accent/60 block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors"
                    >
                      {isEn ? 'What is Ghost Writer MCP?' : 'O que é esta página?'}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToSection('mcp-overview')}
                      className="text-muted-foreground hover:text-foreground hover:bg-accent/60 block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors"
                    >
                      {isEn ? '1. Overview & Connection' : '1. Conexão & Instruções'}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToSection('mcp-guides')}
                      className="text-muted-foreground hover:text-foreground hover:bg-accent/60 block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors"
                    >
                      {isEn ? `2. Guides (${docs.resources.length})` : `2. Guias (${docs.resources.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToSection('mcp-tools')}
                      className="text-muted-foreground hover:text-foreground hover:bg-accent/60 block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors"
                    >
                      {isEn ? `3. Tools (${docs.tools.length})` : `3. Tools (${docs.tools.length})`}
                    </button>
                  </div>

                  <div className="space-y-1 border-t pt-4">
                    <p className="text-muted-foreground px-2 text-xs font-semibold tracking-wider uppercase">
                      {isEn ? 'Domains' : 'Domínios'}
                    </p>
                    {categories.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => {
                          setSelectedCategories([])
                          setQuery('')
                          window.setTimeout(() => jumpToSection(cat.anchor), 20)
                        }}
                        className="text-muted-foreground hover:text-foreground hover:bg-accent/60 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors"
                      >
                        <span className="truncate">{cat.value}</span>
                        <span className="font-mono text-xs opacity-70 tabular-nums">{cat.count}</span>
                      </button>
                    ))}
                  </div>
                </nav>
                </ScrollArea>
              </aside>

              {/* Main Content */}
              <main className="min-w-0 space-y-10">
                {/* Intro Banner */}
                <section id="mcp-what-is" className="scroll-mt-6">
                  <AppCard
                    title={
                      <span className="flex items-center gap-2 font-serif text-lg">
                        <Sparkles className="text-primary size-4" />
                        {isEn
                          ? 'How Ghost Writer connects to AI Agents (MCP)'
                          : 'O que é esta página e como a IA conversa com seus livros'}
                      </span>
                    }
                    description={
                      isEn
                        ? 'Model Context Protocol (MCP) is the open bridge between your local books and any AI assistant.'
                        : 'O MCP (Model Context Protocol) é a ponte oficial que permite a qualquer IA ler, escrever, ilustrar, auditar e revisar seus livros com segurança.'
                    }
                  >
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="bg-surface rounded-lg border p-3.5 space-y-1">
                        <p className="text-xs font-semibold">
                          {isEn ? '1. Connect once' : '1. Conecte uma vez'}
                        </p>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {isEn
                            ? 'Point Antigravity, Claude, Codex, Gemini, or Cursor to the local endpoint.'
                            : 'Aponte Antigravity, Claude, Codex, Gemini ou Cursor para o endpoint local.'}
                        </p>
                      </div>
                      <div className="bg-surface rounded-lg border p-3.5 space-y-1">
                        <p className="text-xs font-semibold">
                          {isEn ? '2. Read the playbooks' : '2. A IA lê os guias'}
                        </p>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {isEn
                            ? 'Before acting, the agent reads gw://guide/* protocols for formatting, auditing, and writing review.'
                            : 'Antes de agir, o agente consulta os protocolos gw://guide/* de formatação, auditoria e revisão.'}
                        </p>
                      </div>
                      <div className="bg-surface rounded-lg border p-3.5 space-y-1">
                        <p className="text-xs font-semibold">
                          {isEn ? '3. Safe execution' : '3. Execução com Git'}
                        </p>
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {isEn
                            ? 'Every edit uses granular tools and automatically saves a Git snapshot.'
                            : 'Toda edição usa tools granulares e grava automaticamente um snapshot Git para desfazer se precisar.'}
                        </p>
                      </div>
                    </div>
                  </AppCard>
                </section>

                {/* 1. Metrics & Connection */}
                <section id="mcp-overview" className="scroll-mt-6 space-y-4">
                  <AppSectionHeader
                    title={isEn ? '1. Overview & Connection' : '1. Conexão & Instruções Globais'}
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
                      label={isEn ? 'Coauthor reads' : 'Leituras do Coautor'}
                      value={isEn ? 'Up to 6' : 'Até 6'}
                      hint="gw_execute"
                      icon={<Cpu className="size-4" />}
                    />
                    <AppStatCard
                      label={isEn ? 'Version Safety' : 'Segurança'}
                      value={isEn ? 'Auto Git' : 'Git Auto'}
                      hint={isEn ? 'Snapshot on every write' : 'Snapshot a cada escrita'}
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
                <section id="mcp-guides" className="scroll-mt-6 space-y-4">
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
                <section id="mcp-tools" className="scroll-mt-6 space-y-4">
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
                      <div
                        key={category}
                        id={`mcp-cat-${slugifySectionId(category)}`}
                        className="scroll-mt-6"
                      >
                        <AppCard title={`${category} (${tools.length})`}>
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
                                  <Badge
                                    variant={
                                      tool.destructive
                                        ? 'destructive'
                                        : tool.readOnly
                                          ? 'secondary'
                                          : 'outline'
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
                      </div>
                    ))}
                  </div>
                </section>
              </main>
            </div>
          )}
        </div>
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
