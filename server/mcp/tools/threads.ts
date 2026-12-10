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

const AUDIT_PROVENANCE_SCHEMA = {
  auditPassId: z
    .string()
    .optional()
    .describe(
      'OBRIGATÓRIO durante auditorias/revisões: id da passada que gerou/atualizou este item (loose_threads, continuity, characters, timeline, voice, collection, full, prose_flow, redundancy_conciseness, clarity_rhythm, style_grammar, writing_full)',
    ),
  auditRunAt: z
    .string()
    .optional()
    .describe('Data/hora ISO da auditoria (opcional; padrão agora quando auditPassId é informado)'),
}

export function registerThreadTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_get_threads',
    {
      title: 'Ler fios narrativos, cânone e alertas de coerência',
      description:
        'Retorna todos os fios narrativos (threads), fatos do cânone (canon) e alertas de coerência (issues) de um livro — mesclando automaticamente os itens da Coleção quando o livro pertence a uma.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const data = await readBookThreads(booksRoot, bookId)
        return jsonResult(data)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_thread',
    {
      title: 'Criar ou atualizar fio narrativo',
      description:
        'Cria ou atualiza um fio narrativo (trama, arco de personagem, mistério, tema ou objeto) e seus pontos/beats ao longo dos capítulos ou livros. Use scope="collection" para fios que atravessam múltiplos livros.',
      inputSchema: {
        bookId: z.string().min(1),
        id: z.string().min(1).optional(),
        title: z.string().min(1),
        kind: z.enum(['plot', 'character_arc', 'mystery', 'theme', 'object']).default('plot'),
        status: z
          .enum(['open', 'developing', 'ongoing', 'resolved', 'abandoned'])
          .default('open')
          .describe('Use ongoing para fios intencionalmente mantidos em aberto para continuar em outros livros da coleção.'),
        description: z.string().optional(),
        ...AUDIT_PROVENANCE_SCHEMA,
        scope: SCOPE_SCHEMA,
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
          .default([]),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] upsert_thread: ${input.title}`, async () =>
          upsertThread(booksRoot, bookId, {
            ...input,
            beats: input.beats.map((b, i) => ({
              ...b,
              id: b.id || `beat-${Date.now()}-${i}`,
            })),
          }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_thread',
    {
      title: 'Remover fio narrativo',
      description: 'Remove um fio narrativo pelo id.',
      inputSchema: {
        bookId: z.string().min(1),
        threadId: z.string().min(1),
        scope: SCOPE_SCHEMA,
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, threadId, scope }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_thread: ${threadId}`, async () =>
          deleteThread(booksRoot, bookId, threadId, scope),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_canon_fact',
    {
      title: 'Registrar fato do cânone / regra estabelecida',
      description:
        'Salva um fato objetivo do universo ou da narrativa para evitar contradições em capítulos ou livros futuros.',
      inputSchema: {
        bookId: z.string().min(1),
        id: z.string().min(1).optional(),
        statement: z.string().min(1),
        category: z
          .string()
          .optional()
          .describe(
            'Ficção: world, geography, location, organization, rule, world_rule, timeline, calendar, character, object, terminology, plot_fact. Não-ficção: thesis, principle, evidence, case_study, terminology, rule, timeline, organization',
          ),
        status: z
          .enum(['established', 'draft', 'superseded'])
          .optional()
          .describe('Status do fato/princípio: established (padrão), draft (em aberto/hipótese) ou superseded (superado)'),
        notes: z
          .string()
          .optional()
          .describe('Observação, exceção, contexto ou quem sabe deste fato (ex: Só Eco sabe até o Cap. 7)'),
        sourceBookId: z.string().optional(),
        sourceChapterId: z.string().optional(),
        sourceRef: z
          .string()
          .optional()
          .describe('Fonte externa, arquivo de conhecimento ou referência bibliográfica (ex: referencias/36-habilidades.csv, Estudo X 2024)'),
        relatedCharacterIds: z
          .array(z.string())
          .optional()
          .describe('IDs de personagens/personas/casos ligados a este fato ou princípio'),
        relatedThreadIds: z
          .array(z.string())
          .optional()
          .describe('IDs de fios narrativos ou pilares ligados a este fato ou princípio'),
        tags: z
          .array(z.string())
          .optional()
          .describe('Palavras-chave transversais para cruzar contexto (ex: nexalia, escuta-ativa, regra-ouro)'),
        ...AUDIT_PROVENANCE_SCHEMA,
        scope: SCOPE_SCHEMA,
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] upsert_canon_fact`, async () =>
          upsertCanonFact(booksRoot, bookId, input),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_canon_fact',
    {
      title: 'Remover fato do cânone',
      description: 'Remove um fato do cânone pelo id.',
      inputSchema: {
        bookId: z.string().min(1),
        factId: z.string().min(1),
        scope: SCOPE_SCHEMA,
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, factId, scope }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_canon_fact: ${factId}`, async () =>
          deleteCanonFact(booksRoot, bookId, factId, scope),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_report_coherence_issue',
    {
      title: 'Registrar alerta ou incoerência estrutural',
      description:
        'Registra um achado de auditoria de coerência (contradição, fio solto, erro de linha do tempo, personagem ou tom) com os trechos/capítulos envolvidos.',
      inputSchema: {
        bookId: z.string().min(1),
        id: z.string().min(1).optional(),
        title: z.string().min(1),
        description: z.string().min(1),
        suggestion: z
          .string()
          .min(1)
          .describe(
            'OBRIGATÓRIO: sugestão prática e acionável da IA sobre o que fazer para resolver ou melhorar este ponto.',
          ),
        severity: z.enum(['inconsistency', 'warning', 'suggestion']).default('warning'),
        category: z
          .enum(['continuity', 'character', 'timeline', 'loose_thread', 'voice', 'world_rule'])
          .default('continuity'),
        status: z.enum(['open', 'resolved', 'intentional']).optional(),
        ...AUDIT_PROVENANCE_SCHEMA,
        scope: SCOPE_SCHEMA,
        locations: z
          .array(
            z.object({
              bookId: z.string().optional(),
              chapterId: z.string().min(1),
              quote: z.string().optional(),
            }),
          )
          .default([]),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] report_coherence_issue: ${input.title}`,
          async () => upsertCoherenceIssue(booksRoot, bookId, input),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_coherence_issue',
    {
      title: 'Atualizar status de alerta de coerência',
      description: 'Marca um alerta de coerência como open, resolved ou intentional.',
      inputSchema: {
        bookId: z.string().min(1),
        issueId: z.string().min(1),
        status: z.enum(['open', 'resolved', 'intentional']),
        scope: SCOPE_SCHEMA,
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, issueId, status, scope }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] update_coherence_issue: ${issueId} -> ${status}`,
          async () => updateCoherenceIssueStatus(booksRoot, bookId, issueId, status, scope),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_record_audit_run',
    {
      title: 'Registrar execução de auditoria',
      description:
        'Registra no histórico do livro qual passe de auditoria foi executado e quando, com resumo opcional e total de alertas reportados.',
      inputSchema: {
        bookId: z.string().min(1),
        passId: z
          .enum([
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
          ])
          .describe('ID do passe executado'),
        summary: z
          .string()
          .min(1)
          .describe('OBRIGATÓRIO: síntese executiva e plano de ação priorizado desta auditoria.'),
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
