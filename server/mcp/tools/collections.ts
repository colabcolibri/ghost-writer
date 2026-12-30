import { changeCatalog } from '../../core/entity-catalog.ts'
import { contextSchema } from '../../core/collection-context.ts'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  addTomeToCollection,
  attachBookToCollection,
  createCollection,
  detachBookFromCollection,
  getCollectionOverview,
  listCollections,
  promoteBookToCollection,
  readCollectionCharacters,
  reorderCollectionBooks,
  searchCollection,
  updateCollectionMeta,
  upsertCollectionCharacter,
} from '../../core/collection-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

export function registerCollectionTools(server: McpServer, booksRoot: string): void {
  server.registerTool(
    'gw_list_collections',
    {
      title: 'Listar coleções (séries/tomos)',
      description: 'Lista todas as coleções de livros e seus respectivos tomos.',
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const collections = await listCollections(booksRoot)
        return jsonResult({ count: collections.length, collections })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_collection_overview',
    {
      title: 'Ler visão geral da Coleção',
      description: 'Retorna os metadados da coleção e a lista ordenada de todos os seus livros/tomos com wordCount.',
      inputSchema: { collectionId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ collectionId }) => {
      try {
        const overview = await getCollectionOverview(booksRoot, collectionId)
        if (!overview) throw new Error(`Coleção "${collectionId}" não encontrada.`)
        return jsonResult(overview)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_search_collection',
    {
      title: 'Buscar em toda a Coleção',
      description: 'Pesquisa um termo em todos os livros/tomos pertencentes à coleção.',
      inputSchema: {
        collectionId: z.string().min(1),
        query: z.string().min(1),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ collectionId, query }) => {
      try {
        const results = await searchCollection(booksRoot, collectionId, query)
        return jsonResult({ count: results.length, results })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_collection_characters',
    {
      title: 'Ler fichas compartilhadas da coleção',
      description: 'Lista personagens ou conceitos compartilhados, com catalogRevision para edições.',
      inputSchema: { collectionId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ collectionId }) => {
      try {
        return jsonResult(await readCollectionCharacters(booksRoot, collectionId))
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_mutate_collection',
    {
      title: 'Gerenciar coleções, tomos e elenco compartilhado',
      description:
        'Mutação unificada de coleções: action="create" | "update" | "promote" (promove livro avulso para coleção) | "add_tome" | "attach" | "detach" | "reorder" | "upsert_character" (ficha compartilhada de ficção ou não ficção) | "share_entity" (move uma ficha local com bookId, collectionId, entityId, expectedRevision=catalogRevision). Somente a pedido do autor. Para update de agentContext envie expectedRevision=updatedAt da coleção e apenas os campos desejados.',
      inputSchema: {
        action: z.enum([
          'create',
          'update',
          'promote',
          'add_tome',
          'attach',
          'detach',
          'reorder',
          'upsert_character',
          'share_entity',
        ]),
        collectionId: z.string().optional(),
        bookId: z.string().optional(),
        title: z.string().optional(),
        subtitle: z.string().optional(),
        author: z.string().optional(),
        description: z.string().optional(),
        bookKind: z.enum(['fiction', 'nonfiction']).optional(),
        label: z.string().optional(),
        targetWords: z.number().int().min(0).optional(),
        bookIds: z.array(z.string().min(1)).optional().describe('[reorder] Ordem dos bookIds'),
        entityId: z.string().min(1).optional(),
        expectedRevision: z.string().min(1).optional(),
        agentContext: contextSchema.optional(),
        character: z.record(z.string(), z.unknown()).optional().describe('[upsert_character]'),
      },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({
      action,
      collectionId,
      bookId,
      title,
      subtitle,
      author,
      description,
      bookKind,
      label,
      targetWords,
      bookIds,
      character, entityId, expectedRevision, agentContext,
    }) => {
      try {
        if (action === 'create') {
          if (!title) throw new Error('title é obrigatório para create.')
          return jsonResult({
            ok: true,
            collection: await createCollection(booksRoot, { title, subtitle, description, bookKind }),
          })
        }
        if (action === 'promote') {
          if (!bookId) throw new Error('bookId é obrigatório para promote.')
          if (!title) throw new Error('title é obrigatório para promote.')
          return jsonResult({
            ok: true,
            ...(await promoteBookToCollection(booksRoot, bookId, { title, subtitle, description })),
          })
        }
        if (!collectionId) throw new Error('collectionId é obrigatório.')
        if(action==='share_entity'){
          if(!bookId || !entityId || !expectedRevision)throw Error('Informe bookId, entityId e a revisão da ficha.')
          await changeCatalog(booksRoot,bookId,{action:'share',id:entityId,collectionId,expectedRevision})
          return jsonResult({ok:true,id:entityId,scope:'collection'})
        }
        if (action === 'update') {
          if(agentContext && !expectedRevision)throw Error('Consulte gw_get_collection_overview e informe expectedRevision.')

          return jsonResult({
            ok: true,
            collection: await updateCollectionMeta(booksRoot, collectionId, { title, subtitle, description, agentContext, expectedRevision }),
          })
        }
        if (action === 'add_tome') {
          if (!title) throw new Error('title é obrigatório para add_tome.')
          return jsonResult({
            ok: true,
            tome: await addTomeToCollection(booksRoot, collectionId, {
              title,
              subtitle,
              author,
              description,
              label,
              targetWords,
            }),
          })
        }
        if (action === 'attach') {
          if (!bookId) throw new Error('bookId é obrigatório para attach.')
          return jsonResult({ ok: true, ...(await attachBookToCollection(booksRoot, collectionId, bookId, label)) })
        }
        if (action === 'detach') {
          if (!bookId) throw new Error('bookId é obrigatório para detach.')
          return jsonResult({ ok: true, ...(await detachBookFromCollection(booksRoot, collectionId, bookId)) })
        }
        if (action === 'reorder') {
          if (!bookIds?.length) throw new Error('bookIds é obrigatório para reorder.')
          const updated = await reorderCollectionBooks(booksRoot, collectionId, bookIds)
          return jsonResult({ ok: true, tomes: updated.tomes })
        }
        if (!character) throw new Error('character é obrigatório para upsert_character.')
        return jsonResult({ ok: true, ...(await upsertCollectionCharacter(booksRoot, collectionId, character,expectedRevision)) })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
