import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useI18n } from '@/i18n'

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "ghost-writer": {
      "url": "http://127.0.0.1:6010/mcp"
    }
  }
}`

export function HomeMcpSection() {
  const { t } = useI18n()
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

  return (
    <section id="mcp" className="py-16 md:py-24">
      <div className="grid items-center gap-12 lg:grid-cols-12">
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
          <div className="text-muted-foreground space-y-2 border-l pl-4 text-sm">
            <p>
              {t('home.mcpPoint1')}
              <sup className="text-primary ml-1 font-semibold">*</sup>
            </p>
            <p>
              {t('home.mcpPoint2')}
              <sup className="text-primary ml-1 font-semibold">*</sup>
            </p>
            <p>
              {t('home.mcpPoint3')}
              <sup className="text-primary ml-1 font-semibold">*</sup>
            </p>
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
              <span>Antigravity · Cursor · Claude · Codex · VS Code</span>
              <span className="font-mono">40+ tools · HTTP &amp; --stdio</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-border/60 bg-surface/50 mt-10 rounded-2xl border px-6 py-5">
        <p className="text-muted-foreground text-base leading-relaxed">
          <span className="text-primary font-serif mr-1.5 font-semibold italic">
            * {t('home.mcpFootnoteLabel')}
          </span>
          {t('home.mcpFootnoteBody')}
        </p>
      </div>
    </section>
  )
}
