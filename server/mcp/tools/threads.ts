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
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'

const SCOPE_SCHEMA = z.enum(['book', 'collection']).optional()

const AUDIT_PASS_IDS = [
  'loose_threads',
  'continuity',
  'characters',
  'timeline',
  'voice',
  'collection',
  'full',
  'prose_flow',
  'redundancy_conciseness',
  'clarity_rhythm',
  'style_grammar',
  'writing_full',
] as const

export function registerThreadTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_get_threads',
    {
      title: 'Ler fios narrativos, cânone e alertas',
      description:
        'Retorna fios narrativos/pilares, fatos canônicos, alertas de coerência e histórico de auditorias (do livro e da coleção).',
      inputSchema: {
        bookId: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await readBookThreads(booksRoot, bookId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_thread',
    {
      title: 'Gerenciar fios, cânone e alertas de coerência',
      description:
        'Mutação unificada de auditoria: target="thread" (action="upsert"|"delete"), target="canon" (action="upsert"|"delete"), ou target="issue" (action="upsert"|"update_status"). Preencha `suggestion` e `auditPassId` ao reportar alertas.',
      inputSchema: {
        target: z.enum(['thread', 'canon', 'issue']),
        action: z.enum(['upsert', 'update_status', 'delete']),
        bookId: z.string().min(1),
        id: z.string().optional().describe('ID do item (obrigatório para delete ou update_status)'),
        scope: SCOPE_SCHEMA,
        auditPassId: z.string().optional().describe(`Passada: ${AUDIT_PASS_IDS.join(', ')}`),
        auditRunAt: z.string().optional(),
        // thread
        title: z.string().optional(),
        kind: z.string().optional().describe('[thread] plot|character_arc|mystery|theme|object | [canon] rule|fact|relationship|object|world_law|thesis|principle|evidence|case_study|terminology'),
        status: z.string().optional().describe('[thread] open|developing|ongoing|resolved|abandoned | [issue] open|resolved|intentional'),
        description: z.string().optional(),
        beats: z
          .array(
            z.object({
              id: z.string().optional(),
              bookId: z.string().optional(),
              chapterId: z.string().min(1),
              kind: z.enum(['planted', 'developed', 'twist', 'resolved']),
              summary: z.string().min(1),
              quote: z.string().optional(),
            }),
          )
          .optional(),
        // canon
        fact: z.string().optional().describe('[canon] Afirmação objetiva'),
        sourceChapterId: z.string().optional(),
        sourceQuote: z.string().optional(),
        sourceRef: z.string().optional(),
        relatedCharacterIds: z.array(z.string()).optional(),
        relatedThreadIds: z.array(z.string()).optional(),
        tags: z.array(z.string()).optional(),
        supersededBy: z.string().optional(),
        // issue
        suggestion: z.string().optional().describe('[issue] OBRIGATÓRIO: sugestão prática de correção'),
        severity: z.enum(['inconsistency', 'warning', 'suggestion']).optional(),
        category: z.enum(['continuity', 'character', 'timeline', 'loose_thread', 'voice', 'world_rule']).optional(),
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
      action,
      bookId,
      id,
      scope,
      auditPassId,
      auditRunAt,
      title,
      kind,
      status,
      description,
      beats,
      fact,
      sourceChapterId,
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
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] ${target}.${action}`, async () => {
          if (target === 'thread') {
            if (action === 'delete') {
              if (!id) throw new Error('id é obrigatório para delete thread.')
              return deleteThread(booksRoot, bookId, id, scope)
            }
            if (!title) throw new Error('title é obrigatório para upsert thread.')
            return upsertThread(booksRoot, bookId, {
              id,
              title,
              kind: (kind as 'plot' | 'character_arc' | 'mystery' | 'theme' | 'object') || 'plot',
              status: (status as 'open' | 'developing' | 'ongoing' | 'resolved' | 'abandoned') || 'open',
              description,
              auditPassId,
              auditRunAt,
              scope,
              beats: (beats || []).map((b, i) => ({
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
              sourceChapterId,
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
          if (!title || !description || !suggestion) {
            throw new Error('title, description e suggestion são obrigatórios para reportar alerta.')
          }
          return upsertCoherenceIssue(booksRoot, bookId, {
            id,
            title,
            description,
            suggestion,
            severity: severity || 'warning',
            category: category || 'continuity',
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

  server.registerTool(
    'gw_record_audit_run',
    {
      title: 'Registrar execução de auditoria/revisão',
      description:
        'Registra no histórico do livro qual passada de auditoria/revisão foi executada, com síntese executiva e total de alertas.',
      inputSchema: {
        bookId: z.string().min(1),
        passId: z.enum(AUDIT_PASS_IDS).describe('ID do passe executado'),
        summary: z.string().min(1).describe('OBRIGATÓRIO: síntese executiva e plano de ação priorizado.'),
        issuesReported: z.number().int().min(0).optional(),
        scope: SCOPE_SCHEMA,
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] record_audit_run: ${input.passId}`,
          async () => recordAuditRun(booksRoot, bookId, input),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
