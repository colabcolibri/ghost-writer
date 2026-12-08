import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  deleteChapter,
  readChapter,
  replaceInChapter,
  saveChapter,
} from '../../core/book-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function registerChapterTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_get_chapter',
    {
      title: 'Ler capítulo',
      description: 'Lê o conteúdo Markdown e os metadados de um capítulo específico (ou sua tradução via lang).',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo (ex: 09-cap-01-festival-das-luzes)'),
        lang: z.string().optional().describe('Código do idioma traduzido (ex: en). Omita para o original.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, chapterId, lang }) => {
      try {
        const data = await readChapter(booksRoot, bookId, chapterId, lang)
        return jsonResult(data)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_chapter',
    {
      title: 'Salvar capítulo completo',
      description:
        'Cria ou sobrescreve o conteúdo Markdown completo de um capítulo e atualiza o book.json. Para edições pontuais em capítulos existentes, prefira gw_replace_in_chapter.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo'),
        content: z.string().describe('Conteúdo Markdown completo do capítulo'),
        title: z.string().optional().describe('Novo título do capítulo (obrigatório ao criar capítulo novo)'),
        partId: z.string().optional().describe('ID da parte no book.json'),
        status: z.string().optional().describe('Status do capítulo (ex: rascunho, revisao, pronto)'),
        lang: z.string().optional().describe('Código do idioma traduzido (ex: en). Salva em translations/<lang>/chapters/.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, chapterId, content, title, partId, status, lang }) => {
      try {
        const result = await saveChapter(booksRoot, bookId, chapterId, content, {
          title,
          partId,
          status,
          lang,
        })
        return jsonResult({ ok: true, ...result })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_replace_in_chapter',
    {
      title: 'Editar trecho do capítulo',
      description:
        'Substitui um trecho exato dentro de um capítulo sem reescrever o arquivo inteiro. Falha se o trecho não existir ou for ambíguo (a menos que replaceAll=true).',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo'),
        search: z.string().min(1).describe('Trecho exato a localizar no capítulo'),
        replace: z.string().describe('Novo texto que substituirá o trecho'),
        replaceAll: z.boolean().optional().describe('Substituir todas as ocorrências (padrão: false)'),
        lang: z.string().optional().describe('Código do idioma traduzido (ex: en). Omita para o original.'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({ bookId, chapterId, search, replace, replaceAll, lang }) => {
      try {
        const result = await replaceInChapter(
          booksRoot,
          bookId,
          chapterId,
          search,
          replace,
          replaceAll ?? false,
          lang,
        )
        return jsonResult({ ok: true, ...result })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_chapter',
    {
      title: 'Excluir capítulo',
      description: 'Remove o arquivo de capítulo e opcionalmente sua entrada do book.json. Ação destrutiva.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo a remover'),
        removeFromMeta: z
          .boolean()
          .optional()
          .describe('Se true, também remove o capítulo do book.json (padrão: true)'),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, chapterId, removeFromMeta }) => {
      try {
        await deleteChapter(booksRoot, bookId, chapterId, removeFromMeta ?? true)
        return jsonResult({ ok: true, deleted: chapterId })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
