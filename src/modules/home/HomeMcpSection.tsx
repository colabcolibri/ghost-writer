import { useState } from 'react'
import { Check, Copy, Crosshair, FolderLock, History } from 'lucide-react'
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
      title: isEn ? '100% local on your machine' : '100% local no seu computador',
      desc: isEn
        ? 'Your manuscripts stay in plain Markdown and JSON — zero cloud lock-in.'
        : 'Seus textos ficam em Markdown e JSON na sua pasta — zero nuvem obrigatória.',
    },
    {
      icon: Crosshair,
      title: isEn ? 'Surgical passage edits' : 'Edição cirúrgica por trecho',
      desc: isEn
        ? 'AI updates only the exact paragraph you asked for without touching the rest.'
        : 'A IA altera apenas o parágrafo pedido, sem bagunçar o resto do capítulo.',
    },
    {
      icon: History,
      title: isEn ? '1-click automatic rollback' : 'Cópia de segurança automática',
      desc: isEn
        ? 'Every edit records a quiet Git snapshot so you can undo anytime.'
        : 'Cada mudança cria um snapshot Git silencioso para você voltar atrás quando quiser.',
    },
  ]

  return (
    <section id="mcp" className="space-y-10 py-12 md:py-20">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <p className="text-primary text-xs font-medium tracking-[0.2em] uppercase">
            {t('home.mcpEyebrow')}
          </p>
          <h2 className="font-serif text-3xl leading-[1.12] font-normal tracking-tight sm:text-4xl">
            {t('home.mcpTitle')}
          </h2>
          <p className="text-muted-foreground text-base leading-relaxed">
            {t('home.mcpSubtitle')}
          </p>

          <div className="space-y-2.5 pt-1">
            {guarantees.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="bg-card/55 border-border/60 flex items-start gap-3 rounded-xl border px-3.5 py-2.5"
                >
                  <Icon className="text-primary mt-0.5 size-4 shrink-0" />
                  <div className="space-y-0.5 text-xs sm:text-sm">
                    <p className="text-foreground font-medium">{item.title}</p>
                    <p className="text-muted-foreground text-xs leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="editorial-sheet bg-card overflow-hidden rounded-2xl border">
            <div className="border-border/70 flex items-center justify-between border-b px-5 py-3">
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
            <pre className="text-foreground/90 overflow-x-auto p-6 font-mono text-xs leading-relaxed">
              <code>{MCP_CONFIG_SNIPPET}</code>
            </pre>
            <div className="border-border/60 bg-surface/60 text-muted-foreground flex items-center justify-between border-t px-5 py-3 text-xs">
              <span>{isEn ? 'Built-in CLI Chat + Local MCP' : 'Chat CLI Integrado + MCP Local'}</span>
              <span className="font-mono">40+ tools · HTTP &amp; --stdio</span>
            </div>
          </div>
        </div>
      </div>

      {/* VISUAL SHOWCASE OF ACCEPTED AI MODELS & AGENTS */}
      <HomeProviderStrip isEn={isEn} />
    </section>
  )
}
