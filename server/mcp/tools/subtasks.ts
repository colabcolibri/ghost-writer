import type { McpBookScope } from '../scope-guard.ts'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { cancelSubtask, getSubtask, listSubtasks, type AgentProviderId } from '@ghost/engine'
import { spawnBookSubtask as spawnSubtask } from '../../core/book-agent.ts'
import { errorResult, jsonResult, requireField } from '../helpers.ts'

export function registerSubtaskTools(
  server: McpServer,
  booksRoot: string,
  mcpUrl = 'http://127.0.0.1:6010/mcp',
  scope?: McpBookScope,
): void {
  async function scopedTask(id: string) {
    const task = await getSubtask(id)
    if (
      !task ||
      (scope && (!task.bookId || !scope.allowedBookIds.has(task.bookId) || task.source !== 'gw'))
    )
      throw Error('Sub-task indisponível neste escopo.')
    return task
  }
  server.registerTool(
    'gw_get_subtasks',
    {
      title: 'Consultar ou listar sub-tasks',
      description:
        'Se taskId for informado, retorna os detalhes completos de uma sub-task; caso contrário, lista as sub-tasks filtrando por threadId, bookId ou status.',
      inputSchema: {
        taskId: z.string().optional(),
        threadId: z.string().optional(),
        bookId: z.string().trim().min(1).optional(),
        status: z.enum(['running', 'done', 'error', 'cancelled']).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ taskId, threadId, bookId, status }) => {
      try {
        if (taskId) {
          return jsonResult(await scopedTask(taskId))
        }
        const records = await listSubtasks({ threadId, bookId: bookId ?? scope?.scopeBookId, status })
        const tasks = scope
          ? records.filter((t) => t.source === 'gw' && t.bookId && scope.allowedBookIds.has(t.bookId))
          : records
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
    'gw_mutate_subtask',
    {
      title: 'Disparar ou cancelar sub-task em paralelo',
      description:
        'Mutação unificada de subagentes em background: action="spawn" (lança sub-agente paralelo e retorna taskId imediatamente) ou action="cancel" (interrompe por taskId).',
      inputSchema: {
        action: z.enum(['spawn', 'cancel']),
        taskId: z.string().optional().describe('[cancel] ID da sub-task'),
        threadId: z.string().optional().describe('[spawn] ID da thread atual do Studio'),
        bookId: z.string().trim().min(1).optional().describe('[spawn] ID do livro em foco'),
        title: z.string().optional().describe('[spawn] Título curto da tarefa'),
        role: z.string().optional().describe('[spawn] Papel especialista do sub-agente'),
        prompt: z.string().optional().describe('[spawn] Instruções completas e autocontidas'),
        providerId: z.enum(['agy', 'claude', 'gemini', 'codex']).optional(),
        model: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ action, taskId, threadId, bookId, title, role, prompt, providerId, model }) => {
      try {
        if (action === 'cancel') {
          const id = requireField(taskId, 'taskId', 'action="cancel"')
          await scopedTask(id)
          const task = await cancelSubtask(id)
          if (!task) throw new Error(`Sub-task "${id}" não encontrada.`)
          return jsonResult({ ok: true, taskId: task.id, status: task.status })
        }

        const reqThreadId = requireField(threadId, 'threadId', 'action="spawn"')
        const reqTitle = requireField(title, 'title', 'action="spawn"')
        const reqRole = requireField(role, 'role', 'action="spawn"')
        const reqPrompt = requireField(prompt, 'prompt', 'action="spawn"')

        const record = await spawnSubtask({
          threadId: reqThreadId,
          bookId: bookId ?? scope?.scopeBookId,
          title: reqTitle,
          role: reqRole,
          prompt: reqPrompt,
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
}
