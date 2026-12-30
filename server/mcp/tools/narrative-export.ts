import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { editionFormats, renderNarrativeEdition } from '../../core/narrative-edition.ts'
import { readNarrative } from '../../core/narrative.ts'
import { createExportFolder } from '../../core/reader-exporter.ts'
import { errorResult, jsonResult } from '../helpers.ts'
import { type NarrativeLocation, revisionSchema, seedSchema } from './narrative-contract.ts'

export function registerNarrativeExport(server: McpServer, location: NarrativeLocation) {
  server.registerTool(
    'gw_narrative_export',
    {
      title: 'Conferir ou exportar livro-jogo localmente',
      description:
        'Gera a edição salva pelo motor do Writer. PDF inclui contagem de páginas e índice paginado. html é o leitor, proof a prova com ficha, zip o site estático e hosted o pacote de servidor. dryRun padrão confere sem gravar. Só use false a pedido. Nenhum envio externo.',
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      inputSchema: {
        bookId: z.string().min(1),
        revision: revisionSchema,
        format: z.enum(editionFormats),
        paper: z
          .object({
            order: z.enum(['source', 'shuffle']),
            seed: seedSchema,
            separate: z.boolean(),
          })
          .strict()
          .optional(),
        offset: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(50).optional(),
        dryRun: z.boolean().optional(),
      },
    },
    async ({ bookId, revision, format, paper, offset = 0, limit = 20, dryRun = true }) => {
      try {
        if (paper && format !== 'pdf') throw Error('paper é exclusivo do PDF.')
        const { bookDir, meta } = await location(bookId)
        const file = await readNarrative(bookDir)
        if (file.revision !== revision) throw Error('revision_conflict')
        const { data, report } = await renderNarrativeEdition(bookDir, meta, {
          format,
          source: file.source,
          paper,
          title: meta.title || bookId,
          author: meta.author,
        })
        const details = report && {
          pages: report.pages,
          unseen: report.unseen,
          untested: report.untested,
          sections: report.index.length,
          index: report.index
            .slice(offset, offset + limit)
            .map(({ number, id, page }) => ({ number, id, page })),
          nextOffset: offset + limit < report.index.length ? offset + limit : null,
        }
        let filePath: string | undefined
        if (!dryRun) {
          const root = process.env.GW_DATA_DIR || path.resolve(import.meta.dirname, '../../..')
          const folder = await createExportFolder(root, bookId)
          const extension = format === 'hosted' ? 'zip' : format === 'proof' ? 'html' : format
          filePath = path.join(folder, bookId + '-' + format + '.' + extension)
          await writeFile(filePath, data, { flag: 'wx' })
        }
        return jsonResult({
          revision,
          format,
          bytes: Buffer.byteLength(data),
          filePath,
          exported: !dryRun,
          ...details,
        })
      } catch (error) {
        return errorResult(String(error))
      }
    },
  )
}
