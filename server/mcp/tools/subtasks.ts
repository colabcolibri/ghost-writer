import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  cancelSubtask,
  getSubtask,
  listSubtasks,
  spawnSubtask,
} from '../../core/agent/subtask-manager.ts'
import type { AgentProviderId } from '../../core/agent/types.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function registerSubtaskTools(
  server: McpServer,
  booksRoot: string,
  mcpUrl = 'http://127.0.0.1:6010/mcp',
): void {
  server.registerTool(
    'gw_spawn_subtask',
    {
      title: 'Disparar sub-task em paralelo (background)',
      description:
        'Lança um sub-agente especialista em paralelo em background sem bloquear a conversa principal (ex: geração de imagem, auditoria específica, pesquisa de capítulos). Retorna imediatamente com o taskId; o resultado fica salvo no histórico e é entregue na thread quando concluir.',
      inputSchema: {
        threadId: z
          .string()
          .min(1)
          .describe('ID da thread atual do Studio (informado no contexto vivo)'),
        bookId: z.string().optional().describe('ID do livro em foco'),
        title: z
          .string()
          .min(1)
          .describe('Título curto da tarefa (ex: "Gerar cena do Cap. 5", "Auditar linha do tempo")'),
        role: z
          .string()
          .min(1)
          .describe('Papel especialista do sub-agente (ex: "Ilustrador", "Auditor", "Pesquisador")'),
        prompt: z
          .string()
          .min(1)
          .describe('Instruções completas e autocontidas para o sub-agente executar'),
        providerId: z
          .enum(['agy', 'claude', 'gemini', 'codex'])
          .optional()
          .describe('Provedor CLI específico (opcional; padrão usa o primeiro provedor autenticado)'),
        model: z.string().optional().describe('Modelo específico (opcional)'),
      },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ threadId, bookId, title, role, prompt, providerId, model }) => {
      try {
        const record = await spawnSubtask({
          threadId,
          bookId,
          title,
          role,
          prompt,
          providerId: providerId as AgentProviderId | undefined,
          model,
          booksRoot,
          mcpUrl,
        })
        return jsonResult({
          ok: true,
          taskId: record.id,
          status: record.status,
          providerId: record.providerId,
          title: record.title,
          role: record.role,
          message:
            'Sub-task iniciada em background. Você pode continuar conversando com o autor; o resultado será entregue automaticamente assim que concluir.',
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_list_subtasks',
    {
      title: 'Listar sub-tasks da thread ou livro',
      description:
        'Lista sub-tasks em andamento e histórico de sub-tasks concluídas/canceladas, opcionalmente filtrando por threadId ou bookId.',
      inputSchema: {
        threadId: z.string().optional(),
        bookId: z.string().optional(),
        status: z.enum(['running', 'done', 'error', 'cancelled']).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ threadId, bookId, status }) => {
      try {
        const tasks = await listSubtasks({ threadId, bookId, status })
        return jsonResult({
          count: tasks.length,
          runningCount: tasks.filter((t) => t.status === 'running').length,
          tasks: tasks.map((t) => ({
            id: t.id,
            threadId: t.threadId,
            bookId: t.bookId,
            title: t.title,
            role: t.role,
            providerId: t.providerId,
            status: t.status,
            createdAt: t.createdAt,
            finishedAt: t.finishedAt,
            durationMs: t.durationMs,
            stepsCount: t.steps.length,
            resultPreview: t.result ? t.result.slice(0, 300) : undefined,
            error: t.error,
          })),
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_subtask',
    {
      title: 'Consultar detalhes de uma sub-task',
      description: 'Retorna o registro completo, passos executados e resultado final de uma sub-task pelo taskId.',
      inputSchema: {
        taskId: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ taskId }) => {
      try {
        const task = await getSubtask(taskId)
        if (!task) throw new Error(`Sub-task "${taskId}" não encontrada.`)
        return jsonResult(task)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_cancel_subtask',
    {
      title: 'Cancelar sub-task em execução',
      description: 'Interrompe uma sub-task em andamento pelo taskId.',
      inputSchema: {
        taskId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ taskId }) => {
      try {
        const task = await cancelSubtask(taskId)
        if (!task) throw new Error(`Sub-task "${taskId}" não encontrada.`)
        return jsonResult({ ok: true, id: task.id, status: task.status })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
