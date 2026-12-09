import type { ReactNode } from 'react'

interface ProviderItem {
  id: string
  name: string
  mode: string
  accentClass: string
  icon: ReactNode
}

const PROVIDERS: ProviderItem[] = [
  {
    id: 'claude',
    name: 'Claude',
    mode: 'CLI · MCP',
    accentClass: 'group-hover:text-amber-400',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
      </svg>
    ),
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    mode: 'CLI · MCP',
    accentClass: 'group-hover:text-emerald-400',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2.8 19.8 7.3 19.8 16.7 12 21.2 4.2 16.7 4.2 7.3" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    id: 'gemini',
    name: 'Gemini',
    mode: 'CLI · MCP',
    accentClass: 'group-hover:text-sky-400',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="currentColor">
        <path d="M12 2.5C13.2 8.1 15.9 10.8 21.5 12c-5.6 1.2-8.3 3.9-9.5 9.5C10.8 15.9 8.1 13.2 2.5 12c5.6-1.2 8.3-3.9 9.5-9.5Z" />
      </svg>
    ),
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    mode: 'CLI · MCP',
    accentClass: 'group-hover:text-violet-400',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3.5 19.5 19h-4.2L12 12.2 8.7 19H4.5L12 3.5Z" />
        <path d="M8.5 15.5h7" />
      </svg>
    ),
  },
  {
    id: 'cursor',
    name: 'Cursor',
    mode: 'MCP',
    accentClass: 'group-hover:text-foreground',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 4l14 7-6.2 2.2L10.5 19.5 5 4Z" />
      </svg>
    ),
  },
  {
    id: 'vscode',
    name: 'VS Code',
    mode: 'MCP',
    accentClass: 'group-hover:text-blue-400',
    icon: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.5 3.5 21 5.2v13.6l-3.5 1.7-9-8.5 9-8.5Z" />
        <path d="M3.5 8.5 8.5 12l-5 3.5" />
      </svg>
    ),
  },
]

interface HomeProviderStripProps {
  isEn: boolean
  compact?: boolean
}

export function HomeProviderStrip({ isEn, compact = false }: HomeProviderStripProps) {
  if (compact) {
    return (
      <div className="mt-8 flex flex-col items-center gap-3 text-center">
        <span className="text-muted-foreground text-[11px] font-medium tracking-[0.2em] uppercase">
          {isEn ? 'Works natively with your favorite AI' : 'Funciona nativamente com sua IA favorita'}
        </span>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {PROVIDERS.map((p) => (
            <div
              key={p.id}
              className="group border-border/60 bg-card/55 hover:border-border hover:bg-card inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition-all"
            >
              <span className={`text-muted-foreground transition-colors ${p.accentClass}`}>
                {p.icon}
              </span>
              <span className="text-foreground/90 font-medium">{p.name}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-muted-foreground text-[11px] font-medium tracking-[0.2em] uppercase">
        {isEn ? 'Compatible models & AI agents' : 'Modelos e agentes compatíveis'}
      </p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {PROVIDERS.map((p) => (
          <div
            key={p.id}
            className="group border-border/65 bg-card/65 hover:border-primary/40 hover:bg-card flex flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center transition-all duration-300 hover:-translate-y-0.5"
          >
            <span
              className={`border-border/60 bg-background/80 text-muted-foreground flex size-9 items-center justify-center rounded-lg border transition-colors ${p.accentClass}`}
            >
              {p.icon}
            </span>
            <div className="space-y-0.5">
              <p className="text-foreground text-xs font-medium">{p.name}</p>
              <p className="text-muted-foreground font-mono text-[10px]">{p.mode}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
