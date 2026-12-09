import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  createBook,
  deletePart,
  getBookOverview,
  listBooks,
  searchBook,
  updateBookMeta,
  updateTranslationMeta,
  upsertPart,
  type BookMetaFile,
} from '../../core/book-service.ts'
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'

export function registerBookTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_list_books',
    {
      title: 'Listar livros',
      description: 'Lista todos os livros disponíveis na pasta ativa com título, contagem de capítulos e palavras.',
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
    'gw_create_book',
    {
      title: 'Criar novo livro',
      description: 'Cria um novo livro já estruturado com as 3 seções canônicas (Pré-textual, Textual, Pós-textual) e capítulo inicial.',
      inputSchema: {
        title: z.string().min(1),
        subtitle: z.string().optional(),
        author: z.string().optional(),
        description: z.string().optional(),
        bookKind: z.enum(['fiction', 'nonfiction']).optional().describe('Tipo do livro: fiction (padrão) ou nonfiction'),
        targetWords: z.number().int().positive().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      try {
        const created = await createBook(booksRoot, input)
        return withBookSnapshot(booksRoot, created.id, `[mcp] create_book: ${input.title}`, async () => created)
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
    'gw_search_book',
    {
      title: 'Buscar no livro',
      description: 'Busca palavras ou trechos em todos os capítulos do livro (ou em uma tradução via lang) retornando snippets e índices.',
      inputSchema: {
        bookId: z.string().min(1),
        query: z.string().min(2),
        lang: z.string().optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, query, lang }) => {
      try {
        const results = await searchBook(booksRoot, bookId, query, lang)
        return jsonResult({ count: results.length, results })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_book_meta',
    {
      title: 'Atualizar metadados do livro',
      description: 'Atualiza o book.json de um livro existente.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        meta: z.record(z.string(), z.unknown()).describe('Objeto completo de book.json atualizado'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, meta }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_meta', async () => {
          const result = await updateBookMeta(booksRoot, bookId, meta as BookMetaFile)
          return { ok: true, updatedAt: result.updatedAt }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_part',
    {
      title: 'Criar ou atualizar Parte (Corpo)',
      description: 'Cria ou renomeia/reordena uma Parte dentro do corpo (Textual) do livro em book.json.',
      inputSchema: {
        bookId: z.string().min(1),
        partId: z.string().min(1).describe('ID da parte (ex: parte-1, parte-2)'),
        title: z.string().min(1).describe('Título da parte (ex: Parte II — A Guilda)'),
        order: z.number().int().positive().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, partId, title, order }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] upsert_part: ${partId}`, async () =>
          upsertPart(booksRoot, bookId, { id: partId, title, order }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_part',
    {
      title: 'Excluir Parte (Corpo)',
      description: 'Remove uma Parte vazia do book.json (falha se houver capítulos vinculados).',
      inputSchema: {
        bookId: z.string().min(1),
        partId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, partId }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_part: ${partId}`, async () =>
          deletePart(booksRoot, bookId, partId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_translation_meta',
    {
      title: 'Atualizar metadados de tradução',
      description: 'Adiciona ou atualiza uma edição traduzida (ex: en, es) em book.json -> translations.',
      inputSchema: {
        bookId: z.string().min(1),
        code: z.string().min(2).describe('Código do idioma (ex: en)'),
        label: z.string().min(1).describe('Rótulo exibido (ex: English)'),
        title: z.string().optional(),
        subtitle: z.string().optional(),
        description: z.string().optional(),
        chapterTitles: z.record(z.string(), z.string()).optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, ...translation }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] update_translation_meta: ${translation.code}`,
          async () => updateTranslationMeta(booksRoot, bookId, translation),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
