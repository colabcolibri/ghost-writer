import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  mutateKnowledge,
  listKnowledgeFiles,
  readKnowledgeFile,
  searchKnowledgeFiles,
} from '../../core/knowledge-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function registerKnowledgeTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_list_knowledge_files',
    {
      title: 'Listar arquivos de conhecimento',
      description:
        'Lista os arquivos de referência/conhecimento (DOCX, DOC, PDF, TXT, MD, CSV, JSON, YAML) da pasta conhecimento/ do livro e da coleção.',
      inputSchema: {
        bookId: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await listKnowledgeFiles(booksRoot, bookId))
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
        'Lê o conteúdo de um arquivo da pasta conhecimento/ (Word DOC/DOCX e PDF com texto extraído, MD, TXT, CSV, JSON). Suporta paginação via offset e maxChars.',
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
        return jsonResult(
          await readKnowledgeFile(booksRoot, bookId, path, scope, { offset, maxChars }),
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
        'Pesquisa literal em todos os arquivos de conhecimento/referência (DOCX, DOC, PDF, CSV, MD, TXT, JSON) do livro e da coleção.',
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

  server.registerTool(
    'gw_mutate_knowledge',
    {
      title: 'Salvar, mover ou remover arquivo de conhecimento',
      description:
        'Use save para criar/editar e delete para remover. Só com pedido explícito, use move com path e expectedRevision=updatedAt do livro para mover à coleção sem sobrescrever. Use o escopo retornado na próxima edição.',
      inputSchema: {
        action: z.enum(['save', 'move', 'delete']),
        bookId: z.string().min(1),
        path: z.string().min(1),
        content: z.string().optional().describe('[save] Conteúdo do arquivo'),
        scope: z.enum(['book', 'collection']).optional(),
        expectedRevision: z.string().min(1).optional(),
        createOnly: z.boolean().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ action, bookId, path, content, scope, expectedRevision, createOnly }) => {
      try {
        if (action === 'move') {
          if (!expectedRevision || scope === 'collection')
            throw Error('Informe a revisão do arquivo do livro.')
          return jsonResult(
            await mutateKnowledge(booksRoot, bookId, { action, path, expectedRevision }),
          )
        }
        if (action === 'save' && content === undefined) throw Error('Informe o conteúdo a salvar.')
        return jsonResult(
          await mutateKnowledge(
            booksRoot,
            bookId,
            action === 'save'
              ? { action, path, scope, content: content!, createOnly, expectedRevision }
              : { action, path, scope, expectedRevision },
          ),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
