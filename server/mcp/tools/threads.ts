import { canonCategoryKeys } from '../../../src/lib/canon-categories.ts'
import {editorialMemory,memoryQuery} from '../../core/editorial-memory.ts'
import { editorialReview, reviewQuery } from '../../core/editorial-review.ts'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  deleteCanonFact,
  deleteThread,
  readBookThreads,
  recordAuditRun,
  updateCoherenceIssueStatus,
  upsertCanonFact,
  upsertCoherenceIssue,
  upsertThread,
} from '../../core/threads-service.ts'
import { errorResult, jsonResult, requireField, withBookSnapshot } from '../helpers.ts'

const SCOPE_SCHEMA = z.enum(['book', 'collection']).optional()

import {auditIds as AUDIT_PASS_IDS,categories} from '../../../src/lib/evaluation/index.ts'
import {auditPolicy} from '../../core/audit-policy.ts'

export function registerThreadTools(server: McpServer, booksRoot: string): void {
  server.registerTool('gw_editorial_memory', {
    title: 'Memória editorial',
    description: 'Consulte por chapterId (capítulo) ou passageId (cena) e query para recuperar voz do autor, referências, escolhas intencionais, fatos e fios do livro e da coleção. Leia os registros completos em gw_get_threads pelos IDs.',
    inputSchema: memoryQuery.shape,
    annotations: {readOnlyHint:true,openWorldHint:false},
  }, async input => {
    try { return jsonResult(await editorialMemory(booksRoot,input)) }
    catch (error) { return errorResult(error) }
  })
  server.registerTool(
    'gw_review_overview',
    {
      title: 'Revisão editorial de livro ou coleção',
      description:
        'Mapa paginado do miolo. scope book lista capítulos, collection lista volumes. compare retorna final do primeiro e abertura do segundo. Alertas e fios no topo pertencem ao escopo escolhido. repeatedParagraphs indica parágrafos longos também presentes em itens anteriores, sem avaliar intenção. Use nextOffset.',
      inputSchema: reviewQuery.shape,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      try {
        return jsonResult(await editorialReview(booksRoot, input))
      } catch (error) {
        return errorResult(error)
      }
    },
  )
  server.registerTool(
    'gw_get_threads',
    {
      title: 'Ler fios narrativos, cânone e alertas',
      description:
        'Retorna fios narrativos/pilares, fatos canônicos, alertas de coerência e histórico de auditorias (do livro e da coleção).',
      inputSchema: {
        section: z
          .enum(['threads', 'issues', 'canon', 'audits'])
          .optional()
          .describe('Índice resumido e paginado. Omita para formato completo legado.'),
        scope: SCOPE_SCHEMA,
        offset: z.number().int().min(0).optional(),
        bookId: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, section, scope, offset = 0 }) => {
      try {
        const data = await readBookThreads(booksRoot, bookId)
        if (!section) return jsonResult(data)
        const rows = (data[section] || []).filter((row) => !scope || row.scope === scope)
        const items = rows.slice(offset, offset + 10).map((row) => ({
          id: row.id,
          scope: row.scope,
          title: ('title' in row ? row.title : 'statement' in row ? row.statement : row.passId).slice(
            0,
            160,
          ),
          status: 'status' in row ? row.status : undefined,
          eventCount:'beats' in row?row.beats.length:undefined,
          ranAt: 'ranAt' in row ? row.ranAt : undefined,
          locations:
            'locations' in row
              ? row.locations.slice(0, 3).map(({ bookId, chapterId }) => ({ bookId, chapterId }))
              : undefined,
        }))
        return jsonResult({
          items,
          total: rows.length,
          nextOffset: offset + 10 < rows.length ? offset + 10 : null,
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_thread',
    {
      title: 'Gerenciar fios, cânone, alertas e auditorias',
      description:
        'Mutação unificada de auditoria: target="thread" (action="upsert"|"delete"), target="canon" (action="upsert"|"delete"), target="issue" (action="upsert"|"update_status") ou target="audit_run" (action="upsert" com passId, summary, issuesReported). Preencha `suggestion` e `auditPassId` ao reportar alertas.',
      inputSchema: {
        target: z.enum(['thread', 'canon', 'issue', 'audit_run']),
        action: z.enum(['upsert', 'update_status', 'delete']).optional().describe('Padrão: upsert'),
        bookId: z.string().min(1),
        id: z.string().optional().describe('ID do item (obrigatório para delete ou update_status)'),
        scope: SCOPE_SCHEMA,
        auditPassId: z
          .enum(AUDIT_PASS_IDS)
          .optional()
          .describe(`Passada: ${AUDIT_PASS_IDS.join(', ')}`),
        sourceRevision:z.string().length(64).optional().describe('Revisão do manuscrito retornada por gw_review_overview'),
        auditRunAt: z.string().optional(),
        // audit_run
        passId: z.enum(AUDIT_PASS_IDS).optional().describe('[audit_run] ID do passe executado'),
        summary: z
          .string()
          .optional()
          .describe('[audit_run] Síntese executiva e plano de ação priorizado'),
        issuesReported: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe('[audit_run] Total de alertas reportados'),
        // thread
        title: z.string().optional(),
        kind: z
          .string()
          .optional()
          .describe(
            '[thread] plot|character_arc|mystery|theme|object | [canon] ' + Object.keys(canonCategoryKeys).join('|'),
          ),
        status: z
          .string()
          .optional()
          .describe(
            '[thread] open|developing|ongoing|resolved|abandoned | [issue] open|resolved|intentional',
          ),
        description: z.string().optional(),
        beats: z
          .array(
            z.object({
              id: z.string().optional(),
              bookId: z.string().optional(),
              causeId:z.string().min(1).optional().describe('ID de um acontecimento anterior deste fio que causa este evento. Preserve IDs e vínculos ao substituir beats.'),
              chapterId: z.string().min(1).describe('ID do capítulo ou da cena no volume indicado por bookId'),
              kind: z.enum(['planted', 'developed', 'twist', 'resolved']),
              summary: z.string().min(1),
              quote: z.string().optional(),
            }),
          )
          .optional(),
        // canon
        fact: z.string().optional().describe('[canon] Afirmação objetiva'),
        sourceBookId:z.string().optional().describe('Volume de origem do fato compartilhado'),
        sourceChapterId: z.string().optional(),
        sourceQuote: z.string().optional(),
        sourceRef: z.string().optional(),
        relatedCharacterIds: z.array(z.string()).optional(),
        relatedThreadIds: z.array(z.string()).optional(),
        tags: z.array(z.string()).optional(),
        // issue
        suggestion: z.string().optional().describe('[issue] OBRIGATÓRIO: sugestão prática de correção'),
        severity: z.enum(['inconsistency', 'warning', 'suggestion']).optional(),
        category: z
          .enum(categories)
          .optional(),
        locations: z
          .array(
            z.object({
              bookId: z.string().optional(),
              chapterId: z.string().min(1),
              quote: z.string().optional(),
            }),
          )
          .optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({
      target,
      action: rawAction,
      bookId,
      id,
      scope,
      auditPassId,
      auditRunAt,
      passId,sourceRevision,
      summary,
      issuesReported,
      title,
      kind,
      status,
      description,
      beats,
      fact,
      sourceBookId,sourceChapterId,
      sourceQuote,
      sourceRef,
      relatedCharacterIds,
      relatedThreadIds,
      tags,
      suggestion,
      severity,
      category,
      locations,
    }) => {
      const action = rawAction || 'upsert'
      try {
        const pass=target==='audit_run'?passId:auditPassId
        if(pass&&target!=='audit_run'&&action==='upsert'){
          const policy = await auditPolicy(booksRoot, bookId, pass, scope)
          if (target === 'issue') await policy.verify(category, locations)
        }
        return await withBookSnapshot(booksRoot, bookId, `[mcp] ${target}.${action}`, async () => {
          if (target === 'audit_run') {
            const review=await editorialReview(booksRoot,{bookId,scope})
            if(sourceRevision&&sourceRevision!==review.sourceRevision)throw Error('Manuscript changed. Refresh review.')
            return recordAuditRun(booksRoot, bookId, {
              sourceRevision:review.sourceRevision,
              passId: requireField(passId, 'passId', 'audit_run'),
              summary: requireField(summary, 'summary', 'audit_run'),
              issuesReported,
              scope,
            })
          }
          if (target === 'thread') {
            if (action === 'delete') {
              if (!id) throw new Error('id é obrigatório para delete thread.')
              return deleteThread(booksRoot, bookId, id, scope)
            }
            if (!title) throw new Error('title é obrigatório para upsert thread.')
            return upsertThread(booksRoot, bookId, {
              id,
              title,
              kind: (kind as 'plot' | 'character_arc' | 'mystery' | 'theme' | 'object'),
              status: (status as 'open' | 'developing' | 'ongoing' | 'resolved' | 'abandoned'),
              description,
              auditPassId,
              auditRunAt,
              scope,
              beats: beats?.map((b, i) => ({
                ...b,
                id: b.id || `beat-${Date.now()}-${i}`,
              })),
            })
          }

          if (target === 'canon') {
            if (action === 'delete') {
              if (!id) throw new Error('id é obrigatório para delete canon.')
              return deleteCanonFact(booksRoot, bookId, id, scope)
            }
            if (!fact) throw new Error('fact é obrigatório para upsert canon.')
            return upsertCanonFact(booksRoot, bookId, {
              id,
              statement: fact,
              category: category || kind || 'fact',
              status: status as 'established' | 'draft' | 'superseded' | undefined,
              notes: sourceQuote,
              sourceBookId,sourceChapterId,
              sourceRef,
              relatedCharacterIds,
              relatedThreadIds,
              tags,
              auditPassId,
              auditRunAt,
              scope,
            })
          }

          // issue
          if (action === 'update_status') {
            if (!id || !status) throw new Error('id e status são obrigatórios para update_status.')
            return updateCoherenceIssueStatus(
              booksRoot,
              bookId,
              id,
              status as 'open' | 'resolved' | 'intentional',
              scope,
            )
          }
          if (!category) throw Error('Informe a categoria do alerta.')
          if (!title || !description || !suggestion) {
            throw new Error('title, description e suggestion são obrigatórios para reportar alerta.')
          }
          return upsertCoherenceIssue(booksRoot, bookId, {
            id,
            title,
            description,
            suggestion,
            severity: severity || 'warning',
            category,
            status: status as 'open' | 'resolved' | 'intentional' | undefined,
            auditPassId,
            auditRunAt,
            scope,
            locations: locations || [],
          })
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
