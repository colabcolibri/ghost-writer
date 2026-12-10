import fs from 'node:fs/promises'
import path from 'node:path'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { resolveBookLocation } from '../core/book-service.ts'
import { errorResult } from './helpers.ts'

export interface McpBookScope {
  scopeBookId: string
  collectionId?: string
  scopeDir: string
  allowedBookIds: Set<string>
  allowedCollectionIds: Set<string>
}

export async function resolveMcpBookScope(
  booksRoot: string,
  scopeBookId: string,
): Promise<McpBookScope> {
  const loc = await resolveBookLocation(booksRoot, scopeBookId)
  const allowedBookIds = new Set<string>([scopeBookId])
  const allowedCollectionIds = new Set<string>()

  if (loc.collectionId && loc.collectionDir) {
    allowedCollectionIds.add(loc.collectionId)
    try {
      const raw = await fs.readFile(path.join(loc.collectionDir, 'collection.json'), 'utf-8')
      const col = JSON.parse(raw) as { tomes?: Array<{ bookId?: string }> }
      for (const tome of col.tomes || []) {
        if (tome.bookId) allowedBookIds.add(tome.bookId)
      }
    } catch {
      // keep at least scopeBookId if collection.json cannot be read
    }
  }

  return {
    scopeBookId,
    collectionId: loc.collectionId || undefined,
    scopeDir: loc.collectionDir || loc.bookDir,
    allowedBookIds,
    allowedCollectionIds,
  }
}

function filterListToolResponse(
  toolName: string,
  result: unknown,
  scope: McpBookScope,
): unknown {
  if (!result || typeof result !== 'object') return result
  const resObj = result as { content?: Array<{ type: string; text?: string }>; isError?: boolean }
  if (resObj.isError || !Array.isArray(resObj.content)) return result

  const firstText = resObj.content.find((c) => c.type === 'text' && typeof c.text === 'string')
  if (!firstText?.text) return result

  try {
    const parsed = JSON.parse(firstText.text) as Record<string, unknown>
    if (toolName === 'gw_list_books' && Array.isArray(parsed.books)) {
      parsed.books = parsed.books.filter(
        (b) => b && typeof b === 'object' && scope.allowedBookIds.has(String((b as { id?: unknown }).id || '')),
      )
      firstText.text = JSON.stringify(parsed, null, 2)
    } else if (toolName === 'gw_list_collections' && Array.isArray(parsed.collections)) {
      parsed.collections = parsed.collections.filter(
        (c) =>
          c &&
          typeof c === 'object' &&
          scope.allowedCollectionIds.has(String((c as { id?: unknown }).id || '')),
      )
      firstText.text = JSON.stringify(parsed, null, 2)
    }
  } catch {
    // leave untouched if not JSON
  }
  return result
}

/**
 * Wraps `server.registerTool` centrally so every tool enforces the active
 * book/collection scope without duplicating checks in each tool file.
 */
export function installMcpScopeGuard(server: McpServer, scope: McpBookScope): void {
  const origRegister = server.registerTool.bind(server)

  server.registerTool = ((name: string, config: unknown, cb: (...args: unknown[]) => Promise<unknown>) => {
    const guardedCb = async (args: Record<string, unknown> = {}, extra?: unknown) => {
      if (typeof args.bookId === 'string' && args.bookId.trim() && !scope.allowedBookIds.has(args.bookId.trim())) {
        return errorResult(
          `Acesso negado: agente isolado ao escopo "${scope.collectionId || scope.scopeBookId}". O livro "${args.bookId}" está fora do escopo.`,
        )
      }

      if (
        typeof args.collectionId === 'string' &&
        args.collectionId.trim() &&
        !scope.allowedCollectionIds.has(args.collectionId.trim())
      ) {
        return errorResult(
          `Acesso negado: agente isolado ao escopo "${scope.collectionId || scope.scopeBookId}". A coleção "${args.collectionId}" está fora do escopo.`,
        )
      }

      if (name === 'gw_mutate_book' && args.target === 'book') {
        return errorResult('Acesso negado: criação de novos livros está bloqueada no modo isolado do livro.')
      }

      if (
        name === 'gw_mutate_collection' &&
        (args.action === 'create' || args.action === 'promote' || args.action === 'attach' || args.action === 'detach')
      ) {
        return errorResult('Acesso negado: reorganização de coleções está bloqueada no modo isolado do livro.')
      }

      const result = await cb(args, extra)
      if (name === 'gw_list_books' || name === 'gw_list_collections') {
        return filterListToolResponse(name, result, scope)
      }
      return result
    }

    return (origRegister as (...a: unknown[]) => unknown)(name, config, guardedCb)
  }) as typeof server.registerTool
}
