import { proposalStatus } from '../../core/narrative-context.ts'
import { registerNarrativeExport } from './narrative-export.ts'
import { reviewBoard } from '../../core/narrative-board.ts'
import { plotWindow, replayWindow, searchNarrative } from '../../core/narrative-queries.ts'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { compile, explore, inspectRoutes, words, paperEdition } from '../../../narrative/index.ts'
import { readNarrative, proposalFor } from '../../core/narrative.ts'
import { readWindow, describeStory } from '../../core/narrative-editorial.ts'
import { jsonResult, errorResult } from '../helpers.ts'
import {
  historicalSource,
  manuscriptHistory,
  manuscriptAtCommit,
} from '../../core/narrative-history.ts'
import { chapterRevision } from '../../core/chapter-revision.ts'
import { registerNarrativeEdits } from './narrative-edits.ts'
import { narrativeLocation, revisionSchema, seedSchema } from './narrative-contract.ts'

export function registerNarrativeTools(server: McpServer, root: string) {
  const location = narrativeLocation(root)
  registerNarrativeEdits(server, location)
  registerNarrativeExport(server, location)
  server.registerTool(
    'gw_narrative',
    {
      title: 'Ler e testar livro-jogo · ficção interativa',
      description:
        'Gamebook, Ghost Script. overview informa pending, proposal, passages (total numérico), scenes (página), nextOffset e revision, source lê texto, passage lê por passageId, search busca query, plot pagina o grafo de escolhas e aceita passageId, review lista notas e etapas editoriais, routes lista ligações e caminhos reproduzíveis (ambos aceitam passageId, offset, limit), audit testa rotas, play reproduz índices desde zero (limit pagina a prosa da cena), paper verifica o grafo para papel. history lista cópias em items e commits do manuscrito em git.items, proposal identifica a sugestão pendente. Use historyCommit (hash Git completo), historyRevision ou proposalId para ler e simular uma cópia. Para editar use sempre a revisão salva.',
      inputSchema: {
        bookId: z.string().min(1),
        mode: z.enum([
          'overview',
          'history',
          'proposal',
          'source',
          'passage',
          'search',
          'plot',
          'review',
          'routes',
          'audit',
          'play',
          'paper',
        ]),
        historyRevision: revisionSchema.optional(),
        historyCommit: z
          .string()
          .regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/)
          .optional(),
        proposalId: z.string().uuid().optional(),
        passageId: z.string().min(1).optional(),
        query: z.string().trim().min(1).max(200).optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(16000).optional(),
        path: z.array(z.number().int().nonnegative()).max(3000).optional(),
        seed: seedSchema.optional(),
        prior: z
          .record(z.string(), z.union([z.number(), z.string(), z.boolean(), z.array(z.string())]))
          .optional()
          .describe('play: valores das variáveis declaradas por @legacy.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({
      bookId,
      mode,
      passageId,
      query,
      offset = 0,
      limit,
      path,
      seed,
      historyRevision,
      historyCommit,
      prior,
      proposalId,
    }) => {
      try {
        const { bookDir, gitRoot } = await location(bookId)
        const saved = await readNarrative(bookDir)
        function page<T>(rows: T[]) {
          const items = rows.slice(offset, offset + Math.min(limit ?? 5, 10))
          return {
            items,
            total: rows.length,
            nextOffset: offset + items.length < rows.length ? offset + items.length : null,
          }
        }
        if (prior && mode !== 'play') throw Error('prior exige play.')
        if ([historyRevision, historyCommit, proposalId].filter(Boolean).length > 1)
          throw Error('Escolha apenas uma versão.')
        if (
          (historyRevision || historyCommit || proposalId) &&
          ['history', 'proposal', 'review'].includes(mode)
        )
          throw Error('Consulta disponível apenas na obra salva.')
        if (mode === 'history') {
          const { versions, git, ...status } = await manuscriptHistory(bookDir, gitRoot)
          return jsonResult({
            revision: saved.revision,
            ...page(versions),
            git: page(git),
            ...status,
          })
        }
        const pending =
          mode === 'proposal' || mode === 'overview' || proposalId
            ? await proposalFor(bookDir)
            : null
        if (mode === 'proposal')
          return jsonResult({
            revision: saved.revision,
            proposal: proposalStatus(saved, pending),
          })
        if (proposalId && pending?.id !== proposalId)
          throw Error('Proposta indisponível. Consulte proposal novamente.')
        const file = historyCommit
          ? await manuscriptAtCommit(bookDir, gitRoot, historyCommit)
          : historyRevision
            ? {
                revision: historyRevision,
                source: await historicalSource(bookDir, historyRevision),
              }
            : proposalId
              ? { revision: chapterRevision(pending.source), source: pending.source }
              : saved
        const { revision } = file
        const respond = (data: object) =>
          jsonResult({
            revision,
            ...(historyRevision || historyCommit || proposalId
              ? { savedRevision: saved.revision, historyRevision, historyCommit, proposalId }
              : {}),
            ...data,
          })
        if (mode === 'source') return respond(readWindow(file, undefined, offset, limit))
        if (mode === 'passage') {
          if (!passageId) throw Error('Informe passageId.')
          return respond(readWindow(file, passageId, offset, limit))
        }
        if (mode === 'search') {
          if (!query) throw Error('Informe query.')
          return respond(searchNarrative(file.source, query, offset, limit))
        }
        const status = {
          pending: !!pending,
          proposal: proposalStatus(saved, pending),
          sourceChars: file.source.length,
        }
        if (mode === 'overview' && !file.source.trim())
          return respond({ ...status, empty: true, passages: 0, scenes: [], nextOffset: null })
        const story = compile(file.source)
        if (mode === 'review' || mode === 'routes') {
          if (mode === 'review') {
            const board = await reviewBoard(bookDir, story)
            return respond({
              version: board.version,
              ...page(
                story.scenes
                  .filter((s) => !passageId || s.id === passageId)
                  .map((s) => ({
                    id: s.id,
                    ...(Object.hasOwn(board.items, s.id)
                      ? board.items[s.id]
                      : { stage: 'draft', stale: false, note: '' }),
                  })),
              ),
            })
          }
          const report = inspectRoutes(story, seed)
          return respond({
            ...page(
              report.edges.filter((e) => !passageId || e.from === passageId || e.to === passageId),
            ),
            seed: report.seed,
            truncated: report.truncated,
          })
        }
        if (mode === 'overview') {
          const scenes = story.scenes
            .slice(offset, offset + Math.min(limit ?? 20, 50))
            .map((s) => ({
              id: s.id,
              title: s.title,
              act: s.act,
              end: s.end,
              choices: s.choices.length,
              words: words(s),
            }))
          return respond({
            ...status,
            ...describeStory(story),
            scenes,
            nextOffset:
              offset + scenes.length < story.scenes.length ? offset + scenes.length : null,
          })
        }
        if (mode === 'plot') return respond(plotWindow(story, passageId, offset, limit))
        if (mode === 'audit') return respond({ ...explore(story, 3000, seed) })
        if (mode === 'paper') {
          const { sections, variants, unseen, untested } = paperEdition(story)
          return respond({
            sections: sections.length,
            variants: variants.slice(0, 10),
            unseen,
            untested,
            scope: 'graph',
          })
        }
        return respond(replayWindow(story, path ?? [], seed, prior, offset, limit))
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )
}
