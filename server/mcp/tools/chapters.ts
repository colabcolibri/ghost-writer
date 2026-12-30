import { versionChapter } from '../../core/chapter-write.ts'
import { propose, proposal } from '../../core/proposals.ts'
import { chapterExcerpt, chapterRevision } from '../../core/chapter-revision.ts'
import { markdownFootnoteHint, withWriteLock } from '@ghost/engine'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { SECTION_PRESETS, type ChapterKind } from '../../../src/lib/editorial-sections.ts'
import {
  deleteChapter,
  readChapter,
  resolveBookLocation,
  replaceInChapter,
  saveChapter,
} from '../../core/book-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

const PRESET_IDS = SECTION_PRESETS.map((p) => p.id) as [string, ...string[]]

export function registerChapterTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_propose_edit',
    {
      title: 'Propor uma revisão',
      description:
        'Sugira a substituição de um trecho único do capítulo original para aprovação no Coautor. Não edita o livro. Use revision de gw_get_chapter em expectedRevision.',
      inputSchema: proposal.shape,
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async (input) => {
      try {
        return jsonResult(await propose(booksRoot, input))
      } catch (error) {
        return errorResult(error)
      }
    },
  )
  server.registerTool(
    'gw_get_chapter',
    {
      title: 'Ler capítulo',
      description:
        'Lê o conteúdo Markdown e os metadados de um capítulo específico (ou sua tradução via lang).',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo (ex: cap-01)'),
        offset: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe('Início do trecho. Use nextOffset para continuar.'),
        limit: z
          .number()
          .int()
          .min(2)
          .max(16000)
          .optional()
          .describe('Caracteres do trecho. Omita ambos para ler o capítulo inteiro.'),
        lang: z
          .string()
          .optional()
          .describe('Código do idioma traduzido (ex: en). Omita para o original.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, chapterId, lang, offset, limit }) => {
      try {
        const result = await readChapter(booksRoot, bookId, chapterId, lang)
        const revision = chapterRevision(result.content)
        const excerpt =
          offset === undefined && limit === undefined
            ? {}
            : chapterExcerpt(result.content, offset, limit)
        return jsonResult({ ...result, ...excerpt, revision })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_chapter',
    {
      title: 'Salvar, editar trecho ou excluir capítulo',
      description:
        'Mutação unificada de capítulo/seção: action="replace" (edita trecho exato com search/replace sem reescrever o arquivo), action="save" (cria/sobrescreve capítulo/seção com content e metadados opcionais) ou action="delete" (remove capítulo). Suporta Markdown completo (H1–H5, tabelas GFM, checklists, ==destaque== e :::callout[info|tip|warning|danger]\\n...\\n:::).' +
        ' ' +
        markdownFootnoteHint,
      inputSchema: {
        action: z.enum(['save', 'replace', 'delete']),
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo ou seção'),
        // save
        content: z.string().optional().describe('[save] Conteúdo Markdown completo'),
        title: z.string().optional().describe('[save] Título da seção'),
        partId: z.string().optional().describe('[save] ID da parte no book.json'),
        status: z.string().optional().describe('[save] Status (rascunho, revisao, pronto)'),
        kind: z
          .enum(['cover', 'toc', 'catalog', 'frontmatter', 'chapter', 'backmatter', 'promo'])
          .optional()
          .describe('[save] Categoria: cover, toc, frontmatter, chapter, backmatter, promo'),
        hideChrome: z.boolean().optional().describe('[save] Ocultar cabeçalho e página no PDF'),
        preset: z.enum(PRESET_IDS).optional().describe('[save] Preset editorial'),
        knowledgeRefs: z
          .array(z.string())
          .optional()
          .describe('[save] Arquivos de conhecimento vinculados'),
        // replace
        search: z.string().optional().describe('[replace] Trecho exato a localizar'),
        replace: z.string().optional().describe('[replace] Novo texto'),
        replaceAll: z.boolean().optional().describe('[replace] Substituir todas as ocorrências'),
        expectedRevision: z
          .string()
          .optional()
          .describe('Revisão de gw_get_chapter. Impede sobrescrever alterações posteriores.'),
        // shared
        lang: z.string().optional().describe('[save|replace] Código do idioma traduzido (ex: en)'),
        // delete
        removeFromMeta: z
          .boolean()
          .optional()
          .describe('[delete] Remover também do book.json (padrão: true)'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({
      action,
      bookId,
      chapterId,
      content,
      title,
      partId,
      status,
      kind,
      hideChrome,
      preset,
      knowledgeRefs,
      search,
      replace,
      replaceAll,
      lang,
      removeFromMeta,
      expectedRevision,
    }) => {
      try {
        const loc = await resolveBookLocation(booksRoot, bookId)
        return await withWriteLock('book:' + loc.gitRoot, async () => {
          if (expectedRevision !== undefined) {
            const current = await readChapter(
              booksRoot,
              bookId,
              chapterId,
              action === 'delete' ? undefined : lang,
            )
            if (chapterRevision(current.content) !== expectedRevision) {
              throw Error(
                'O capítulo mudou. Releia a versão atual e reconcilie o trecho antes de editar.',
              )
            }
          }
          const { result, receipt } = await versionChapter(
            loc,
            chapterId,
            `[mcp] chapter.${action}: ${chapterId}${lang ? ` (${lang})` : ''}`,
            async () => {
              if (action === 'save') {
                const result = await saveChapter(booksRoot, bookId, chapterId, content ?? '', {
                  title,
                  partId,
                  status,
                  kind: kind as ChapterKind | undefined,
                  hideChrome,
                  presetId: preset,
                  lang,
                  knowledgeRefs,
                })
                return { ok: true, ...result }
              }
              if (action === 'replace') {
                if (!search)
                  throw new Error('Parâmetro "search" é obrigatório para action="replace".')
                const result = await replaceInChapter(
                  booksRoot,
                  bookId,
                  chapterId,
                  search,
                  replace ?? '',
                  replaceAll ?? false,
                  lang,
                )
                return { ok: true, ...result }
              }
              await deleteChapter(booksRoot, bookId, chapterId, removeFromMeta ?? true)
              return { ok: true, deleted: chapterId }
            },
            action === 'delete' ? undefined : lang,
          )
          return jsonResult({ ...result, ...receipt })
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
