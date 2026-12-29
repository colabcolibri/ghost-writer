import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  researchInput,
  moveResearch,
  writeResearch,
  researchLibrary,
  researchMatches,
  brief,
} from '../../core/research.ts'
import { jsonResult, errorResult } from '../helpers.ts'

export function registerResearchTools(server: McpServer, root: string) {
  const bookId = z.string().min(1)
  server.registerTool(
    'gw_research',
    {
      title: 'Consultar pesquisas e fontes',
      description:
        'Local research, references and evidence. Search by query or chapterId. Use id for detail, offset to page. checkedAt means author checked this reference, not every claim.',
      inputSchema: {
        bookId,
        id: z.uuid().optional(),
        query: z.string().max(512).optional(),
        chapterId: z.string().max(200).optional(),
        offset: z.number().int().nonnegative().optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, id, query, chapterId, offset = 0 }) => {
      try {
        const { items } = await researchLibrary(root, bookId)
        if (id) {
          const record = items.find((r) => r.id === id && !r.archived)
          if (!record) throw Error('Research unavailable')
          return jsonResult({
            ...record,
            sources: record.sources.slice(offset, offset + 3),
            nextOffset: offset + 3 < record.sources.length ? offset + 3 : null,
          })
        }
        const hits = researchMatches(items, query || '', bookId, chapterId)
        return jsonResult({
          items: hits.slice(offset, offset + 5).map(brief),
          nextOffset: offset + 5 < hits.length ? offset + 5 : null,
        })
      } catch (error) {
        return errorResult(error)
      }
    },
  )
  server.registerTool(
    'gw_record_research',
    {
      title: 'Salvar pesquisa com fontes',
      description:
        'Save a synthesis with evidence, sources and gaps. Default book only. Use collection only on explicit request. Update with id and expectedRevision=updatedAt, supplying the full record. New sources require human verification.',
      inputSchema: { bookId, ...researchInput.shape },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        const item = await writeResearch(root, bookId, { action: 'save', origin: 'agent', input })
        return jsonResult({ saved: true, ...brief(item) })
      } catch (error) {
        return errorResult(error)
      }
    },
  )
  server.registerTool(
    'gw_move_research_to_collection',
    {
      title: 'Mover pesquisa para a coleção',
      description:
        'Only on explicit request. Move the entire book research record with its sources to the parent collection, preserving ID and author checks. Use updatedAt as expectedRevision.',
      inputSchema: { bookId, ...moveResearch.omit({ action: true }).shape },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        const moved = await writeResearch(root, bookId, { action: 'move', ...input })
        return jsonResult({ moved: true, ...brief(moved) })
      } catch (error) {
        return errorResult(error)
      }
    },
  )
}
