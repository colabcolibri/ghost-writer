import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  deleteKnowledgeFile,
  listKnowledgeFiles,
  readKnowledgeFile,
  saveKnowledgeFile,
  searchKnowledgeFiles,
} from '../../core/knowledge-service.ts'
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'

export function registerKnowledgeTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_list_knowledge_files',
    {
      title: 'Listar arquivos de conhecimento da história',
      description:
        'Lista os arquivos de referência/conhecimento (PDF, TXT, MD, CSV, JSON, YAML) da pasta conhecimento/ do livro e da coleção.',
      inputSchema: {
        bookId: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const result = await listKnowledgeFiles(booksRoot, bookId)
        return jsonResult(result)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_read_knowledge_file',
    {
      title: 'Ler arquivo de conhecimento',
      description:
        'Lê o conteúdo de um arquivo da pasta conhecimento/ (PDF com texto extraído automaticamente, MD, TXT, CSV, JSON). Para arquivos longos/PDFs, retorna trechos paginados (use offset e maxChars para continuar a leitura).',
      inputSchema: {
        bookId: z.string().min(1),
        path: z.string().min(1),
        scope: z.enum(['book', 'collection']).optional(),
        offset: z.number().int().min(0).optional(),
        maxChars: z.number().int().min(1000).max(80000).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, path, scope, offset, maxChars }) => {
      try {
        const file = await readKnowledgeFile(booksRoot, bookId, path, scope, {
          offset,
          maxChars,
        })
        return jsonResult(file)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_knowledge_file',
    {
      title: 'Criar ou atualizar arquivo de conhecimento',
      description:
        'Salva um arquivo de texto ou dados (MD, TXT, CSV, JSON) na pasta conhecimento/ do livro ou coleção.',
      inputSchema: {
        bookId: z.string().min(1),
        path: z.string().min(1),
        content: z.string(),
        scope: z.enum(['book', 'collection']).optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, path, content, scope }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] save_knowledge: ${path}`,
          async () => {
            const file = await saveKnowledgeFile(booksRoot, bookId, path, content, scope)
            return { ok: true, file }
          },
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_knowledge_file',
    {
      title: 'Remover arquivo de conhecimento',
      description: 'Remove um arquivo da pasta conhecimento/ do livro ou coleção.',
      inputSchema: {
        bookId: z.string().min(1),
        path: z.string().min(1),
        scope: z.enum(['book', 'collection']).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, path, scope }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] delete_knowledge: ${path}`,
          async () => deleteKnowledgeFile(booksRoot, bookId, path, scope),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_search_knowledge',
    {
      title: 'Buscar nos arquivos de conhecimento',
      description:
        'Pesquisa um termo em todos os arquivos de conhecimento/referência (PDF, CSV, MD, TXT, JSON) do livro e da coleção.',
      inputSchema: {
        bookId: z.string().min(1),
        query: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, query }) => {
      try {
        const results = await searchKnowledgeFiles(booksRoot, bookId, query)
        return jsonResult({ query, results })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
