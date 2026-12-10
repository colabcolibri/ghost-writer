import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { SECTION_PRESETS, type ChapterKind } from '../../../src/lib/editorial-sections.ts'
import {
  deleteChapter,
  readChapter,
  replaceInChapter,
  saveChapter,
} from '../../core/book-service.ts'
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'

const PRESET_IDS = SECTION_PRESETS.map((p) => p.id) as [string, ...string[]]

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
      title: 'Salvar capítulo ou seção (pré/textual/pós)',
      description:
        'Cria ou sobrescreve o conteúdo Markdown completo de um capítulo, pré-textual ou pós-textual e atualiza o book.json. Para edições pontuais em capítulos existentes, prefira gw_replace_in_chapter.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        chapterId: z.string().min(1).describe('ID do capítulo ou seção'),
        content: z
          .string()
          .describe('Conteúdo Markdown completo (se vazio e preset informado, gera o template padrão)'),
        title: z.string().optional().describe('Título da seção (obrigatório ao criar sem preset)'),
        partId: z.string().optional().describe('ID da parte no book.json'),
        status: z.string().optional().describe('Status do capítulo (ex: rascunho, revisao, pronto)'),
        kind: z
          .enum(['cover', 'toc', 'frontmatter', 'chapter', 'backmatter', 'promo'])
          .optional()
          .describe('Categoria estrutural: cover, toc, frontmatter (pré-textual), chapter (textual), backmatter (pós-textual), promo (convite/divulgação sem numeração no final do PDF)'),
        hideChrome: z
          .boolean()
          .optional()
          .describe('Ocultar cabeçalho e numeração de página no PDF'),
        preset: z
          .enum(PRESET_IDS)
          .optional()
          .describe('Modelo editorial padronizado (ex: dedicatoria, epigrafe, agradecimentos, prefacio, capitulo, posfacio, sobre-autor, colofao [Ficha Técnica], convite)'),
        lang: z.string().optional().describe('Código do idioma traduzido (ex: en). Salva em translations/<lang>/chapters/.'),
        knowledgeRefs: z
          .array(z.string())
          .optional()
          .describe('Arquivos da base de conhecimento (referencias/) vinculados diretamente a este capítulo (ex: ["36-habilidades.csv"])'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, chapterId, content, title, partId, status, kind, hideChrome, preset, lang, knowledgeRefs }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] save_chapter: ${chapterId}${lang ? ` (${lang})` : ''}`,
          async () => {
            const result = await saveChapter(booksRoot, bookId, chapterId, content, {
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
          },
        )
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
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] replace_in_chapter: ${chapterId}${lang ? ` (${lang})` : ''}`,
          async () => {
            const result = await replaceInChapter(
              booksRoot,
              bookId,
              chapterId,
              search,
              replace,
              replaceAll ?? false,
              lang,
            )
            return { ok: true, ...result }
          },
        )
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
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] delete_chapter: ${chapterId}`,
          async () => {
            await deleteChapter(booksRoot, bookId, chapterId, removeFromMeta ?? true)
            return { ok: true, deleted: chapterId }
          },
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
