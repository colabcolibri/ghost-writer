import { reviewBoard } from '../../core/narrative-board.ts'
import { inspectRoutes, words } from '../../../narrative/index.ts'
import { assertNarrative } from '../../core/manuscript.ts'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { compile, explore, runtime, paperEdition } from '../../../narrative/index.ts'
import { resolveBookLocation, sanitizeSegment } from '../../core/book-service.ts'
import { readNarrative, proposeNarrative, proposalFor } from '../../core/narrative.ts'
import { candidate, readWindow, describeStory } from '../../core/narrative-editorial.ts'
import { jsonResult, errorResult } from '../helpers.ts'

export function registerNarrativeTools(server: McpServer, root: string) {
  async function location(id: string) {
    const loc = await resolveBookLocation(root, sanitizeSegment(id))
    await assertNarrative(loc.bookDir)
    return loc
  }
  server.registerTool(
    'gw_narrative_propose',
    {
      title: 'Propor edição de livro-jogo',
      description:
        'Ghost Script. Envie source integral ou edits de trechos literais únicos da revisão salva. dryRun valida sem gravar. Uma proposta pendente por obra, sujeita à revisão humana.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      inputSchema: {
        bookId: z.string().min(1),
        revision: z.string().length(64),
        summary: z.string().trim().min(1).max(2000),
        source: z.string().min(1).optional(),
        edits: z
          .array(z.object({ find: z.string().min(1), replace: z.string() }).strict())
          .min(1)
          .max(40)
          .optional(),
        dryRun: z.boolean().optional(),
      },
    },
    async (input) => {
      try {
        const { bookDir, gitRoot } = await location(input.bookId)
        const file = await readNarrative(bookDir)
        const source = candidate(file, input)
        if (!input.dryRun && file.source === source) throw Error('Proposta sem alterações.')
        const story = compile(source)
        const report = explore(story, 3000)
        const failed = report.scenarios.filter((s) => !s.ok)
        const result = {
          revision: file.revision,
          story: describeStory(story),
          issues: report.issues.slice(0, 10),
          issueCount: report.issues.length,
          truncated: report.truncated,
          unseen: report.unseen.slice(0, 20),
          failed: failed.map((t) => t.id),
          tests: report.scenarios,
        }
        if (input.dryRun) return jsonResult({ ...result, staged: false })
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
    'gw_narrative',
    {
      title: 'Ler e testar livro-jogo · ficção interativa',
      description:
        'Gamebook, Ghost Script. overview resume a obra, source lê texto, passage lê por passageId, search busca query, plot mapeia escolhas, review lista notas e etapas editoriais, routes lista ligações e caminhos reproduzíveis (ambos aceitam passageId, offset, limit), audit testa rotas, play reproduz índices desde zero, paper verifica impressão. Fonte salva no Writer.',
      inputSchema: {
        bookId: z.string().min(1),
        mode: z.enum([
          'overview',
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
        passageId: z.string().min(1).optional(),
        query: z.string().trim().min(1).max(200).optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(16000).optional(),
        path: z.array(z.number().int().nonnegative()).max(3000).optional(),
        seed: z.number().int().min(0).max(4294967295).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, mode, passageId, query, offset = 0, limit, path, seed }) => {
      try {
        const { bookDir } = await location(bookId)
        const file = await readNarrative(bookDir)
        const { revision } = file
        if (mode === 'source') return jsonResult(readWindow(file, undefined, offset, limit))
        if (mode === 'passage') {
          if (!passageId) throw Error('Informe passageId.')
          return jsonResult(readWindow(file, passageId, offset, limit))
        }
        if (mode === 'search') {
          if (!query) throw Error('Informe query.')
          const needle = query.toLowerCase(),
            items = []
          let scene: string | undefined,
            count = 0
          for (const [index, line] of file.source.split(/\r?\n/).entries()) {
            scene = line.trim().match(/^::\s*([\w.-]+)/)?.[1] ?? scene
            const pos = line.toLowerCase().indexOf(needle)
            if (pos < 0 || count++ < offset) continue
            if (items.length < Math.min(limit ?? 10, 20))
              items.push({
                line: index + 1,
                passageId: scene,
                text: line.slice(Math.max(0, pos - 80), pos + needle.length + 80),
              })
          }
          return jsonResult({
            revision,
            items,
            total: count,
            nextOffset: offset + items.length < count ? offset + items.length : null,
          })
        }
        if (mode === 'overview' && !file.source.trim()) return jsonResult({ revision, empty: true })
        const story = compile(file.source)
        if (mode === 'review' || mode === 'routes') {
          function page<T>(rows: T[]) {
            const items = rows.slice(offset, offset + Math.min(limit ?? 5, 10))
            return {
              revision,
              items,
              total: rows.length,
              nextOffset: offset + items.length < rows.length ? offset + items.length : null,
            }
          }
          if (mode === 'review') {
            const board = await reviewBoard(bookDir, story)
            return jsonResult(
              page(
                story.scenes
                  .filter((s) => !passageId || s.id === passageId)
                  .map((s) => ({
                    id: s.id,
                    ...(Object.hasOwn(board.items, s.id)
                      ? board.items[s.id]
                      : { stage: 'draft', stale: false, note: '' }),
                  })),
              ),
            )
          }
          const report = inspectRoutes(story, seed)
          return jsonResult({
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
          return jsonResult({
            revision,
            ...describeStory(story),
            scenes,
            nextOffset:
              offset + scenes.length < story.scenes.length ? offset + scenes.length : null,
          })
        }
        if (mode === 'plot')
          return jsonResult({
            revision,
            plot: story.plot,
            initial: story.initial,
            expectations: story.expectations,
            goals: story.goals,
            events: story.events,
            graph: story.scenes.map(({ id, title, choices, act, effects, end }) => ({
              id,
              title,
              choices,
              act,
              effects,
              end,
            })),
          })
        if (mode === 'audit') return jsonResult({ revision, ...explore(story, 3000, seed) })
        if (mode === 'paper') {
          const { sections, unseen, untested } = paperEdition(story)
          return jsonResult({
            revision,
            sections: sections.length,
            unseen,
            untested,
            scope: 'graph',
          })
        }
        const engine = runtime(story),
          state = engine.replay(path ?? [], seed)
        const view = engine.view(state)
        return jsonResult({
          revision,
          state,
          view: {
            scene: view.scene,
            text: view.text,
            choices: view.choices,
          },
        })
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )
}
