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
  // === READ-ONLY TOOLS (auto-approved) ===

  server.registerTool(
    'gw_get_characters',
    {
      title: 'Ler elenco (Ficção)',
      description: 'Retorna as fichas de personagens em characters.json (inclui elenco compartilhado se parte de uma coleção).',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await readCharacters(booksRoot, bookId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_concepts',
    {
      title: 'Ler conceitos, práticas e casos (Não-Ficção)',
      description: 'Retorna as fichas estruturadas em concepts.json (concept, practice, case_study, framework, reference, myth ou tipos customizados).',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await readCharacters(booksRoot, bookId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_tags',
    {
      title: 'Ler categorias e marcações',
      description: 'Retorna tags.json (categorias e passagens marcadas nos capítulos, incluindo status de ancoragem).',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await readTagsWithAnchorStatus(booksRoot, bookId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_illustrations',
    {
      title: 'Ler plano de ilustrações',
      description: 'Retorna todas as ilustrações planejadas e finalizadas em illustrations.json.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await readIllustrations(booksRoot, bookId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_list_images',
    {
      title: 'Listar imagens do livro (assets e referências)',
      description: 'Lista imagens disponíveis em assets/ e referencias/imagens/ (incluindo da coleção) para reaproveitar referências visuais.',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        const loc = await resolveBookLocation(booksRoot, bookId)
        const assetsDir = path.join(loc.bookDir, 'assets')
        const refsDir = path.join(loc.bookDir, 'referencias', 'imagens')
        const assets = await collectImagesRecursive(assetsDir, assetsDir, bookId, 'assets')
        let references = await collectImagesRecursive(refsDir, refsDir, bookId, 'references')
        if (loc.collectionDir) {
          const colRefsDir = path.join(loc.collectionDir, 'referencias', 'imagens')
          const collectionRefs = await collectImagesRecursive(colRefsDir, colRefsDir, bookId, 'references')
          const seen = new Set(references.map((r) => r.name))
          references = [...references, ...collectionRefs.filter((r) => !seen.has(r.name))]
        }
        return jsonResult({ assets, references })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  // === CONSOLIDATED MUTATION TOOLS ===

  server.registerTool(
    'gw_mutate_entity',
    {
      title: 'Criar, atualizar ou remover personagem/conceito',
      description:
        'Mutação unificada para personagens (target="character") ou conceitos/práticas/casos (target="concept"): action="upsert" (insere/atualiza 1 ficha via item), action="delete" (remove por id) ou action="replace_all" (sobrescreve lista completa via items).',
      inputSchema: {
        target: z.enum(['character', 'concept']),
        action: z.enum(['upsert', 'delete', 'replace_all']),
        bookId: z.string().min(1),
        id: z.string().optional().describe('[delete] ID da ficha a remover'),
        item: z.record(z.string(), z.unknown()).optional().describe('[upsert] Objeto da ficha (com id e name)'),
        items: z.array(z.record(z.string(), z.unknown())).optional().describe('[replace_all] Lista completa'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ target, action, bookId, id, item, items }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] ${target}.${action}`, async () => {
          if (action === 'upsert') {
            if (!item) throw new Error('Parâmetro "item" é obrigatório para action="upsert".')
            const res = await upsertCharacter(booksRoot, bookId, item)
            return { ok: true, ...res }
          }
          if (action === 'delete') {
            if (!id) throw new Error('Parâmetro "id" é obrigatório para action="delete".')
            const res = await deleteCharacter(booksRoot, bookId, id)
            return { ok: true, ...res }
          }
          await saveCharacters(booksRoot, bookId, items ?? [])
          return { ok: true, count: (items ?? []).length }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_tags',
    {
      title: 'Gerenciar marcações e categorias (tags.json)',
      description:
        'Mutação unificada para marcações (target="mark": action="add"|"update"|"delete"), categorias (target="category": action="upsert"|"delete") ou arquivo completo (target="all": action="replace_all").',
      inputSchema: {
        target: z.enum(['mark', 'category', 'all']),
        action: z.enum(['add', 'update', 'upsert', 'delete', 'replace_all']),
        bookId: z.string().min(1),
        // mark fields
        markId: z.string().optional(),
        chapterId: z.string().optional(),
        categoryId: z.string().optional(),
        quote: z.string().optional(),
        note: z.string().optional(),
        // category fields
        category: z
          .object({
            id: z.string().optional(),
            name: z.string().min(1),
            color: z.string().optional(),
            description: z.string().optional(),
          })
          .optional(),
        // replace_all
        tags: z
          .object({
            categories: z.array(z.record(z.string(), z.unknown())),
            marks: z.array(z.record(z.string(), z.unknown())),
            ignoredMentions: z.array(z.record(z.string(), z.unknown())).optional(),
          })
          .optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ target, action, bookId, markId, chapterId, categoryId, quote, note, category, tags }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] tags.${target}.${action}`, async () => {
          if (target === 'mark') {
            if (action === 'add') {
              if (!chapterId || !categoryId || !quote) {
                throw new Error('chapterId, categoryId e quote são obrigatórios para add mark.')
              }
              const res = await addMark(booksRoot, bookId, { chapterId, categoryId, quote, note })
              return res
            }
            if (action === 'update') {
              if (!markId) throw new Error('markId é obrigatório para update mark.')
              const res = await updateMark(booksRoot, bookId, markId, { categoryId, quote, note })
              return res
            }
            if (action === 'delete') {
              if (!markId) throw new Error('markId é obrigatório para delete mark.')
              const res = await deleteMark(booksRoot, bookId, markId)
              return { ok: true, ...res }
            }
          }
          if (target === 'category') {
            if (action === 'upsert') {
              if (!category) throw new Error('category é obrigatório para upsert category.')
              const res = await upsertTagCategory(booksRoot, bookId, category)
              return res
            }
            if (action === 'delete') {
              if (!categoryId) throw new Error('categoryId é obrigatório para delete category.')
              const res = await deleteTagCategory(booksRoot, bookId, categoryId)
              return { ok: true, ...res }
            }
          }
          if (target === 'all' && action === 'replace_all') {
            if (!tags) throw new Error('tags é obrigatório para replace_all.')
            await saveTags(booksRoot, bookId, tags)
            return { ok: true }
          }
          throw new Error(`Combinação inválida target="${target}" + action="${action}".`)
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_illustration',
    {
      title: 'Gerenciar ilustrações e salvar imagens',
      description:
        'Mutação unificada de ilustrações e imagens: action="upsert" (salva/atualiza ficha em illustrations.json), action="delete" (remove por id), action="replace_all" (sobrescreve lista) ou action="save_image" (salva arquivo em assets/ ou referencias/imagens/).',
      inputSchema: {
        action: z.enum(['upsert', 'delete', 'replace_all', 'save_image']),
        bookId: z.string().min(1),
        id: z.string().optional().describe('[delete] ID da ilustração'),
        illustration: z.record(z.string(), z.unknown()).optional().describe('[upsert] Objeto da ilustração'),
        illustrations: z.array(z.record(z.string(), z.unknown())).optional().describe('[replace_all] Lista completa'),
        // save_image
        kind: z.enum(['assets', 'references']).optional().describe('[save_image] assets/ ou referencias/imagens/'),
        fileName: z.string().optional().describe('[save_image] Nome do arquivo'),
        sourcePath: z.string().optional().describe('[save_image] Caminho local do arquivo'),
        base64Data: z.string().optional().describe('[save_image] Conteúdo base64'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ action, bookId, id, illustration, illustrations, kind, fileName, sourcePath, base64Data }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] illustration.${action}`, async () => {
          if (action === 'upsert') {
            if (!illustration) throw new Error('illustration é obrigatório para action="upsert".')
            const res = await upsertIllustration(booksRoot, bookId, illustration)
            return { ok: true, ...res }
          }
          if (action === 'delete') {
            if (!id) throw new Error('id é obrigatório para action="delete".')
            const res = await deleteIllustration(booksRoot, bookId, id)
            return { ok: true, ...res }
          }
          if (action === 'replace_all') {
            await saveIllustrations(booksRoot, bookId, illustrations ?? [])
            return { ok: true, count: (illustrations ?? []).length }
          }
          // save_image
          if (!kind || !fileName || (!sourcePath && !base64Data)) {
            throw new Error('kind, fileName e (sourcePath ou base64Data) são obrigatórios para save_image.')
          }
          const safeName = path.basename(fileName.trim()).replace(/[^a-zA-Z0-9._-]/g, '-')
          const ext = path.extname(safeName).toLowerCase()
          if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) {
            throw new Error('Extensão inválida. Use .png, .jpg, .jpeg, .webp, .gif ou .svg.')
          }
          const { bookDir } = await resolveBookLocation(booksRoot, bookId)
          const targetDir =
            kind === 'assets'
              ? path.join(bookDir, 'assets')
              : path.join(bookDir, 'referencias', 'imagens')
          await fs.mkdir(targetDir, { recursive: true })
          const targetPath = path.join(targetDir, safeName)
          const buffer = sourcePath
            ? await fs.readFile(path.resolve(sourcePath))
            : Buffer.from((base64Data || '').replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, ''), 'base64')
          await fs.writeFile(targetPath, buffer)
          const relativeUrl =
            kind === 'assets'
              ? `/api/books/${encodeURIComponent(bookId)}/assets/${encodeURIComponent(safeName)}`
              : `/api/books/${encodeURIComponent(bookId)}/references/${encodeURIComponent(safeName)}`
          return { ok: true, fileName: safeName, kind, url: relativeUrl, bytes: buffer.length }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
