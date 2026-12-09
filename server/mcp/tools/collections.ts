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
        return jsonResult({ collections })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_create_collection',
    {
      title: 'Criar nova coleção',
      description: 'Cria uma nova coleção vazia com Git interno unificado e elenco compartilhado.',
      inputSchema: {
        title: z.string().min(1),
        subtitle: z.string().optional(),
        description: z.string().optional(),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input) => {
      try {
        const res = await createCollection(booksRoot, input)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_promote_book_to_collection',
    {
      title: 'Transformar livro em Coleção (Tomo I)',
      description:
        'Move um livro avulso para dentro de uma nova Coleção como Tomo I, unificando o repositório Git na raiz da Coleção.',
      inputSchema: {
        bookId: z.string().min(1),
        title: z.string().min(1).describe('Título da Coleção/Série'),
        subtitle: z.string().optional(),
        description: z.string().optional(),
        tomeLabel: z.string().optional().describe('Rótulo do tomo (padrão: Tomo I)'),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async ({ bookId, ...input }) => {
      try {
        const res = await promoteBookToCollection(booksRoot, bookId, input)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_add_tome',
    {
      title: 'Adicionar Tomo à Coleção',
      description: 'Cria um novo Tomo (livro sequência) dentro de uma Coleção existente.',
      inputSchema: {
        collectionId: z.string().min(1),
        title: z.string().min(1),
        subtitle: z.string().optional(),
        author: z.string().optional(),
        description: z.string().optional(),
        targetWords: z.number().int().positive().optional(),
        label: z.string().optional().describe('Ex: Tomo II'),
      },
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async ({ collectionId, ...input }) => {
      try {
        const res = await addTomeToCollection(booksRoot, collectionId, input)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_collection_overview',
    {
      title: 'Visão geral da Coleção',
      description: 'Retorna os tomos, contagem de palavras e elenco compartilhado de uma coleção.',
      inputSchema: { collectionId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ collectionId }) => {
      try {
        const overview = await getCollectionOverview(booksRoot, collectionId)
        if (!overview) return errorResult(`Coleção "${collectionId}" não encontrada.`)
        return jsonResult(overview)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_search_collection',
    {
      title: 'Buscar em todos os Tomos da Coleção',
      description: 'Busca um termo ou personagem em todos os tomos de uma coleção de forma sequencial.',
      inputSchema: {
        collectionId: z.string().min(1),
        query: z.string().min(2),
        lang: z.string().optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ collectionId, query, lang }) => {
      try {
        const results = await searchCollection(booksRoot, collectionId, query, lang)
        return jsonResult({ count: results.length, results })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_get_collection_characters',
    {
      title: 'Ler elenco compartilhado da Coleção',
      description: 'Retorna os personagens compartilhados entre todos os tomos da coleção.',
      inputSchema: { collectionId: z.string().min(1) },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ collectionId }) => {
      try {
        const characters = await readCollectionCharacters(booksRoot, collectionId)
        return jsonResult({ characters })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_upsert_collection_character',
    {
      title: 'Criar/atualizar personagem da Coleção',
      description:
        'Adiciona ou atualiza um personagem compartilhado entre todos os livros da coleção. Aceita todos os campos do dossiê: backstory, motivations, arc, relationships, physicalTraits, quotes, voiceNotes, traits, visualStyle, avatarImage (foto 3x4 em referencias/imagens/), referenceImages, notes.',
      inputSchema: {
        collectionId: z.string().min(1),
        character: z.record(z.string(), z.unknown()),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ collectionId, character }) => {
      try {
        const res = await upsertCollectionCharacter(booksRoot, collectionId, character)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_update_collection',
    {
      title: 'Atualizar metadados da Coleção',
      description: 'Atualiza título, subtítulo ou descrição de uma coleção.',
      inputSchema: {
        collectionId: z.string().min(1),
        title: z.string().optional(),
        subtitle: z.string().optional(),
        description: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ collectionId, ...input }) => {
      try {
        const updated = await updateCollectionMeta(booksRoot, collectionId, input)
        return jsonResult({ ok: true, collection: updated })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_reorder_collection_books',
    {
      title: 'Reordenar livros da Coleção',
      description: 'Define a sequência oficial (Livro 1, Livro 2, ...) dos livros dentro da coleção.',
      inputSchema: {
        collectionId: z.string().min(1),
        bookIds: z.array(z.string().min(1)).min(1),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ collectionId, bookIds }) => {
      try {
        const updated = await reorderCollectionBooks(booksRoot, collectionId, bookIds)
        return jsonResult({ ok: true, tomes: updated.tomes })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_attach_book_to_collection',
    {
      title: 'Incluir livro avulso na Coleção',
      description: 'Move um livro avulso existente para o final da sequência de uma coleção.',
      inputSchema: {
        collectionId: z.string().min(1),
        bookId: z.string().min(1),
        label: z.string().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ collectionId, bookId, label }) => {
      try {
        const res = await attachBookToCollection(booksRoot, collectionId, bookId, label)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_detach_book_from_collection',
    {
      title: 'Remover livro da Coleção',
      description: 'Move um livro de volta para Livros Avulsos preservando capítulos e histórico.',
      inputSchema: {
        collectionId: z.string().min(1),
        bookId: z.string().min(1),
      },
      annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ collectionId, bookId }) => {
      try {
        const res = await detachBookFromCollection(booksRoot, collectionId, bookId)
        return jsonResult({ ok: true, ...res })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
