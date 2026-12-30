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
import { errorResult, jsonResult, requireField, withBookSnapshot } from '../helpers.ts'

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

const coverSlotSchema = z.object({
  visible: z.boolean().optional(),
  zone: z.enum(['top', 'middle', 'bottom']).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  offsetY: z.number().min(-120).max(120).optional(),
})

const layoutSchema = z.object({
  pageTemplate: z
    .enum([
      'editorial-classico',
      'literario-elegante',
      'pocket-romance',
      'moderno-nao-ficcao',
      'caderno-pratico',
      'ensaio-academico',
    ])
    .optional(),
  fontFamily: z.enum(['newsreader', 'eb-garamond', 'lora', 'merriweather', 'inter']).optional(),
  fontSize: z.number().min(12).max(20).optional(),
  lineHeight: z.number().min(1.2).max(2.2).optional(),
  paragraphGap: z.number().min(0).max(24).optional(),
  firstLineIndent: z.number().min(0).max(48).optional(),
  textAlign: z.enum(['justify', 'left']).optional(),
  hyphenation: z.boolean().optional(),
  textWrap: z.enum(['wrap', 'pretty']).optional(),
  paperColor: z.string().optional(),
  imageStyle: z
    .object({
      mode: z.enum(['none', 'duotone', 'grayscale']).optional(),
      preset: z
        .enum(['ink-paper', 'classic-sepia', 'burgundy-ivory', 'night-indigo', 'moss-parchment', 'antique-gold'])
        .optional(),
      shadowColor: z.string().optional(),
      highlightColor: z.string().optional(),
      matchPaperHighlight: z.boolean().optional(),
      intensity: z.number().min(0).max(100).optional(),
      contrast: z.number().min(75).max(150).optional(),
      blendWithPaper: z.boolean().optional(),
      border: z.enum(['none', 'thin', 'double']).optional(),
      corners: z.enum(['sharp', 'subtle']).optional(),
      showCaptions: z.boolean().optional(),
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
      allowParagraphSplit: z.boolean().optional(),
    })
    .optional(),
})

const coverSchema = z.object({
  layout: z.enum(['imagem-cheia', 'imagem-topo', 'imagem-central', 'tipografico', 'arte-pronta']).optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  author: z.string().optional(),
  eyebrow: z.string().optional(),
  publisher: z.string().optional(),
  tagline: z.string().optional(),
  imageName: z.string().optional(),
  logoName: z.string().optional(),
  logoSize: z.enum(['sm', 'md', 'lg']).optional(),
  logoInvert: z.boolean().optional(),
  backgroundColor: z.string().optional(),
  textColor: z.string().optional(),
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
    .optional(),
})

export function registerBookTools(server: McpServer, booksRoot: string): void {
  // === READ-ONLY TOOLS ===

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
    'gw_get_book_overview',
    {
      title: 'Visão geral do livro',
      description:
        'Retorna metadados (incluindo agentContext, layoutConfig, coverConfig e nonfictionTaxonomy), formato e índice. Para format=interactive continue com gw_narrative em overview.',
      inputSchema: {
        bookId: z.string().min(1).describe('ID do livro em foco. Use o ID recebido no contexto ou consulte gw_list_books.'),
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
      description: 'Busca palavras ou trechos literais em todos os capítulos do livro (ou em uma tradução via lang) retornando snippets e índices.',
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

  // === CONSOLIDATED MUTATION TOOL ===

  server.registerTool(
    'gw_mutate_book',
    {
      title: 'Criar ou configurar livro, partes, layout, capa e diretrizes',
      description:
        'Mutação unificada do livro: target="book" (action="create"), "meta" (book.json), "taxonomy" (taxonomia Não-Ficção), "agent_context" (voz/regras/estilo), "layout" (tipografia/papel/imageStyle/regras editoriais), "cover" (capa e slots), "part" (action="upsert"|"delete") ou "translation" (edição traduzida).',
      inputSchema: {
        target: z.enum(['book', 'meta', 'taxonomy', 'agent_context', 'layout', 'cover', 'part', 'translation']),
        action: z.enum(['create', 'update', 'upsert', 'delete']).optional().describe('Padrão: create para book, upsert para part/translation, update para os demais'),
        bookId: z.string().optional().describe('Obrigatório para todos os targets exceto book.create'),
        // book.create & part.upsert
        title: z.string().optional(),
        subtitle: z.string().optional(),
        author: z.string().optional(),
        description: z.string().optional(),
        bookKind: z.enum(['fiction', 'nonfiction']).optional(),
        format:z.enum(['linear','interactive']).optional().describe('Somente na criação da obra'),
        targetWords: z.number().int().positive().optional(),
        // meta
        meta: z.record(z.string(), z.unknown()).optional().describe('[meta] Somente campos locais a alterar. Preserve capítulos e partes omitindo essas chaves. Não envie a resposta completa de gw_get_book_overview.'),
        // taxonomy
        entityTypes: z
          .array(
            z.object({
              id: z.string().min(1),
              label: z.string().min(1),
              description: z.string().optional(),
              criteria: z.string().optional(),
              enabled: z.boolean().optional(),
            }),
          )
          .optional()
          .describe('[taxonomy] Tipos de ficha estruturantes'),
        verificationCriteria: z.array(z.string().min(1)).optional().describe('[taxonomy] Critérios extras de auditoria'),
        // agent_context
        genreAndAudience: z.string().optional(),
        writingVoice: z.string().optional(),
        imageStyleGuide: z.string().optional(),
        worldRules: z.string().optional(),
        editorialGuidelines: z.string().optional(),
        // layout & cover
        layout: layoutSchema.optional().describe('[layout] Configurações parciais de layoutConfig/pageTemplate'),
        cover: coverSchema.optional().describe('[cover] Configurações parciais de coverConfig'),
        // part
        partId: z.string().optional().describe('[part] ID da parte (ex: parte-1)'),
        order: z.number().int().positive().optional().describe('[part] Ordem da parte'),
        // translation
        translation: z
          .object({
            code: z.string().min(2),
            label: z.string().min(1),
            title: z.string().optional(),
            subtitle: z.string().optional(),
            description: z.string().optional(),
            chapterTitles: z.record(z.string(), z.string()).optional(),
          })
          .optional()
          .describe('[translation] Metadados da edição traduzida'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async (input) => {
      try {
        const { target } = input
        const action = input.action || (target === 'book' ? 'create' : target === 'part' || target === 'translation' ? 'upsert' : 'update')

        if (target === 'book') {
          if (action !== 'create') throw new Error(`target="book" suporta apenas action="create".`)
          const title = requireField(input.title, 'title', 'book.create')
          const created = await createBook(booksRoot, {
            title,
            subtitle: input.subtitle,
            author: input.author,
            description: input.description,
            bookKind: input.bookKind,
            format:input.format,
            targetWords: input.targetWords,
          })
          return withBookSnapshot(booksRoot, created.id, `[mcp] create_book: ${title}`, async () => created)
        }

        const bookId = requireField(input.bookId, 'bookId', `target="${target}"`)

        if (target === 'meta') {
          const meta = requireField(input.meta, 'meta', 'target="meta"')
          return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_meta', async () => {
            const result = await updateBookMeta(booksRoot, bookId, meta as Partial<BookMetaFile>, 'patch')
            return { ok: true, updatedAt: result.updatedAt }
          })
        }

        if (target === 'taxonomy') {
          const entityTypes = requireField(input.entityTypes, 'entityTypes', 'target="taxonomy"')
          return await withBookSnapshot(booksRoot, bookId, '[mcp] update_nonfiction_taxonomy', async () => {
            const result = await updateNonfictionTaxonomy(booksRoot, bookId, {
              entityTypes,
              verificationCriteria: input.verificationCriteria,
            })
            return { ok: true, ...result }
          })
        }

        if (target === 'agent_context') {
          return await withBookSnapshot(booksRoot, bookId, '[mcp] update_agent_context', async () => {
            const result = await updateBookAgentContext(booksRoot, bookId, {
              genreAndAudience: input.genreAndAudience,
              writingVoice: input.writingVoice,
              imageStyleGuide: input.imageStyleGuide,
              worldRules: input.worldRules,
              editorialGuidelines: input.editorialGuidelines,
            })
            return { ok: true, ...result }
          })
        }

        if (target === 'layout') {
          const layoutInput = requireField(input.layout, 'layout', 'target="layout"')
          return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_layout', async () => {
            const bundle = await loadBookBundle(booksRoot, bookId)
            if (!bundle) throw new Error(`Livro não encontrado: ${bookId}`)
            const currentMeta = bundle.meta as BookMetaFile & { layoutConfig?: Record<string, unknown> }
            const currentLayout = (currentMeta.layoutConfig || {
              fontSize: 15,
              lineHeight: 1.38,
              paragraphGap: 8,
              firstLineIndent: 24,
            }) as Record<string, unknown>

            let nextImageStyle = currentLayout.imageStyle as Record<string, unknown> | undefined
            if (layoutInput.imageStyle) {
              const presetValues = layoutInput.imageStyle.preset
                ? DUOTONE_PRESETS_BY_ID[layoutInput.imageStyle.preset]
                : undefined
              const { preset: _preset, ...explicitFields } = layoutInput.imageStyle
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
                ...Object.fromEntries(Object.entries(explicitFields).filter(([, v]) => v !== undefined)),
              }
            }

            const nextEditorialRules = layoutInput.editorialRules
              ? {
                  ...((currentLayout.editorialRules as Record<string, unknown> | undefined) || {}),
                  ...Object.fromEntries(Object.entries(layoutInput.editorialRules).filter(([, v]) => v !== undefined)),
                }
              : undefined

            const { pageTemplate, imageStyle: _is, editorialRules: _er, ...scalarLayout } = layoutInput
            const nextLayout: Record<string, unknown> = {
              ...currentLayout,
              ...Object.fromEntries(Object.entries(scalarLayout).filter(([, v]) => v !== undefined)),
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
        }

        if (target === 'cover') {
          const coverInput = requireField(input.cover, 'cover', 'target="cover"')
          return await withBookSnapshot(booksRoot, bookId, '[mcp] update_book_cover', async () => {
            const bundle = await loadBookBundle(booksRoot, bookId)
            if (!bundle) throw new Error(`Livro não encontrado: ${bookId}`)
            const currentMeta = bundle.meta as BookMetaFile & {
              coverConfig?: Record<string, unknown> & { slots?: Record<string, Record<string, unknown>> }
            }
            const { slots, ...fields } = coverInput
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
            const updatedMeta = { ...currentMeta, coverConfig: nextCover }
            const result = await updateBookMeta(booksRoot, bookId, updatedMeta as BookMetaFile)
            return { ok: true, updatedAt: result.updatedAt, coverConfig: nextCover }
          })
        }

        if (target === 'part') {
          const partId = requireField(input.partId, 'partId', 'target="part"')
          if (action === 'delete') {
            return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_part: ${partId}`, async () =>
              deletePart(booksRoot, bookId, partId),
            )
          }
          const title = requireField(input.title, 'title', 'part.upsert')
          return await withBookSnapshot(booksRoot, bookId, `[mcp] upsert_part: ${partId}`, async () =>
            upsertPart(booksRoot, bookId, { id: partId, title, order: input.order }),
          )
        }

        if (target === 'translation') {
          const translation = requireField(input.translation, 'translation', 'target="translation"')
          return await withBookSnapshot(
            booksRoot,
            bookId,
            `[mcp] update_translation_meta: ${translation.code}`,
            async () => updateTranslationMeta(booksRoot, bookId, translation),
          )
        }

        throw new Error(`Combinação inválida target="${target}" + action="${action}".`)
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
