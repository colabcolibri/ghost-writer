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
        'Lança um sub-agente especialista em paralelo em background sem bloquear a conversa principal (ex: geração de imagem, auditoria, revisão de escrita). Retorna imediatamente com o taskId.',
      inputSchema: {
        threadId: z.string().min(1).describe('ID da thread atual do Studio'),
        bookId: z.string().optional().describe('ID do livro em foco'),
        title: z.string().min(1).describe('Título curto da tarefa'),
        role: z.string().min(1).describe('Papel especialista do sub-agente'),
        prompt: z.string().min(1).describe('Instruções completas e autocontidas para o sub-agente'),
        providerId: z.enum(['agy', 'claude', 'gemini', 'codex']).optional(),
        model: z.string().optional(),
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
    'gw_get_subtasks',
    {
      title: 'Consultar ou listar sub-tasks',
      description:
        'Se taskId for informado, retorna os detalhes completos de uma sub-task; caso contrário, lista as sub-tasks filtrando por threadId, bookId ou status.',
      inputSchema: {
        taskId: z.string().optional(),
        threadId: z.string().optional(),
        bookId: z.string().optional(),
        status: z.enum(['running', 'done', 'error', 'cancelled']).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ taskId, threadId, bookId, status }) => {
      try {
        if (taskId) {
          const task = await getSubtask(taskId)
          if (!task) throw new Error(`Sub-task "${taskId}" não encontrada.`)
          return jsonResult(task)
        }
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
