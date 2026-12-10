import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  createBook,
  deletePart,
  getBookOverview,
  listBooks,
  loadBookBundle,
  searchBook,
  updateBookAgentContext,
  updateBookMeta,
  updateNonfictionTaxonomy,
  updateTranslationMeta,
  upsertPart,
  type BookMetaFile,
} from '../../core/book-service.ts'
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'

export function registerBookTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_list_books',
    {
      title: 'Listar livros',
      description: 'Lista todos os livros disponíveis na pasta ativa com título, contagem de capítulos e palavras.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const books = await listBooks(booksRoot)
        return jsonResult({ books })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_create_book',
    {
      title: 'Criar novo livro',
      description: 'Cria um novo livro já estruturado com as 3 seções canônicas (Pré-textual, Textual, Pós-textual) e capítulo inicial.',
      inputSchema: {
        title: z.string().min(1),
        subtitle: z.string().optional(),
        author: z.string().optional(),
        description: z.string().optional(),
        bookKind: z.enum(['fiction', 'nonfiction']).optional().describe('Tipo do livro: fiction (padrão) ou nonfiction'),
        targetWords: z.number().int().positive().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      try {
        const created = await createBook(booksRoot, input)
        return withBookSnapshot(booksRoot, created.id, `[mcp] create_book: ${input.title}`, async () => created)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_book_overview',
    {
      title: 'Visão geral do livro',
      description:
        'Retorna metadados, partes e índice de capítulos (ID, título, status e palavras) de um livro sem carregar o conteúdo completo.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro (ex: a-arte-da-escuta)'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const overview = await getBookOverview(booksRoot, bookId)
        if (!overview) {
          return errorResult(`Livro "${bookId}" não encontrado.`)
        }
        return jsonResult(overview)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_search_book',
    {
      title: 'Buscar no livro',
      description: 'Busca palavras ou trechos em todos os capítulos do livro (ou em uma tradução via lang) retornando snippets e índices.',
      inputSchema: {
        bookId: z.string().min(1),
        query: z.string().min(2),
        lang: z.string().optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, query, lang }) => {
      try {
        const results = await searchBook(booksRoot, bookId, query, lang)
        return jsonResult({ count: results.length, results })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_book_meta',
    {
      title: 'Atualizar metadados do livro',
      description: 'Atualiza o book.json de um livro existente.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        meta: z.record(z.string(), z.unknown()).describe('Objeto completo de book.json atualizado'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, meta }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_meta', async () => {
          const result = await updateBookMeta(booksRoot, bookId, meta as BookMetaFile)
          return { ok: true, updatedAt: result.updatedAt }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_nonfiction_taxonomy',
    {
      title: 'Configurar taxonomia estruturante (Não-Ficção)',
      description:
        'Define quais tipos de ficha padrão ficam ativos (concept, practice, case_study, framework, reference, myth), adiciona tipos customizados (com descrição e critério de inclusão) e registra critérios extras de verificação/auditoria específicos deste livro de Não-Ficção.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        entityTypes: z
          .array(
            z.object({
              id: z.string().min(1).describe('Slug único do tipo (ex: concept, framework, reference, myth, ou customizado)'),
              label: z.string().min(1).describe('Nome exibido na interface'),
              description: z.string().optional().describe('O que representa este tipo no livro'),
              criteria: z.string().optional().describe('Critério de quando cadastrar ou não uma ficha deste tipo'),
              enabled: z.boolean().optional().describe('Se o tipo está ativo neste livro (default: true)'),
            }),
          )
          .min(1),
        verificationCriteria: z
          .array(z.string().min(1))
          .optional()
          .describe('Lista de critérios extras de verificação/auditoria específicos desta obra'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, entityTypes, verificationCriteria }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] update_nonfiction_taxonomy', async () => {
          const result = await updateNonfictionTaxonomy(booksRoot, bookId, {
            entityTypes,
            verificationCriteria,
          })
          return { ok: true, ...result }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_agent_context',
    {
      title: 'Atualizar diretrizes de agentes IA do livro',
      description:
        'Atualiza os campos de contexto editorial para agentes IA (genreAndAudience, writingVoice, imageStyleGuide, worldRules, editorialGuidelines) em book.json sem sobrescrever o restante do arquivo.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        genreAndAudience: z.string().optional().describe('Gênero e público-alvo'),
        writingVoice: z.string().optional().describe('Tom e voz narrativa'),
        imageStyleGuide: z.string().optional().describe('Guia de estilo visual e ilustrações'),
        worldRules: z.string().optional().describe('Regras do mundo (ficção) ou tese/princípios (não-ficção)'),
        editorialGuidelines: z.string().optional().describe('Diretrizes e restrições editoriais'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, genreAndAudience, writingVoice, imageStyleGuide, worldRules, editorialGuidelines }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] update_agent_context', async () => {
          const result = await updateBookAgentContext(booksRoot, bookId, {
            genreAndAudience,
            writingVoice,
            imageStyleGuide,
            worldRules,
            editorialGuidelines,
          })
          return { ok: true, ...result }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  const DUOTONE_PRESETS_BY_ID: Record<
    string,
    {
      shadowColor: string
      highlightColor: string
      matchPaperHighlight: boolean
      intensity: number
      contrast: number
      blendWithPaper: boolean
    }
  > = {
    'ink-paper': {
      shadowColor: '#1f1c18',
      highlightColor: '#f7f3eb',
      matchPaperHighlight: true,
      intensity: 100,
      contrast: 110,
      blendWithPaper: true,
    },
    'classic-sepia': {
      shadowColor: '#3b2616',
      highlightColor: '#f5ebd8',
      matchPaperHighlight: false,
      intensity: 92,
      contrast: 106,
      blendWithPaper: false,
    },
    'burgundy-ivory': {
      shadowColor: '#4c1421',
      highlightColor: '#f7f1e6',
      matchPaperHighlight: false,
      intensity: 90,
      contrast: 108,
      blendWithPaper: false,
    },
    'night-indigo': {
      shadowColor: '#162447',
      highlightColor: '#f2f4f8',
      matchPaperHighlight: false,
      intensity: 92,
      contrast: 110,
      blendWithPaper: false,
    },
    'moss-parchment': {
      shadowColor: '#1e3326',
      highlightColor: '#f4f0e4',
      matchPaperHighlight: false,
      intensity: 88,
      contrast: 106,
      blendWithPaper: false,
    },
    'antique-gold': {
      shadowColor: '#3d2a10',
      highlightColor: '#f7edd4',
      matchPaperHighlight: false,
      intensity: 85,
      contrast: 108,
      blendWithPaper: false,
    },
  }

  server.registerTool(
    'gw_update_book_layout',
    {
      title: 'Atualizar layout e estilo visual das imagens do livro',
      description:
        'Atualiza parcialmente layoutConfig em book.json: tipografia (fontSize, lineHeight, paragraphGap, firstLineIndent) e estilo editorial global das imagens (duotone, P&B, paletas prontas, cores, intensidade, contraste, fusão com o papel, bordas, cantos, exibir/ocultar legendas e aplicar na capa).',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        pageTemplate: z
          .enum([
            'editorial-classico',
            'literario-elegante',
            'pocket-romance',
            'moderno-nao-ficcao',
            'caderno-pratico',
            'ensaio-academico',
          ])
          .optional()
          .describe(
            'Template editorial das páginas. Ficção: editorial-classico, literario-elegante, pocket-romance. Não-ficção: moderno-nao-ficcao, caderno-pratico, ensaio-academico.',
          ),
        fontFamily: z
          .enum(['newsreader', 'eb-garamond', 'lora', 'merriweather', 'inter'])
          .optional()
          .describe('Família tipográfica do livro'),
        fontSize: z.number().min(12).max(20).optional(),
        lineHeight: z.number().min(1.2).max(2.2).optional(),
        paragraphGap: z.number().min(0).max(24).optional(),
        firstLineIndent: z.number().min(0).max(48).optional(),
        textAlign: z
          .enum(['justify', 'left'])
          .optional()
          .describe('Alinhamento padrão dos parágrafos: justify (justificado) ou left (alinhado à esquerda)'),
        hyphenation: z
          .boolean()
          .optional()
          .describe('Ativa hifenização automática (evita buracos no justificado)'),
        paperColor: z
          .string()
          .optional()
          .describe('Cor hex do fundo da página na prévia e no PDF (ex: #ffffff, #faf7f0, #f5efe2, #efe4ce)'),
        imageStyle: z
          .object({
            mode: z.enum(['none', 'duotone', 'grayscale']).optional(),
            preset: z
              .enum([
                'ink-paper',
                'classic-sepia',
                'burgundy-ivory',
                'night-indigo',
                'moss-parchment',
                'antique-gold',
              ])
              .optional()
              .describe('Aplica uma paleta duotone editorial pronta'),
            shadowColor: z.string().optional().describe('Hex da cor das sombras (ex: #261e1a)'),
            highlightColor: z.string().optional().describe('Hex da cor das luzes (ex: #f7f3eb)'),
            matchPaperHighlight: z
              .boolean()
              .optional()
              .describe('Usa o tom exato do papel nas luzes para fundir com o fundo'),
            intensity: z.number().min(0).max(100).optional(),
            contrast: z.number().min(75).max(150).optional(),
            blendWithPaper: z
              .boolean()
              .optional()
              .describe('Ativa mix-blend-mode multiply para integrar fundos claros ao papel'),
            border: z.enum(['none', 'thin', 'double']).optional(),
            corners: z.enum(['sharp', 'subtle']).optional(),
            showCaptions: z
              .boolean()
              .optional()
              .describe('Mostra (true) ou oculta (false) legendas abaixo das imagens'),
            applyToCover: z.boolean().optional(),
          })
          .optional(),
        editorialRules: z
          .object({
            avoidOrphanHeadings: z.boolean().optional(),
            noIndentAfterHeading: z.boolean().optional(),
            avoidOrphanDividers: z.boolean().optional(),
            hideOpeningHeader: z.boolean().optional(),
            dropCap: z.boolean().optional(),
            startChaptersOnOddPage: z.boolean().optional(),
          })
          .optional()
          .describe(
            'Regras editoriais inteligentes ON/OFF (título órfão, sem recuo após título, divisor órfão, ocultar cabeçalho na abertura, capitular e capítulos em página ímpar)',
          ),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({
      bookId,
      pageTemplate,
      fontFamily,
      fontSize,
      lineHeight,
      paragraphGap,
      firstLineIndent,
      textAlign,
      hyphenation,
      paperColor,
      imageStyle,
      editorialRules,
    }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_layout', async () => {
          const bundle = await loadBookBundle(booksRoot, bookId)
          if (!bundle) throw new Error(`Livro não encontrado: ${bookId}`)
          const currentMeta = bundle.meta as BookMetaFile & {
            layoutConfig?: Record<string, unknown>
          }
          const currentLayout = (currentMeta.layoutConfig || {
            fontSize: 15,
            lineHeight: 1.38,
            paragraphGap: 8,
            firstLineIndent: 24,
          }) as Record<string, unknown>

          let nextImageStyle = currentLayout.imageStyle as Record<string, unknown> | undefined
          if (imageStyle) {
            const presetValues = imageStyle.preset ? DUOTONE_PRESETS_BY_ID[imageStyle.preset] : undefined
            const { preset: _preset, ...explicitFields } = imageStyle
            nextImageStyle = {
              mode: 'none',
              shadowColor: '#261e1a',
              highlightColor: '#f7f3eb',
              matchPaperHighlight: true,
              intensity: 95,
              contrast: 108,
              blendWithPaper: false,
              border: 'none',
              corners: 'sharp',
              showCaptions: true,
              applyToCover: false,
              ...(nextImageStyle || {}),
              ...(presetValues ? { mode: 'duotone', ...presetValues } : {}),
              ...Object.fromEntries(
                Object.entries(explicitFields).filter(([, v]) => v !== undefined),
              ),
            }
          }

          const nextEditorialRules = editorialRules
            ? {
                ...((currentLayout.editorialRules as Record<string, unknown> | undefined) || {}),
                ...Object.fromEntries(
                  Object.entries(editorialRules).filter(([, v]) => v !== undefined),
                ),
              }
            : undefined

          const nextLayout: Record<string, unknown> = {
            ...currentLayout,
            ...(fontFamily !== undefined ? { fontFamily } : {}),
            ...(fontSize !== undefined ? { fontSize } : {}),
            ...(lineHeight !== undefined ? { lineHeight } : {}),
            ...(paragraphGap !== undefined ? { paragraphGap } : {}),
            ...(firstLineIndent !== undefined ? { firstLineIndent } : {}),
            ...(textAlign !== undefined ? { textAlign } : {}),
            ...(hyphenation !== undefined ? { hyphenation } : {}),
            ...(paperColor !== undefined ? { paperColor } : {}),
            ...(nextImageStyle ? { imageStyle: nextImageStyle } : {}),
            ...(nextEditorialRules ? { editorialRules: nextEditorialRules } : {}),
          }

          const updatedMeta = {
            ...currentMeta,
            ...(pageTemplate !== undefined ? { pageTemplate } : {}),
            layoutConfig: nextLayout,
          }
          const result = await updateBookMeta(booksRoot, bookId, updatedMeta as BookMetaFile)
          return {
            ok: true,
            updatedAt: result.updatedAt,
            pageTemplate: updatedMeta.pageTemplate,
            layoutConfig: nextLayout,
          }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  const coverSlotSchema = z.object({
    visible: z.boolean().optional(),
    zone: z.enum(['top', 'middle', 'bottom']).optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    offsetY: z.number().min(-120).max(120).optional(),
  })

  server.registerTool(
    'gw_update_book_cover',
    {
      title: 'Atualizar configuração da capa do livro',
      description:
        'Atualiza parcialmente coverConfig em book.json: layout (imagem-central, imagem-cheia, imagem-topo, tipografico, arte-pronta), imagem principal, logo inferior da editora (logoName, logoSize, logoInvert), selo superior (eyebrow), editora (publisher), paleta própria (backgroundColor, textColor), moldura (frameStyle), véu de contraste (overlayStrength: none/soft/medium/strong) e posicionamento individual de blocos (slots: titleBlock, author, tagline, footer).',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro'),
        layout: z
          .enum(['imagem-cheia', 'imagem-topo', 'imagem-central', 'tipografico', 'arte-pronta'])
          .optional(),
        title: z.string().optional(),
        subtitle: z.string().optional(),
        author: z.string().optional(),
        eyebrow: z.string().optional().describe('Selo superior (ex.: Coleção / 2ª Edição)'),
        publisher: z.string().optional().describe('Nome da editora/selo exibido no rodapé da capa'),
        tagline: z.string().optional(),
        imageName: z.string().optional().describe('Nome do arquivo de imagem da capa em assets/'),
        logoName: z.string().optional().describe('Nome do arquivo de logo em assets/ (exibido no rodapé)'),
        logoSize: z.enum(['sm', 'md', 'lg']).optional(),
        logoInvert: z.boolean().optional().describe('Inverte logo escuro para branco em capas escuras'),
        backgroundColor: z.string().optional().describe('Cor hex de fundo da capa (vazio = papel do miolo)'),
        textColor: z.string().optional().describe('Cor hex do texto da capa (vazio = automático)'),
        frameStyle: z.enum(['none', 'thin', 'double']).optional(),
        overlayStrength: z.enum(['none', 'soft', 'medium', 'strong']).optional(),
        textTone: z.enum(['light', 'dark']).optional(),
        slots: z
          .object({
            titleBlock: coverSlotSchema.optional(),
            author: coverSlotSchema.optional(),
            tagline: coverSlotSchema.optional(),
            footer: coverSlotSchema.optional(),
          })
          .optional()
          .describe('Visibilidade, zona (top/middle/bottom), alinhamento (left/center/right) e offsetY de cada elemento da capa'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, slots, ...fields }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_cover', async () => {
          const bundle = await loadBookBundle(booksRoot, bookId)
          if (!bundle) throw new Error(`Livro não encontrado: ${bookId}`)
          const currentMeta = bundle.meta as BookMetaFile & {
            coverConfig?: Record<string, unknown> & {
              slots?: Record<string, Record<string, unknown>>
            }
          }
          const existingSlots = currentMeta.coverConfig?.slots || {}
          const mergedSlots = slots
            ? {
                ...existingSlots,
                ...Object.fromEntries(
                  Object.entries(slots)
                    .filter(([, v]) => v !== undefined)
                    .map(([k, v]) => [
                      k,
                      {
                        ...(existingSlots[k] || {}),
                        ...Object.fromEntries(Object.entries(v!).filter(([, fv]) => fv !== undefined)),
                      },
                    ]),
                ),
              }
            : existingSlots

          const nextCover = {
            layout: 'imagem-central',
            ...(currentMeta.coverConfig || {}),
            ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)),
            ...(slots ? { slots: mergedSlots } : {}),
          }
          const updatedMeta = {
            ...currentMeta,
            coverConfig: nextCover,
          }
          const result = await updateBookMeta(booksRoot, bookId, updatedMeta as BookMetaFile)
          return { ok: true, updatedAt: result.updatedAt, coverConfig: nextCover }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_part',
    {
      title: 'Criar ou atualizar Parte (Corpo)',
      description: 'Cria ou renomeia/reordena uma Parte dentro do corpo (Textual) do livro em book.json.',
      inputSchema: {
        bookId: z.string().min(1),
        partId: z.string().min(1).describe('ID da parte (ex: parte-1, parte-2)'),
        title: z.string().min(1).describe('Título da parte (ex: Parte II — A Guilda)'),
        order: z.number().int().positive().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, partId, title, order }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] upsert_part: ${partId}`, async () =>
          upsertPart(booksRoot, bookId, { id: partId, title, order }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_part',
    {
      title: 'Excluir Parte (Corpo)',
      description: 'Remove uma Parte vazia do book.json (falha se houver capítulos vinculados).',
      inputSchema: {
        bookId: z.string().min(1),
        partId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, partId }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_part: ${partId}`, async () =>
          deletePart(booksRoot, bookId, partId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_translation_meta',
    {
      title: 'Atualizar metadados de tradução',
      description: 'Adiciona ou atualiza uma edição traduzida (ex: en, es) em book.json -> translations.',
      inputSchema: {
        bookId: z.string().min(1),
        code: z.string().min(2).describe('Código do idioma (ex: en)'),
        label: z.string().min(1).describe('Rótulo exibido (ex: English)'),
        title: z.string().optional(),
        subtitle: z.string().optional(),
        description: z.string().optional(),
        chapterTitles: z.record(z.string(), z.string()).optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, ...translation }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] update_translation_meta: ${translation.code}`,
          async () => updateTranslationMeta(booksRoot, bookId, translation),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
