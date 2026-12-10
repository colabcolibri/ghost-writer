import fs from 'node:fs/promises'
import path from 'node:path'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  addMark,
  collectImagesRecursive,
  deleteCharacter,
  deleteIllustration,
  deleteMark,
  deleteTagCategory,
  readCharacters,
  readIllustrations,
  readTagsWithAnchorStatus,
  resolveBookLocation,
  saveCharacters,
  saveIllustrations,
  saveTags,
  updateMark,
  upsertCharacter,
  upsertIllustration,
  upsertTagCategory,
} from '../../core/book-service.ts'
import { errorResult, jsonResult, withBookSnapshot } from '../helpers.ts'

export function registerWorldTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_get_characters',
    {
      title: 'Ler personagens',
      description: 'Retorna as fichas de personagens (characters.json) de um livro.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const characters = await readCharacters(booksRoot, bookId)
        return jsonResult({ characters })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_character',
    {
      title: 'Criar ou atualizar personagem, conceito, prática ou caso',
      description:
        'Insere ou atualiza uma única ficha em characters.json pelo campo id. Aceita entityKind ("character" em ficção; "concept", "practice" ou "case_study" em não-ficção), campos de ficção (backstory, motivations, arc, relationships, physicalTraits, quotes, voiceNotes, traits, visualStyle, avatarImage, referenceImages) e campos de não-ficção (definition, applicationSteps, commonPitfalls, introducedInChapterId, notes).',
      inputSchema: {
        bookId: z.string().min(1),
        character: z.record(z.string(), z.unknown()).describe('Objeto do personagem contendo id e name'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, character }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] upsert_character: ${String(character.id || '')}`,
          async () => upsertCharacter(booksRoot, bookId, character),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_character',
    {
      title: 'Excluir personagem',
      description: 'Remove uma ficha de personagem de characters.json.',
      inputSchema: {
        bookId: z.string().min(1),
        characterId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, characterId }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] delete_character: ${characterId}`,
          async () => deleteCharacter(booksRoot, bookId, characterId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_characters',
    {
      title: 'Salvar lista completa de personagens',
      description: 'Substitui a lista completa de personagens (characters.json). Para alterar um só, prefira gw_upsert_character.',
      inputSchema: {
        bookId: z.string().min(1),
        characters: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, characters }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] save_characters', async () => {
          await saveCharacters(booksRoot, bookId, characters)
          return { ok: true, count: characters.length }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_concepts',
    {
      title: 'Ler conceitos, práticas e casos (Não-Ficção)',
      description: 'Retorna as fichas de conceitos, práticas e cenários pedagógicos (concepts.json) de um livro de não-ficção.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const list = await readCharacters(booksRoot, bookId)
        return jsonResult(list)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_concept',
    {
      title: 'Criar ou atualizar ficha estruturada (Não-Ficção)',
      description:
        'Insere ou atualiza uma ficha estruturada em concepts.json para Não-Ficção usando qualquer entityKind ativo na taxonomia do livro (ex.: concept, practice, case_study, framework, reference, myth ou tipo customizado).',
      inputSchema: {
        bookId: z.string().min(1),
        concept: z.object({
          id: z.string().min(1),
          name: z.string().min(1),
          entityKind: z.string().min(1),
          aliases: z.array(z.string().min(1)).optional(),
          caseSensitive: z.boolean().optional(),
          color: z.string().optional(),
          role: z.string().optional(),
          summary: z.string().optional(),
          definition: z.string().optional(),
          applicationSteps: z.string().optional(),
          commonPitfalls: z.string().optional(),
          introducedInChapterId: z.string().optional(),
          excludeContexts: z.array(z.string()).optional(),
          notes: z.string().optional(),
        }),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, concept }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] upsert_concept: ${concept.id}`,
          async () =>
            upsertCharacter(booksRoot, bookId, {
              ...concept,
              caseSensitive: concept.caseSensitive ?? false,
            }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_concept',
    {
      title: 'Remover conceito/prática/caso (Não-Ficção)',
      description: 'Remove uma ficha de conceito, prática ou cenário de concepts.json.',
      inputSchema: {
        bookId: z.string().min(1),
        conceptId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, conceptId }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] delete_concept: ${conceptId}`,
          async () => deleteCharacter(booksRoot, bookId, conceptId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_tags',
    {
      title: 'Ler anotações e tags',
      description: 'Retorna categorias e marcações/anotações de trechos (tags.json) de um livro.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const tags = await readTagsWithAnchorStatus(booksRoot, bookId)
        return jsonResult(tags)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_add_mark',
    {
      title: 'Adicionar anotação/marcação de trecho ou nota de capítulo',
      description:
        'Adiciona uma nota em tags.json sem sobrescrever as existentes. Se quote for omitido/vazio, cria uma Nota de Capítulo; se fornecido, captura âncoras stand-off automaticamente.',
      inputSchema: {
        bookId: z.string().min(1),
        chapterId: z.string().min(1),
        categoryId: z.string().min(1),
        quote: z.string().optional(),
        note: z.string().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async ({ bookId, chapterId, categoryId, quote, note }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] add_mark: ${chapterId}`, async () =>
          addMark(booksRoot, bookId, { chapterId, categoryId, quote, note }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_mark',
    {
      title: 'Editar anotação/marcação de trecho',
      description: 'Atualiza categoria, trecho citado, capítulo ou comentário de uma marcação existente em tags.json.',
      inputSchema: {
        bookId: z.string().min(1),
        markId: z.string().min(1),
        chapterId: z.string().min(1).optional(),
        categoryId: z.string().min(1).optional(),
        quote: z.string().min(1).optional(),
        note: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, markId, chapterId, categoryId, quote, note }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] update_mark: ${markId}`, async () =>
          updateMark(booksRoot, bookId, markId, { chapterId, categoryId, quote, note }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_mark',
    {
      title: 'Remover anotação/marcação',
      description: 'Remove uma marcação de trecho de tags.json pelo id.',
      inputSchema: {
        bookId: z.string().min(1),
        markId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, markId }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_mark: ${markId}`, async () =>
          deleteMark(booksRoot, bookId, markId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_tag_category',
    {
      title: 'Criar ou editar categoria de notas',
      description: 'Insere ou atualiza uma categoria de anotações em tags.json.',
      inputSchema: {
        bookId: z.string().min(1),
        id: z.string().min(1).optional(),
        name: z.string().min(1),
        color: z.string().optional(),
        description: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, id, name, color, description }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] upsert_tag_category: ${name}`, async () =>
          upsertTagCategory(booksRoot, bookId, { id, name, color, description }),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_tag_category',
    {
      title: 'Remover categoria de notas',
      description: 'Remove uma categoria de anotações de tags.json pelo id.',
      inputSchema: {
        bookId: z.string().min(1),
        categoryId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, categoryId }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] delete_tag_category: ${categoryId}`, async () =>
          deleteTagCategory(booksRoot, bookId, categoryId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_tags',
    {
      title: 'Salvar anotações e tags completas',
      description: 'Atualiza categorias e marcações (tags.json) de um livro.',
      inputSchema: {
        bookId: z.string().min(1),
        tags: z.object({
          categories: z.array(z.record(z.string(), z.unknown())),
          marks: z.array(z.record(z.string(), z.unknown())),
          ignoredMentions: z.array(z.record(z.string(), z.unknown())).optional(),
        }),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, tags }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] save_tags', async () => {
          await saveTags(booksRoot, bookId, tags)
          return { ok: true }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_illustrations',
    {
      title: 'Ler plano de ilustrações',
      description: 'Retorna o plano de ilustrações (illustrations.json) de um livro.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const illustrations = await readIllustrations(booksRoot, bookId)
        return jsonResult({ illustrations })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_illustration',
    {
      title: 'Criar ou atualizar cena de ilustração',
      description: 'Insere ou atualiza uma cena no plano de ilustrações (illustrations.json) pelo campo id.',
      inputSchema: {
        bookId: z.string().min(1),
        illustration: z.record(z.string(), z.unknown()),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, illustration }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] upsert_illustration: ${String(illustration.id || '')}`,
          async () => upsertIllustration(booksRoot, bookId, illustration),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_delete_illustration',
    {
      title: 'Excluir cena de ilustração',
      description: 'Remove uma cena do plano de ilustrações (illustrations.json).',
      inputSchema: {
        bookId: z.string().min(1),
        illustrationId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    },
    async ({ bookId, illustrationId }) => {
      try {
        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] delete_illustration: ${illustrationId}`,
          async () => deleteIllustration(booksRoot, bookId, illustrationId),
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_illustrations',
    {
      title: 'Salvar plano de ilustrações completo',
      description: 'Substitui o plano completo de ilustrações (illustrations.json).',
      inputSchema: {
        bookId: z.string().min(1),
        illustrations: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, illustrations }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, '[mcp] save_illustrations', async () => {
          await saveIllustrations(booksRoot, bookId, illustrations)
          return { ok: true, count: illustrations.length }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_list_images',
    {
      title: 'Listar imagens do livro',
      description: 'Lista imagens em assets/ (ilustrações do livro) e referencias/imagens/ (fichas visuais).',
      inputSchema: {
        bookId: z.string().min(1),
        kind: z.enum(['assets', 'references', 'all']).optional().describe('Padrão: all'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId, kind }) => {
      try {
        const { bookDir, gitRoot } = await resolveBookLocation(booksRoot, bookId)
        const targetKind = kind || 'all'
        const assets =
          targetKind === 'all' || targetKind === 'assets'
            ? await collectImagesRecursive(
                path.join(bookDir, 'assets'),
                path.join(bookDir, 'assets'),
                bookId,
                'assets',
              )
            : []
        let references =
          targetKind === 'all' || targetKind === 'references'
            ? await collectImagesRecursive(
                path.join(bookDir, 'referencias', 'imagens'),
                path.join(bookDir, 'referencias', 'imagens'),
                bookId,
                'references',
              )
            : []
        if ((targetKind === 'all' || targetKind === 'references') && gitRoot !== bookDir) {
          const collectionRefs = await collectImagesRecursive(
            path.join(gitRoot, 'referencias', 'imagens'),
            path.join(gitRoot, 'referencias', 'imagens'),
            bookId,
            'references',
          )
          const seen = new Set(references.map((r) => r.name))
          references = [...references, ...collectionRefs.filter((r) => !seen.has(r.name))]
        }
        return jsonResult({ assets, references })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_image',
    {
      title: 'Salvar imagem no livro (assets ou referências)',
      description:
        'Salva uma imagem (a partir de sourcePath local ou base64Data) em assets/ (ilustrações finais) ou referencias/imagens/ (fichas visuais e fotos 3x4 de personagens). IMPORTANTE: antes de gerar qualquer imagem, consulte gw_get_characters (physicalTraits, visualStyle, avatarImage, referenceImages) e gw_list_images para usar as referências existentes e manter consistência visual.',
      inputSchema: {
        bookId: z.string().min(1),
        kind: z.enum(['assets', 'references']).describe('assets/ ou referencias/imagens/'),
        fileName: z.string().min(1).describe('Nome do arquivo (ex: avatar-eco.png ou cap01-cena.webp)'),
        sourcePath: z.string().optional().describe('Caminho absoluto de um arquivo de imagem local para copiar'),
        base64Data: z.string().optional().describe('Conteúdo da imagem em base64 (opcional se sourcePath for informado)'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, kind, fileName, sourcePath, base64Data }) => {
      try {
        if (!sourcePath && !base64Data) {
          throw new Error('Informe sourcePath ou base64Data para salvar a imagem.')
        }
        const safeName = path.basename(fileName.trim()).replace(/[^a-zA-Z0-9._-]/g, '-')
        const ext = path.extname(safeName).toLowerCase()
        if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) {
          throw new Error('Extensão inválida. Use .png, .jpg, .jpeg, .webp, .gif ou .svg.')
        }

        return await withBookSnapshot(
          booksRoot,
          bookId,
          `[mcp] save_image (${kind}): ${safeName}`,
          async () => {
            const { bookDir } = await resolveBookLocation(booksRoot, bookId)
            const targetDir =
              kind === 'assets'
                ? path.join(bookDir, 'assets')
                : path.join(bookDir, 'referencias', 'imagens')
            await fs.mkdir(targetDir, { recursive: true })
            const targetPath = path.join(targetDir, safeName)

            let buffer: Buffer
            if (sourcePath) {
              buffer = await fs.readFile(path.resolve(sourcePath))
            } else {
              const cleaned = (base64Data || '').replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '')
              buffer = Buffer.from(cleaned, 'base64')
            }

            await fs.writeFile(targetPath, buffer)
            const relativeUrl =
              kind === 'assets'
                ? `/api/books/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(safeName)}`
                : `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(safeName)}`
            return { ok: true, fileName: safeName, kind, url: relativeUrl, bytes: buffer.length }
          },
        )
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
