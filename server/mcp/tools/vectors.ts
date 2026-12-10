import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  analyzeBookVectors,
  searchBookVectors,
  syncBookVectorIndex,
} from '../../core/vectors/vector-index-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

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
        'Retorna o cruzamento determinístico por cosseno entre conceitos×capítulos (conceptCoverage), conceitos sem cobertura (uncoveredConcepts) e trechos repetidos capítulo×capítulo (redundancies ≥ 80%). Por padrão omite a lista bruta de chunks para economizar contexto (passe includeChunks=true se precisar inspecionar). Se sync=true, sincroniza blocos alterados antes.',
      inputSchema: {
        bookId: z.string().min(1),
        sync: z.boolean().optional(),
        includeChunks: z.boolean().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async ({ bookId, sync, includeChunks }) => {
      try {
        const report = sync
          ? await syncBookVectorIndex(booksRoot, bookId)
          : await analyzeBookVectors(booksRoot, bookId)
        if (includeChunks) {
          return jsonResult(report)
        }
        const { chunks: _omitted, ...compact } = report
        return jsonResult(compact)
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
