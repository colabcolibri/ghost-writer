import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  diffBookHistory,
  listBookHistory,
  recordBookSnapshot,
  restoreBookSnapshot,
} from '../../core/book-history.ts'
import { resolveBookLocation } from '../../core/book-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function registerHistoryTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_history_log',
    {
      title: 'Histórico do livro (Git interno)',
      description: 'Lista os últimos snapshots/commits do repositório Git interno deste livro (books/<id>/.git).',
      inputSchema: {
        bookId: z.string().min(1),
        limit: z.number().int().min(1).max(100).optional().describe('Quantidade máxima (padrão: 25)'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, limit }) => {
      try {
        const loc = await resolveBookLocation(booksRoot, bookId)
        const entries = await listBookHistory(loc.gitRoot, limit ?? 25)
        return jsonResult({ scope: loc.collectionId ? 'collection' : 'book', entries })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_history_diff',
    {
      title: 'Comparar alterações (Diff)',
      description: 'Mostra as diferenças entre um snapshot/commit anterior e o estado atual (ou outro commit).',
      inputSchema: {
        bookId: z.string().min(1),
        fromRef: z.string().min(1).describe('Hash curto ou ref (ex: HEAD~1)'),
        toRef: z.string().optional().describe('Commit destino opcional (omita para comparar com working tree)'),
        filePath: z.string().optional().describe('Caminho relativo opcional (ex: chapters/cap-01.md)'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, fromRef, toRef, filePath }) => {
      try {
        const loc = await resolveBookLocation(booksRoot, bookId)
        const diff = await diffBookHistory(loc.gitRoot, fromRef, toRef, filePath)
        return jsonResult({ diff: diff || '(sem diferenças)' })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_history_mutate',
    {
      title: 'Criar snapshot ou restaurar versão (Git)',
      description:
        'Mutação de histórico Git interno: action="snapshot" (cria ponto de restauração manual) ou action="restore" (restaura arquivo ou livro inteiro para um ref, salvando safety snapshot antes).',
      inputSchema: {
        action: z.enum(['snapshot', 'restore']),
        bookId: z.string().min(1),
        message: z.string().optional().describe('[snapshot] Descrição curta do snapshot'),
        ref: z.string().optional().describe('[restore] Hash curto ou ref (ex: HEAD~1)'),
        filePath: z.string().optional().describe('[restore] Arquivo relativo opcional (omita para livro inteiro)'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({ action, bookId, message, ref, filePath }) => {
      try {
        const loc = await resolveBookLocation(booksRoot, bookId)
        if (action === 'snapshot') {
          const res = await recordBookSnapshot(loc.gitRoot, `[manual] ${message || 'snapshot'}`)
          return jsonResult(res)
        }
        if (!ref) throw new Error('Parâmetro "ref" é obrigatório para action="restore".')
        const res = await restoreBookSnapshot(loc.gitRoot, ref, filePath)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
