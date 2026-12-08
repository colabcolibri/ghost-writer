import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  getBookOverview,
  listBooks,
  updateBookMeta,
  type BookMetaFile,
} from '../../core/book-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function registerBookTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_list_books',
    {
      title: 'Listar livros',
      description: 'Lista todos os livros disponíveis na pasta books/ com título, contagem de capítulos e palavras.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const books = await listBooks(booksRoot)
        return jsonResult({ books })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_book_overview',
    {
      title: 'Visão geral do livro',
      description:
        'Retorna metadados, partes e índice de capítulos (ID, título, status e palavras) de um livro sem carregar o conteúdo completo.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro (ex: a-arte-da-escuta)'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const overview = await getBookOverview(booksRoot, bookId)
        if (!overview) {
          return errorResult(`Livro "${bookId}" não encontrado.`)
        }
        return jsonResult(overview)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_book_meta',
    {
      title: 'Atualizar metadados do livro',
      description: 'Atualiza o book.json de um livro existente (título, subtítulo, partes, ordem ou status de capítulos).',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        meta: z.record(z.string(), z.unknown()).describe('Objeto completo de book.json atualizado'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, meta }) => {
      try {
        const result = await updateBookMeta(booksRoot, bookId, meta as BookMetaFile)
        return jsonResult({ ok: true, updatedAt: result.updatedAt })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
