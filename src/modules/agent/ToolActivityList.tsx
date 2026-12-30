import { toolOutcome } from '@/lib/tool-outcome'
import { ScrollArea } from '@/components'
import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Layers,
  Loader2,
  Wrench,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components'
import type { BookKind } from '@/types/book'
import type { ChatToolActivity } from '@/lib/agent-chat-store'
import type { AgentSubtaskRecord } from '@/lib/agent-repository'
import {
  computeSubtaskDisplayStatus,
  extractSubagentInputMeta,
  findLinkedSubtask,
  isAsyncLaunchSubagentToolName,
  isSubagentToolName,
  type SubtaskDisplayStatus,
} from './agent-work-status'

interface ToolActivityListProps {
  tools: ChatToolActivity[]
  isEn: boolean
  bookKind?: BookKind
  subtasks?: AgentSubtaskRecord[]
  onOpenSubtasksHistory?: () => void
}

function friendlyToolName(
  raw: string,
  detail: string | undefined,
  isEn: boolean,
  bookKind?: BookKind,
): string {
  const name = raw.replace(/^mcp__[^_]+__/, '').replace(/^gw_/, '')

  // Internal MCP schema reads from agy look cleaner when labeled clearly
  if (name === 'read_file' && detail?.endsWith('.json') && detail.startsWith('gw_')) {
    return isEn ? 'Loaded tool schema' : 'Carregou ferramenta MCP'
  }

  const isNonFiction = bookKind === 'nonfiction'
  const map: Record<string, [string, string]> = {
    ext_list_servers: ['Consultou conexões MCP', 'Listed MCP connections'],
    ext_register_server: ['Cadastrou MCP pendente', 'Registered pending MCP'],
    ext_inspect_tools: ['Consultou ferramentas externas', 'Inspected external tools'],
    ext_call_tool: ['Chamou ferramenta externa', 'Called external tool'],
    narrative: ['Consultou o livro-jogo','Read gamebook'],
    narrative_propose:['Verificou proposta de livro-jogo','Checked gamebook proposal'],
    narrative_save:['Executou gravação de livro-jogo','Ran gamebook save'],
    narrative_review:['Editou revisão de cena','Edited scene review'],
    narrative_export:['Preparou edição de livro-jogo','Prepared gamebook edition'],
    execute: ['Combinou leituras', 'Combined reads'],
    discover: ['Localizou ferramentas', 'Found tools'],
    describe: ['Consultou instruções', 'Checked tool details'],
    action: ['Executou uma operação', 'Ran an operation'],
    read_skill: ['Consultou uma habilidade', 'Read a skill'],
    editorial_memory: ['Consultou a memória editorial', 'Checked editorial memory'],
    review_overview: ['Analisou a estrutura editorial', 'Checked editorial structure'],
    propose_edit: ['Preparou uma proposta', 'Prepared a proposal'],
    list_books: ['Listou livros', 'Listed books'],
    get_book_overview: ['Leu visão geral do livro', 'Read book overview'],
    update_book_layout: ['Atualizou estilo/layout do livro', 'Updated book layout & image style'],
    get_chapter: ['Leu capítulo', 'Read chapter'],
    replace_in_chapter: ['Editou trecho', 'Edited passage'],
    save_chapter: ['Salvou capítulo', 'Saved chapter'],
    delete_chapter: ['Removeu capítulo', 'Deleted chapter'],
    get_characters: isNonFiction
      ? ['Consultou conceitos e práticas', 'Checked concepts & practices']
      : ['Consultou elenco', 'Checked cast'],
    upsert_character: isNonFiction
      ? ['Atualizou conceito/prática', 'Updated concept/practice']
      : ['Atualizou personagem', 'Updated character'],
    get_concepts: ['Consultou conceitos e práticas', 'Checked concepts & practices'],
    upsert_concept: ['Atualizou conceito/prática', 'Updated concept/practice'],
    delete_concept: ['Removeu conceito/prática', 'Deleted concept/practice'],
    get_tags: ['Leu notas', 'Read notes'],
    add_mark: ['Criou nota', 'Added note'],
    update_mark: ['Atualizou nota', 'Updated note'],
    get_threads: isNonFiction
      ? ['Consultou pilares & coerência', 'Checked pillars & coherence']
      : ['Consultou fios & coerência', 'Checked threads & coherence'],
    upsert_thread: isNonFiction
      ? ['Mapeou pilar/argumento', 'Mapped pillar/argument']
      : ['Mapeou fio narrativo', 'Mapped narrative thread'],
    report_coherence_issue: ['Registrou alerta de coerência', 'Logged coherence alert'],
    upsert_canon_fact: isNonFiction
      ? ['Registrou princípio/definição', 'Recorded principle/definition']
      : ['Registrou fato canônico', 'Recorded canon fact'],
    update_coherence_issue_status: ['Atualizou status do alerta', 'Updated alert status'],
    search_book: ['Buscou no livro', 'Searched book'],
    search_collection: ['Buscou na coleção', 'Searched collection'],
    history_log: ['Consultou histórico', 'Checked history'],
    list_knowledge_files: ['Listou arquivos de conhecimento', 'Listed knowledge files'],
    read_knowledge_file: ['Leu arquivo de conhecimento', 'Read knowledge file'],
    save_knowledge_file: ['Salvou arquivo de conhecimento', 'Saved knowledge file'],
    delete_knowledge_file: ['Removeu arquivo de conhecimento', 'Deleted knowledge file'],
    search_knowledge: ['Buscou no conhecimento', 'Searched knowledge'],
    semantic_search: ['Busca semântica vetorial', 'Semantic vector search'],
    vector_analysis: ['Analisou vetores do livro', 'Analyzed book vectors'],
    read_file: ['Leu arquivo', 'Read file'],
    write_file: ['Escreveu arquivo', 'Wrote file'],
    list_resources: ['Consultou guias MCP', 'Checked MCP guides'],
    read_resource: ['Leu guia MCP', 'Read MCP guide'],
    spawn_subtask: ['Trabalho paralelo', 'Parallel task'],
    list_subtasks: ['Consultou trabalhos', 'Checked tasks'],
    get_subtask: ['Leu retorno de trabalho', 'Read task result'],
    cancel_subtask: ['Cancelou trabalho', 'Cancelled task'],
    invoke_subagent: ['Trabalho', 'Task'],
    task: ['Trabalho', 'Task'],
    agent: ['Trabalho', 'Task'],
    spawn_agent: ['Trabalho', 'Task'],
  }

  const found = map[name.toLowerCase()] || map[name]
  if (found) return isEn ? found[1] : found[0]
  return name.replace(/_/g, ' ')
}

function subtaskBadgeMeta(status: SubtaskDisplayStatus, isEn: boolean): {
  label: string
  className: string
} {
  switch (status) {
    case 'running':
      return {
        label: isEn ? 'Running' : 'Em andamento',
        className: 'border-sky-500/35 bg-sky-500/10 text-sky-600 dark:text-sky-400',
      }
    case 'pending':
      return {
        label: isEn ? 'Pending' : 'Pendente',
        className: 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400',
      }
    case 'done':
      return {
        label: isEn ? 'Done' : 'Concluído',
        className: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      }
    case 'error':
      return {
        label: isEn ? 'Error' : 'Erro',
        className: 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400',
      }
    case 'cancelled':
      return {
        label: isEn ? 'Cancelled' : 'Cancelado',
        className: 'border-border bg-muted/60 text-muted-foreground',
      }
  }
}

function formatDuration(ms?: number): string | null {
  if (!ms || ms < 50) return null
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

export function ToolActivityList({
  tools,
  isEn,
  bookKind,
  subtasks = [],
  onOpenSubtasksHistory,
}: ToolActivityListProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  if (tools.length === 0) return null

  function toggle(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="bg-surface/50 divide-y rounded-xl border border-border/70">
      {tools.map((tool) => {
        const expanded = Boolean(expandedIds[tool.id])
        const outcome = toolOutcome(tool)
        const failed = outcome === 'error' || outcome === 'denied'
        const unconfirmed = !failed && tool.status === 'unconfirmed'
        const isSubagent = !unconfirmed && isSubagentToolName(tool.name)
        const isAsyncLauncher = isAsyncLaunchSubagentToolName(tool.name)
        const linkedSubtask = isSubagent ? findLinkedSubtask(tool, subtasks) : undefined
        const subagentMeta = isSubagent ? extractSubagentInputMeta(tool) : undefined
        const linkedStatus: SubtaskDisplayStatus | null = linkedSubtask
          ? computeSubtaskDisplayStatus(linkedSubtask)
          : isSubagent
            ? tool.status === 'running'
              ? 'running'
              : isAsyncLauncher && !tool.output
                ? 'pending'
                : 'done'
            : null

        const hasDetails = Boolean(tool.input || tool.output || tool.name || linkedSubtask)
        const duration = formatDuration(linkedSubtask?.durationMs ?? tool.durationMs)
        const running = !failed && (linkedStatus ? linkedStatus === 'running' : tool.status === 'running')
        const displayDetail =
          linkedSubtask?.title ||
          subagentMeta?.title ||
          subagentMeta?.role ||
          subagentMeta?.typeName ||
          tool.detail || (unconfirmed ? tool.name : undefined)
        const statusBadge = linkedStatus ? subtaskBadgeMeta(linkedStatus, isEn) : null

        return (
          <div key={tool.id} className="text-xs">
            <button
              type="button"
              onClick={() => hasDetails && toggle(tool.id)}
              className="hover:bg-accent/40 flex w-full items-center gap-2 px-3 py-2 text-left transition-colors cursor-pointer"
            >
              {unconfirmed ? (
                <Clock className="size-3.5 shrink-0 text-amber-600" />
              ) : running ? (
                <Loader2 className="text-primary size-3.5 shrink-0 animate-spin" />
              ) : outcome === 'denied' || outcome === 'error' || linkedStatus === 'error' || linkedStatus === 'cancelled' ? (
                <XCircle className="size-3.5 shrink-0 text-rose-500" />
              ) : linkedStatus === 'pending' ? (
                <Clock className="size-3.5 shrink-0 text-amber-500" />
              ) : outcome === 'confirmed' || linkedStatus === 'done' ? (
                <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Wrench className="text-muted-foreground size-3.5 shrink-0" />
              )}

              <span className="font-medium shrink-0">
                {unconfirmed ? (isEn ? 'Unconfirmed' : 'Sem confirmação') : outcome === 'denied' ? (isEn ? 'Access denied' : 'Acesso bloqueado')
                  : outcome === 'error' ? (isEn ? 'Operation failed' : 'Operação falhou')
                  : outcome === 'unknown' && tool.name.endsWith('gw_get_book_overview')
                    ? (isEn ? 'Requested book overview' : 'Solicitou visão geral do livro')
                    : friendlyToolName(tool.name, tool.detail, isEn, bookKind)}
              </span>

              {displayDetail && (
                <span className="text-muted-foreground min-w-0 flex-1 truncate font-mono">
                  {displayDetail}
                </span>
              )}
              {!displayDetail && <span className="flex-1" />}

              {statusBadge && (
                <Badge
                  variant="outline"
                  className={`shrink-0 px-1.5 py-0 text-xs font-medium ${statusBadge.className}`}
                >
                  {statusBadge.label}
                </Badge>
              )}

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
                  <span className="truncate">
                    {tool.name}
                    {linkedSubtask?.subagentType || subagentMeta?.typeName
                      ? ` · ${linkedSubtask?.subagentType || subagentMeta?.typeName}`
                      : ''}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {duration && <span>{duration}</span>}
                    {linkedSubtask && onOpenSubtasksHistory && (
                      <button
                        type="button"
                        onClick={onOpenSubtasksHistory}
                        className="text-primary hover:underline inline-flex items-center gap-1 font-sans text-xs font-medium cursor-pointer"
                      >
                        <Layers className="size-3" />
                        {isEn ? 'Open history' : 'Ver histórico'}
                      </button>
                    )}
                  </div>
                </div>

                {linkedSubtask && (linkedSubtask.steps ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {(linkedSubtask.steps ?? []).map((st) => (
                      <Badge
                        key={st.id}
                        variant="secondary"
                        className="font-mono text-xs font-normal"
                      >
                        {st.name}
                        {st.detail ? `: ${st.detail.slice(0, 28)}` : ''}
                      </Badge>
                    ))}
                  </div>
                )}

                {linkedSubtask?.error && (
                  <p className="text-destructive text-xs leading-relaxed">{linkedSubtask.error}</p>
                )}

                {linkedSubtask?.result && (
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      {isEn ? 'Task summary' : 'Resumo do trabalho'}
                    </p>
                    <ScrollArea className="min-h-0 max-h-44">
                      <pre className="bg-surface/80 rounded-lg border p-2 font-sans text-xs leading-relaxed whitespace-pre-wrap break-words">
                        {linkedSubtask.result}
                      </pre>
                    </ScrollArea>
                  </div>
                )}

                {tool.input && (
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      {isEn ? 'Parameters' : 'Parâmetros'}
                    </p>
                    <ScrollArea className="min-h-0 max-h-36">
                      <pre className="bg-surface/80 rounded-lg border p-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                        {tool.input}
                      </pre>
                    </ScrollArea>
                  </div>
                )}

                {tool.output && !linkedSubtask?.result && (
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs font-medium">
                      {isEn ? 'Result' : 'Retorno'}
                    </p>
                    <ScrollArea className="min-h-0 max-h-44">
                      <pre className="bg-surface/80 rounded-lg border p-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                        {tool.output}
                      </pre>
                    </ScrollArea>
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
