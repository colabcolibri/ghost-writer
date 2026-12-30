import { candidateInput, rememberCandidate } from '../../core/narrative-candidates.ts'
import { proposalStatus } from '../../core/narrative-context.ts'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { reviewMutation, updateReview } from '../../core/narrative-board.ts'
import { validateNarrativeEdit } from '../../core/narrative-editorial.ts'
import {
  proposeNarrative,
  proposalFor,
  readNarrative,
  saveNarrative,
} from '../../core/narrative.ts'
import { errorResult, jsonResult } from '../helpers.ts'
import { type NarrativeLocation, revisionSchema } from './narrative-contract.ts'

const editFields = {
  bookId: z.string().min(1),
  revision: revisionSchema.describe('Revisão salva de gw_narrative.'),
  summary: z.string().trim().min(1).max(2000),
  source: z
    .string()
    .min(1)
    .optional()
    .describe(
      'Fonte integral, nunca uma página ou cena isolada. Separe efeitos com ponto e vírgula, como em + Ouvir -> sala | | ouviu = true; diario += "escuta". Combine condições com && ou ||.',
    ),
  edits: z
    .array(z.object({ find: z.string().min(1), replace: z.string() }).strict())
    .min(1)
    .max(40)
    .optional(),
}
const write = { readOnlyHint: false, destructiveHint: true, openWorldHint: false }

export function registerNarrativeEdits(
  server: McpServer,
  location: NarrativeLocation,
) {
  server.registerTool(
    'gw_narrative_propose',
    {
      title: 'Propor edição de livro-jogo',
      description:
        'Ghost Script, Markdown e notas de chegada. Envie source integral ou edits de trechos literais únicos. dryRun valida sem gravar. Se reusable=true, para propor repita apenas bookId, revision, summary e candidateRevision sem source nem edits. Uma proposta pendente por obra, sujeita à revisão humana.',
      annotations: { ...write, destructiveHint: false },
      inputSchema: {
        ...editFields,
        candidateRevision: revisionSchema.optional(),
        dryRun: z.boolean().optional(),
      },
    },
    async (input) => {
      try {
        const { bookDir, gitRoot } = await location(input.bookId)
        const file = await readNarrative(bookDir)
        const { source, result } = validateNarrativeEdit(file, candidateInput(bookDir, input))
        if (input.candidateRevision && input.candidateRevision !== result.candidateRevision)
          throw Error('O conteúdo difere do ensaio. Repita dryRun.')
        const pending = proposalStatus(file, await proposalFor(bookDir))
        if (input.dryRun)
          return jsonResult({
            manuscriptStatus: 'validated',
            saved: false,
            staged: false,
            reusable: rememberCandidate(bookDir, file.revision, result.candidateRevision, source),
            pending: !!pending,
            next: pending
              ? 'Revise a proposta pendente no Writer antes de continuar.'
              : result.failed.length
                ? 'Corrija os testes falhos antes de salvar.'
                : 'Confira remoções. Para editar, prossiga com gw_narrative_propose sem dryRun ou, se autorizado expressamente, gw_narrative_save. Com reusable use bookId, revision, summary e candidateRevision.',
            proposal: pending,
            ...result,
          })
        if (file.source === source) throw Error('Proposta sem alterações.')
        if (pending)
          throw Error('Já existe uma proposta. Revise-a no Writer antes de enviar outra.')
        const id = await proposeNarrative(bookDir, gitRoot, source, input.revision, input.summary)
        return jsonResult({
          manuscriptStatus: 'proposed',
          saved: false,
          staged: true,
          id,
          ...result,
        })
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )

  server.registerTool(
    'gw_narrative_save',
    {
      title: 'Salvar edição solicitada de livro-jogo',
      description:
        'Somente a pedido expresso para salvar diretamente. Se reusable=true no dryRun, envie apenas bookId, revision, summary e candidateRevision. Se expirou, repita o ensaio. Arquiva a versão anterior. Conflitos, propostas pendentes e testes falhos impedem a gravação.',
      annotations: write,
      inputSchema: {
        ...editFields,
        candidateRevision: revisionSchema,
        dryRun: z.literal(false).optional(),
      },
    },
    async (input) => {
      try {
        const { bookDir, gitRoot } = await location(input.bookId)
        const file = await readNarrative(bookDir)
        const { source, result } = validateNarrativeEdit(file, candidateInput(bookDir, input))
        if (source === file.source || input.candidateRevision !== result.candidateRevision)
          throw Error('Valide a alteração exata com dryRun em gw_narrative_propose.')
        if (result.failed.length) throw Error('Testes falharam: ' + result.failed.join(', '))
        const saved = await saveNarrative(bookDir, gitRoot, source, input.revision, input.summary)
        if (!saved) throw Error('revision_conflict')
        return jsonResult({
          manuscriptStatus: 'saved',
          saved: true,
          snapshotHash: saved.snapshotHash,
          gitWarning: saved.gitWarning,
          ...result,
          previousRevision: file.revision,
          revision: saved.revision,
        })
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )

  server.registerTool(
    'gw_narrative_review',
    {
      title: 'Editar revisão privada de cena de livro-jogo',
      description:
        'Atualiza a etapa e a nota editorial inteira de uma passagem a pedido do autor. Leia revision, version, id e nota em gw_narrative review. Preserve observações existentes. A aprovação cabe ao autor. Para cartões do leitor, edite a escolha na fonte.',
      annotations: write,
      inputSchema: {
        bookId: editFields.bookId,
        ...reviewMutation.shape,
        stage: z.enum(['draft', 'review']),
      },
    },
    async ({ bookId, ...input }) => {
      try {
        const { bookDir, gitRoot } = await location(bookId)
        const board = await updateReview(bookDir, gitRoot, input)
        if (!board) throw Error('revision_conflict')
        return jsonResult({
          revision: input.revision,
          version: board.version,
          id: input.id,
          snapshotHash: board.snapshotHash,
          gitWarning: board.gitWarning,
          ...board.items[input.id],
        })
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )
}
