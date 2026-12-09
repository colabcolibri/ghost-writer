import { useState } from 'react'
import { CheckCircle2, ChevronDown, ChevronRight, Loader2, Wrench } from 'lucide-react'
import type { ChatToolActivity } from '@/lib/agent-chat-store'

interface ToolActivityListProps {
  tools: ChatToolActivity[]
  isEn: boolean
}

function friendlyToolName(raw: string, detail: string | undefined, isEn: boolean): string {
  const name = raw.replace(/^mcp__[^_]+__/, '').replace(/^gw_/, '')

  // Internal MCP schema reads from agy look cleaner when labeled clearly
  if (name === 'read_file' && detail?.endsWith('.json') && detail.startsWith('gw_')) {
    return isEn ? 'Loaded tool schema' : 'Carregou ferramenta MCP'
  }

  const map: Record<string, [string, string]> = {
    list_books: ['Listou livros', 'Listed books'],
    get_book_overview: ['Leu visão geral do livro', 'Read book overview'],
    get_chapter: ['Leu capítulo', 'Read chapter'],
    replace_in_chapter: ['Editou trecho', 'Edited passage'],
    save_chapter: ['Salvou capítulo', 'Saved chapter'],
    delete_chapter: ['Removeu capítulo', 'Deleted chapter'],
    get_characters: ['Consultou elenco', 'Checked cast'],
    upsert_character: ['Atualizou personagem', 'Updated character'],
    get_tags: ['Leu notas', 'Read notes'],
    add_mark: ['Criou nota', 'Added note'],
    update_mark: ['Atualizou nota', 'Updated note'],
    get_threads: ['Consultou fios & coerência', 'Checked threads & coherence'],
    upsert_thread: ['Mapeou fio narrativo', 'Mapped narrative thread'],
    report_coherence_issue: ['Registrou alerta de coerência', 'Logged coherence alert'],
    upsert_canon_fact: ['Registrou fato canônico', 'Recorded canon fact'],
    update_coherence_issue_status: ['Atualizou status do alerta', 'Updated alert status'],
    search_book: ['Buscou no livro', 'Searched book'],
    search_collection: ['Buscou na coleção', 'Searched collection'],
    history_log: ['Consultou histórico', 'Checked history'],
    list_knowledge_files: ['Listou arquivos de conhecimento', 'Listed knowledge files'],
    read_knowledge_file: ['Leu arquivo de conhecimento', 'Read knowledge file'],
    save_knowledge_file: ['Salvou arquivo de conhecimento', 'Saved knowledge file'],
    delete_knowledge_file: ['Removeu arquivo de conhecimento', 'Deleted knowledge file'],
    search_knowledge: ['Buscou no conhecimento', 'Searched knowledge'],
    read_file: ['Leu arquivo', 'Read file'],
    write_file: ['Escreveu arquivo', 'Wrote file'],
    list_resources: ['Consultou guias MCP', 'Checked MCP guides'],
    read_resource: ['Leu guia MCP', 'Read MCP guide'],
  }

  const found = map[name]
  if (found) return isEn ? found[1] : found[0]
  return name.replace(/_/g, ' ')
}

function formatDuration(ms?: number): string | null {
  if (!ms || ms < 50) return null
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export function ToolActivityList({ tools, isEn }: ToolActivityListProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  if (tools.length === 0) return null

  function toggle(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="bg-surface/50 divide-y rounded-xl border border-border/70">
      {tools.map((tool) => {
        const expanded = Boolean(expandedIds[tool.id])
        const hasDetails = Boolean(tool.input || tool.output || tool.name)
        const duration = formatDuration(tool.durationMs)
        const running = tool.status === 'running'

        return (
          <div key={tool.id} className="text-xs">
            <button
              type="button"
              onClick={() => hasDetails && toggle(tool.id)}
              className="hover:bg-accent/40 flex w-full items-center gap-2 px-3 py-2 text-left transition-colors cursor-pointer"
            >
              {running ? (
                <Loader2 className="text-primary size-3.5 shrink-0 animate-spin" />
              ) : tool.status === 'done' ? (
                <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Wrench className="text-muted-foreground size-3.5 shrink-0" />
              )}

              <span className="font-medium shrink-0">
                {friendlyToolName(tool.name, tool.detail, isEn)}
              </span>

              {tool.detail && (
                <span className="text-muted-foreground min-w-0 flex-1 truncate font-mono">
                  {tool.detail}
                </span>
              )}
              {!tool.detail && <span className="flex-1" />}

              {duration && (
                <span className="text-muted-foreground shrink-0 font-mono opacity-75">
                  {duration}
                </span>
              )}

              {hasDetails &&
                (expanded ? (
                  <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="text-muted-foreground size-3.5 shrink-0" />
                ))}
            </button>

            {expanded && (
              <div className="bg-background/60 space-y-2 border-t px-3 py-2.5">
                <div className="text-muted-foreground flex items-center justify-between gap-2 font-mono text-xs">
                  <span>{tool.name}</span>
                  {duration && <span>{duration}</span>}
                </div>

                {tool.input && (
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      {isEn ? 'Parameters' : 'Parâmetros'}
                    </p>
                    <pre className="bg-surface/80 max-h-36 overflow-auto rounded-lg border p-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {tool.input}
                    </pre>
                  </div>
                )}

                {tool.output && (
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      {isEn ? 'Result' : 'Retorno'}
                    </p>
                    <pre className="bg-surface/80 max-h-44 overflow-auto rounded-lg border p-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {tool.output}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
