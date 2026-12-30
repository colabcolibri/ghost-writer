import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { reviewMutation, updateReviewLocked } from '../../core/narrative-board.ts'
import { validateNarrativeEdit } from '../../core/narrative-editorial.ts'
import {
  proposeNarrative,
  proposalFor,
  readNarrative,
  saveNarrativeLocked,
} from '../../core/narrative.ts'
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'
import { type NarrativeLocation, revisionSchema } from './narrative-contract.ts'

const editFields = {
  bookId: z.string().min(1),
  revision: revisionSchema.describe('Revisão salva de gw_narrative.'),
  summary: z.string().trim().min(1).max(2000),
  source: z
    .string()
    .min(1)
    .optional()
    .describe('Fonte integral, nunca uma página ou cena isolada.'),
  edits: z
    .array(z.object({ find: z.string().min(1), replace: z.string() }).strict())
    .min(1)
    .max(40)
    .optional(),
}
const write = { readOnlyHint: false, destructiveHint: true, openWorldHint: false }

export function registerNarrativeEdits(
  server: McpServer,
  root: string,
  location: NarrativeLocation,
) {
  server.registerTool(
    'gw_narrative_propose',
    {
      title: 'Propor edição de livro-jogo',
      description:
        'Ghost Script, Markdown e notas de chegada. Envie source integral ou edits de trechos literais únicos. dryRun valida e devolve candidateRevision sem gravar. Uma proposta pendente por obra, sujeita à revisão humana.',
      annotations: { ...write, destructiveHint: false },
      inputSchema: { ...editFields, dryRun: z.boolean().optional() },
    },
    async (input) => {
      try {
        const { bookDir, gitRoot } = await location(input.bookId)
        const file = await readNarrative(bookDir)
        const { source, result } = validateNarrativeEdit(file, input)
        if (input.dryRun) return jsonResult({ ...result, staged: false })
        if (file.source === source) throw Error('Proposta sem alterações.')
        if (await proposalFor(bookDir))
          throw Error('Já existe uma proposta. Revise-a no Writer antes de enviar outra.')
        const id = await proposeNarrative(bookDir, gitRoot, source, input.revision, input.summary)
        return jsonResult({ ...result, id, staged: true })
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
        'Somente a pedido expresso para salvar diretamente. Repita os dados validados por gw_narrative_propose com dryRun e envie candidateRevision. Arquiva a versão anterior. Conflitos, propostas pendentes e testes falhos impedem a gravação.',
      annotations: write,
      inputSchema: {
        ...editFields,
        candidateRevision: revisionSchema,
        dryRun: z.literal(false).optional(),
      },
    },
    async (input) => {
      try {
        const { bookDir } = await location(input.bookId)
        const file = await readNarrative(bookDir)
        const { source, result } = validateNarrativeEdit(file, input)
        if (source === file.source || input.candidateRevision !== result.candidateRevision)
          throw Error('Valide a alteração exata com dryRun em gw_narrative_propose.')
        if (result.failed.length) throw Error('Testes falharam: ' + result.failed.join(', '))
        return await withBookSnapshot(root, input.bookId, input.summary, async () => {
          const saved = await saveNarrativeLocked(bookDir, source, input.revision, 'agent')
          if (!saved) throw Error('revision_conflict')
          return {
            ...result,
            previousRevision: file.revision,
            revision: saved.revision,
            saved: true,
          }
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
        const { bookDir } = await location(bookId)
        return await withBookSnapshot(
          root,
          bookId,
          'Revisão de passagem · ' + input.id,
          async () => {
            const board = await updateReviewLocked(bookDir, input)
            if (!board) throw Error('revision_conflict')
            return {
              revision: input.revision,
              version: board.version,
              id: input.id,
              ...board.items[input.id],
            }
          },
        )
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )
}
