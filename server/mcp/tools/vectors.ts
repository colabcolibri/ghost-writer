import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  analyzeBookVectors,
  searchBookVectors,
  syncBookVectorIndex,
} from '../../core/vectors/vector-index-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function vectorPage(
  report: Awaited<ReturnType<typeof analyzeBookVectors>>,
  includeChunks = false,
  offset = 0,
  limit = 120,
) {
  const { chunks, conceptCoverage, ...rest } = report
  const end = offset + limit
  return {
    ...rest,
    ...(includeChunks ? { chunks } : {}),
    conceptCoverage: conceptCoverage.slice(offset, end),
    coverageTotal: conceptCoverage.length,
    nextOffset: end < conceptCoverage.length ? end : null,
  }
}

export function registerVectorTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_semantic_search',
    {
      title: 'Busca semântica por vetores (Não-Ficção)',
      description:
        'Busca por SIGNIFICADO nos capítulos, conceitos e base de conhecimento de um livro de Não-Ficção usando embeddings locais (1024d). Use para encontrar ideias, temas ou argumentos mesmo sem repetir as palavras exatas (para match literal antes de editar, use gw_search_book).',
      inputSchema: {
        bookId: z.string().min(1),
        query: z.string().min(1),
        topK: z.number().int().min(1).max(20).optional(),
        sourceTypes: z.array(z.enum(['chapter', 'concept', 'knowledge'])).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, query, topK, sourceTypes }) => {
      try {
        const hits = await searchBookVectors(booksRoot, bookId, query, {
          topK: topK ?? 8,
          sourceTypes,
        })
        return jsonResult({
          hits: hits.map((h) => ({
            sourceType: h.chunk.sourceType,
            sourceId: h.chunk.sourceId,
            heading: h.chunk.heading,
            score: Number(h.score.toFixed(3)),
            text: h.chunk.text.slice(0, 600),
          })),
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_vector_analysis',
    {
      title: 'Analisar cobertura e redundância vetorial (Não-Ficção)',
      description:
        'Consulta somente leitura do cruzamento determinístico por cosseno entre conceitos×capítulos (conceptCoverage), conceitos sem cobertura (uncoveredConcepts) e trechos repetidos capítulo×capítulo (redundancies ≥ 80%). Siga nextOffset com offset para mais correspondências. Para sincronizar blocos alterados antes, use gw_mutate_vectors (action="sync").',
      inputSchema: {
        bookId: z.string().min(1),
        includeChunks: z.boolean().optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(120).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, includeChunks, offset, limit }) => {
      try {
        const report = await analyzeBookVectors(booksRoot, bookId)
        return jsonResult(vectorPage(report, includeChunks, offset, limit))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_vectors',
    {
      title: 'Sincronizar índice vetorial (Não-Ficção)',
      description:
        'Mutação do índice vetorial do livro: action="sync" reindexa apenas blocos alterados e retorna o relatório atualizado de cobertura e redundância.',
      inputSchema: {
        action: z.enum(['sync']),
        bookId: z.string().min(1),
        includeChunks: z.boolean().optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(120).optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, includeChunks, offset, limit }) => {
      try {
        const report = await syncBookVectorIndex(booksRoot, bookId)
        return jsonResult(vectorPage(report, includeChunks, offset, limit))
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
