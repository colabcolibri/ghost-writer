import path from 'node:path'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  collectImagesRecursive,
  readCharacters,
  readIllustrations,
  readTags,
  resolveBookDir,
  saveCharacters,
  saveIllustrations,
  saveTags,
} from '../../core/book-service.ts'
import { errorResult, jsonResult } from '../helpers.ts'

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
    'gw_save_characters',
    {
      title: 'Salvar personagens',
      description: 'Atualiza a lista completa de personagens (characters.json) de um livro.',
      inputSchema: {
        bookId: z.string().min(1),
        characters: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, characters }) => {
      try {
        await saveCharacters(booksRoot, bookId, characters)
        return jsonResult({ ok: true, count: characters.length })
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
        const tags = await readTags(booksRoot, bookId)
        return jsonResult(tags)
      } catch (err) {
        return errorResult(err)
      }
    },
  )

  server.registerTool(
    'gw_save_tags',
    {
      title: 'Salvar anotações e tags',
      description: 'Atualiza categorias e marcações (tags.json) de um livro.',
      inputSchema: {
        bookId: z.string().min(1),
        tags: z.object({
          categories: z.array(z.record(z.string(), z.unknown())),
          marks: z.array(z.record(z.string(), z.unknown())),
        }),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, tags }) => {
      try {
        await saveTags(booksRoot, bookId, tags)
        return jsonResult({ ok: true })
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
    'gw_save_illustrations',
    {
      title: 'Salvar plano de ilustrações',
      description: 'Atualiza o plano de ilustrações (illustrations.json) de um livro.',
      inputSchema: {
        bookId: z.string().min(1),
        illustrations: z.array(z.record(z.string(), z.unknown())),
      },
      annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ bookId, illustrations }) => {
      try {
        await saveIllustrations(booksRoot, bookId, illustrations)
        return jsonResult({ ok: true, count: illustrations.length })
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
        const bookDir = resolveBookDir(booksRoot, bookId)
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
        const references =
          targetKind === 'all' || targetKind === 'references'
            ? await collectImagesRecursive(
                path.join(bookDir, 'referencias', 'imagens'),
                path.join(bookDir, 'referencias', 'imagens'),
                bookId,
                'references',
              )
            : []
        return jsonResult({ assets, references })
      } catch (err) {
        return errorResult(err)
      }
    },
  )
}
