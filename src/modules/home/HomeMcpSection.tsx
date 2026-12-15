import { ScrollArea } from '@/components'
import { useState } from 'react'
import { Check, ChevronDown, Copy, Crosshair, FolderLock, History, Terminal } from 'lucide-react'
import { useI18n } from '@/i18n'
import { HomeProviderStrip } from './HomeProviderStrip'

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}`

export function HomeMcpSection() {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const [copiedMcp, setCopiedMcp] = useState(false)
  const [showAdvancedMcp, setShowAdvancedMcp] = useState(false)

  async function handleCopyMcpConfig() {
    try {
      await navigator.clipboard.writeText(MCP_CONFIG_SNIPPET)
      setCopiedMcp(true)
      window.setTimeout(() => setCopiedMcp(false), 2000)
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  const guarantees = [
    {
      icon: FolderLock,
      title: isEn ? '100% private on your computer' : '100% seu, no seu computador',
      desc: isEn
        ? 'Your books stay saved in plain files inside your own folder — no mandatory cloud or platform lock-in.'
        : 'Seus livros ficam salvos em arquivos simples na sua própria pasta — sem nuvem obrigatória nem ficar preso a uma plataforma.',
    },
    {
      icon: Crosshair,
      title: isEn ? 'Changes only what you ask' : 'Mexe só no trecho que você pedir',
      desc: isEn
        ? 'Your AI updates only the exact paragraph you requested, without rewriting or messing up the rest of the chapter.'
        : 'A IA altera apenas o parágrafo pedido, sem reescrever nem bagunçar o restante do seu capítulo.',
    },
    {
      icon: History,
      title: isEn ? 'Automatic backup & 1-click undo' : 'Cópia de segurança automática',
      desc: isEn
        ? 'Every edit creates a quiet restore point behind the scenes so you can compare versions and undo anytime.'
        : 'Cada alteração cria um ponto de restauração nos bastidores para você comparar versões e voltar atrás quando quiser.',
    },
  ]

  return (
    <section id="mcp" className="space-y-10 py-12 md:py-20">
      <div className="max-w-3xl space-y-4">
        <p className="text-primary text-sm font-medium tracking-[0.18em] uppercase">
          {t('home.mcpEyebrow')}
        </p>
        <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
          {t('home.mcpTitle')}
        </h2>
        <p className="text-muted-foreground text-lg leading-relaxed">
          {t('home.mcpSubtitle')}
        </p>
      </div>

      {/* 3 HUMAN GUARANTEES */}
      <div className="grid gap-5 md:grid-cols-3">
        {guarantees.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="editorial-sheet bg-card/65 border-border/70 flex flex-col gap-3.5 rounded-2xl border p-6"
            >
              <span className="border-primary/25 bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl border">
                <Icon className="size-5" />
              </span>
              <div className="space-y-2">
                <p className="font-serif text-xl font-normal text-foreground">{item.title}</p>
                <p className="text-muted-foreground text-base leading-relaxed">{item.desc}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* VISUAL SHOWCASE OF ACCEPTED AI MODELS & AGENTS */}
      <HomeProviderStrip isEn={isEn} />

      {/* COLLAPSIBLE ADVANCED / DEVELOPER MCP PANEL */}
      <div className="border-border/60 bg-card/45 overflow-hidden rounded-2xl border">
        <button
          type="button"
          onClick={() => setShowAdvancedMcp((prev) => !prev)}
          aria-expanded={showAdvancedMcp}
          className="hover:bg-card/80 flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className="border-border/70 bg-background/80 text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg border">
              <Terminal className="size-4" />
            </span>
            <div>
              <p className="text-foreground text-base font-medium">
                {isEn
                  ? 'For advanced users & developers: connect external tools via MCP'
                  : 'Para usuários avançados: conectar ferramentas externas via MCP'}
              </p>
              <p className="text-muted-foreground text-sm">
                {isEn
                  ? 'Optional — only needed if you want to connect Cursor, VS Code, Claude Desktop, or another MCP client.'
                  : 'Opcional — só precisa disso se quiser conectar Cursor, VS Code, Claude Desktop ou outro cliente MCP.'}
              </p>
            </div>
          </div>
          <ChevronDown
            className={`text-muted-foreground size-4 shrink-0 transition-transform duration-200 ${
              showAdvancedMcp ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showAdvancedMcp && (
          <div className="border-border/60 border-t px-5 py-5">
            <div className="editorial-sheet bg-card overflow-hidden rounded-xl border">
              <div className="border-border/70 flex items-center justify-between border-b px-4 py-2.5">
                <span className="text-muted-foreground font-mono text-xs">
                  mcp.json · 127.0.0.1:6010/mcp
                </span>
                <button
                  type="button"
                  onClick={handleCopyMcpConfig}
                  className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 text-xs transition-colors"
                >
                  {copiedMcp ? (
                    <>
                      <Check className="size-3.5 text-emerald-500" />
                      {t('home.mcpCopied')}
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" />
                      {t('home.mcpCopyConfig')}
                    </>
                  )}
                </button>
              </div>
              <ScrollArea orientation="horizontal" className="min-h-0 w-full">
                <pre className="text-foreground/90 p-5 font-mono text-xs leading-relaxed">
                  <code>{MCP_CONFIG_SNIPPET}</code>
                </pre>
              </ScrollArea>
              <div className="border-border/60 bg-surface/60 text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs">
                <span>
                  {isEn ? 'Built-in CLI Chat + Local MCP Server' : 'Chat CLI Integrado + Servidor MCP Local'}
                </span>
                <span className="font-mono">40+ tools · HTTP &amp; --stdio</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
