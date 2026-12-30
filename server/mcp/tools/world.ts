import { imageUrl } from '../../../src/lib/library-target.ts'
import {assertCatalogTarget} from '../../core/catalog-policy.ts'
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
  readTags,
  resolveBookLocation,
  saveTags,
  updateMark,
  upsertCharactersBatch,
  upsertIllustrationsBatch,
  upsertTagCategory,
} from '../../core/book-service.ts'
import { errorResult, jsonResult, requireField, toArray, withBookSnapshot } from '../helpers.ts'

const recordSchema = z.record(z.string(), z.unknown())

export function registerWorldTools(server: McpServer, booksRoot: string): void {
  // === READ-ONLY TOOLS ===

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
        await assertCatalogTarget(booksRoot,bookId,'character')
        return jsonResult(await readCharacters(booksRoot, bookId, 'effective'))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_concepts',
    {
      title: 'Ler conceitos, práticas e casos (Não-Ficção)',
      description: 'Retorna as fichas do livro e da coleção em concepts.json (concept, practice, case_study, framework, reference, myth ou tipos customizados).',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        await assertCatalogTarget(booksRoot,bookId,'concept')
        return jsonResult(await readCharacters(booksRoot, bookId, 'effective'))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_tags',
    {
      title: 'Ler categorias e marcações',
      description: 'Retorna tags.json (categorias editoriais e marcações pontuais nos capítulos).',
      inputSchema: { bookId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bookId }) => {
      try {
        return jsonResult(await readTags(booksRoot, bookId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_illustrations',
    {
      title: 'Ler plano de ilustrações',
      description: 'Retorna illustrations.json com todas as ilustrações planejadas e vinculadas ao livro.',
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
      description: 'Lista imagens disponíveis em assets/ e referencias/imagens/ (incluindo da coleção). Para fichas compartilhadas consulte collectionReferences, inclusive quando houver uma imagem local com o mesmo nome. Use avatarImage e referenceImages com os nomes exatos.',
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
        if (loc.collectionDir && loc.collectionId) {
          const colRefsDir = path.join(loc.collectionDir, 'referencias', 'imagens')
          const collectionReferences = await collectImagesRecursive(
            colRefsDir,
            colRefsDir,
            { collectionId: loc.collectionId },
            'references',
          )
          const seen = new Set(references.map((r) => r.name))
          references = [
            ...references,
            ...collectionReferences
              .filter((r) => !seen.has(r.name))
              .map((r) => ({ ...r, scope: 'collection' as const })),
          ]
          return jsonResult({ assets, references, collectionReferences })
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
      title: 'Gerenciar personagens ou conceitos (1 ou vários)',
      description:
        'Use somente para fichas locais. Para fichas da coleção, consulte gw_get_collection_characters e use gw_mutate_collection. Mutação unificada para personagens (target="character") ou conceitos/práticas/casos (target="concept"): action="upsert" aceita 1 ficha ou um array em `items` (use `replaceAll: true` para substituir toda a lista); action="delete" remove por `id` (ou array de IDs).',
      inputSchema: {
        target: z.enum(['character', 'concept']),
        action: z.enum(['upsert', 'delete']),
        bookId: z.string().min(1),
        id: z.union([z.string(), z.array(z.string())]).optional().describe('[delete] ID ou lista de IDs a remover'),
        items: z.union([recordSchema, z.array(recordSchema)]).optional().describe('[upsert] 1 ficha ou array de fichas (com id e name)'),
        replaceAll: z.boolean().optional().describe('[upsert] Se true, substitui toda a lista pelos `items` enviados'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ target, action, bookId, id, items, replaceAll }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] ${target}.${action}`, async () => {
          const batch = action==='upsert'?toArray(items):[]
          await assertCatalogTarget(booksRoot,bookId,target,batch)
          if (action === 'upsert') {
            if (batch.length === 0 && !replaceAll) {
              throw new Error('Parâmetro "items" (1 objeto ou array) é obrigatório para action="upsert".')
            }
            const res = await upsertCharactersBatch(booksRoot, bookId, batch, Boolean(replaceAll))
            return { ok: true, ...res }
          }

          const ids = toArray(id).filter(Boolean)
          if (ids.length === 0) throw new Error('Parâmetro "id" é obrigatório para action="delete".')
          let lastCount = 0
          for (const targetId of ids) {
            const res = await deleteCharacter(booksRoot, bookId, targetId)
            lastCount = res.count
          }
          return { ok: true, deleted: ids.length === 1 ? ids[0] : ids, count: lastCount }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_tags',
    {
      title: 'Gerenciar categorias e marcações de texto',
      description:
        'Mutação unificada de tags: target="mark" (action="add"|"update"|"delete"), target="category" (action="upsert"|"delete") ou target="all" (action="replace_all" com objeto tags completo).',
      inputSchema: {
        target: z.enum(['mark', 'category', 'all']),
        action: z.enum(['add', 'update', 'upsert', 'delete', 'replace_all']),
        bookId: z.string().min(1),
        markId: z.string().optional().describe('[mark update/delete] ID da marcação'),
        chapterId: z.string().optional().describe('[mark add] ID do capítulo'),
        categoryId: z.string().optional().describe('[mark add/update | category delete] ID da categoria'),
        quote: z.string().optional().describe('[mark add/update] Trecho exato do capítulo'),
        note: z.string().optional().describe('[mark add/update] Nota editorial'),
        category: z
          .object({
            id: z.string().optional(),
            name: z.string().min(1),
            color: z.string().min(1),
          })
          .optional()
          .describe('[category upsert] Categoria { id?, name, color }'),
        tags: z.record(z.string(), z.unknown()).optional().describe('[all replace_all] Objeto tags.json completo'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ target, action, bookId, markId, chapterId, categoryId, quote, note, category, tags }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] tags.${target}.${action}`, async () => {
          if (target === 'mark') {
            if (action === 'add') {
              return addMark(booksRoot, bookId, {
                chapterId: requireField(chapterId, 'chapterId', 'mark.add'),
                categoryId: requireField(categoryId, 'categoryId', 'mark.add'),
                quote: requireField(quote, 'quote', 'mark.add'),
                note,
              })
            }
            if (action === 'update') {
              return updateMark(booksRoot, bookId, requireField(markId, 'markId', 'mark.update'), {
                categoryId,
                quote,
                note,
              })
            }
            if (action === 'delete') {
              const res = await deleteMark(booksRoot, bookId, requireField(markId, 'markId', 'mark.delete'))
              return { ok: true, ...res }
            }
          }
          if (target === 'category') {
            if (action === 'upsert') {
              return upsertTagCategory(booksRoot, bookId, requireField(category, 'category', 'category.upsert'))
            }
            if (action === 'delete') {
              const res = await deleteTagCategory(
                booksRoot,
                bookId,
                requireField(categoryId, 'categoryId', 'category.delete'),
              )
              return { ok: true, ...res }
            }
          }
          if (target === 'all' && action === 'replace_all') {
            await saveTags(booksRoot, bookId, requireField(tags, 'tags', 'all.replace_all'))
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
      title: 'Gerenciar ilustrações e salvar imagens (1 ou várias)',
      description:
        'Mutação unificada de ilustrações e imagens: action="upsert" aceita 1 ilustração ou um array em `items` (use `replaceAll: true` para substituir toda a lista); action="delete" remove por `id` (ou array de IDs); action="save_image" salva arquivo em assets/ ou referencias/imagens/.',
      inputSchema: {
        action: z.enum(['upsert', 'delete', 'save_image']),
        bookId: z.string().min(1),
        id: z.union([z.string(), z.array(z.string())]).optional().describe('[delete] ID ou lista de IDs'),
        items: z.union([recordSchema, z.array(recordSchema)]).optional().describe('[upsert] 1 ilustração ou array'),
        replaceAll: z.boolean().optional().describe('[upsert] Se true, substitui toda a lista'),
        kind: z.enum(['assets', 'references']).optional().describe('[save_image] assets/ ou referencias/imagens/'),
        fileName: z.string().optional().describe('[save_image] Nome do arquivo'),
        sourcePath: z.string().optional().describe('[save_image] Caminho local do arquivo'),
        base64Data: z.string().optional().describe('[save_image] Conteúdo base64'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ action, bookId, id, items, replaceAll, kind, fileName, sourcePath, base64Data }) => {
      try {
        return await withBookSnapshot(booksRoot, bookId, `[mcp] illustration.${action}`, async () => {
          if (action === 'upsert') {
            const batch = toArray(items)
            if (batch.length === 0 && !replaceAll) {
              throw new Error('Parâmetro "items" (1 objeto ou array) é obrigatório para action="upsert".')
            }
            const res = await upsertIllustrationsBatch(booksRoot, bookId, batch, Boolean(replaceAll))
            return { ok: true, ...res }
          }
          if (action === 'delete') {
            const ids = toArray(id).filter(Boolean)
            if (ids.length === 0) throw new Error('Parâmetro "id" é obrigatório para action="delete".')
            let lastCount = 0
            for (const targetId of ids) {
              const res = await deleteIllustration(booksRoot, bookId, targetId)
              lastCount = res.count
            }
            return { ok: true, deleted: ids.length === 1 ? ids[0] : ids, count: lastCount }
          }

          const reqKind = requireField(kind, 'kind', 'save_image')
          const reqFileName = requireField(fileName, 'fileName', 'save_image')
          if (!sourcePath && !base64Data) {
            throw new Error('Informe sourcePath ou base64Data para action="save_image".')
          }
          const safeName = path.basename(reqFileName.trim()).replace(/[^a-zA-Z0-9._-]/g, '-')
          const ext = path.extname(safeName).toLowerCase()
          if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) {
            throw new Error('Extensão inválida. Use .png, .jpg, .jpeg, .webp, .gif ou .svg.')
          }
          const { bookDir } = await resolveBookLocation(booksRoot, bookId)
          const targetDir =
            reqKind === 'assets'
              ? path.join(bookDir, 'assets')
              : path.join(bookDir, 'referencias', 'imagens')
          await fs.mkdir(targetDir, { recursive: true })
          const targetPath = path.join(targetDir, safeName)
          const buffer = sourcePath
            ? await fs.readFile(path.resolve(sourcePath))
            : Buffer.from((base64Data || '').replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, ''), 'base64')
          await fs.writeFile(targetPath, buffer)
          const relativeUrl = imageUrl(bookId,reqKind,safeName)
          return { ok: true, fileName: safeName, kind: reqKind, url: relativeUrl, bytes: buffer.length }
        })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
