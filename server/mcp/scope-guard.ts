import fs from 'node:fs/promises'
import path from 'node:path'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { installWorkspaceScopeGuard } from '@ghost/engine'
import { resolveBookLocation } from '../core/book-service.ts'

export interface McpBookScope {
  scopeBookId: string
  interactive?: boolean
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
  const meta = JSON.parse(await fs.readFile(path.join(loc.bookDir, 'book.json'), 'utf8'))
  const allowedBookIds = new Set<string>([scopeBookId])
  const allowedCollectionIds = new Set<string>()

  if (loc.collectionId && loc.collectionDir) {
    allowedCollectionIds.add(loc.collectionId)
    try {
      const raw = await fs.readFile(path.join(loc.collectionDir, 'collection.json'), 'utf-8')
      const col = JSON.parse(raw) as { tomes?: Array<{ bookId?: string }> }
      for (const tome of col.tomes || []) {
        if (!tome.bookId || tome.bookId === scopeBookId) continue
        const sibling = await resolveBookLocation(booksRoot, tome.bookId)
        if (sibling.collectionDir === loc.collectionDir) allowedBookIds.add(tome.bookId)
      }
    } catch {
      // keep at least scopeBookId if collection.json cannot be read
    }
  }

  return {
    scopeBookId,
    interactive: meta.format === 'interactive',
    collectionId: loc.collectionId || undefined,
    scopeDir: loc.bookDir,
    allowedBookIds,
    allowedCollectionIds,
  }
}

/**
 * Delegates central MCP tool isolation to `@ghost/engine`'s `installWorkspaceScopeGuard`
 * configured with Ghost Writer's book + collection rules.
 */
export function installMcpScopeGuard(server: McpServer, scope: McpBookScope): void {
  const scopeLabel = scope.collectionId || scope.scopeBookId
  installWorkspaceScopeGuard(server, {
    scopeId: scopeLabel,
    scopeDir: scope.scopeDir,
    allowedIds: scope.allowedBookIds,
    paramAllowedSets: {
      bookId: scope.allowedBookIds,
      collectionId: scope.allowedCollectionIds,
    },
    formatParamDenied: (param, value) =>
      param === 'collectionId'
        ? `Acesso negado: agente isolado ao escopo "${scopeLabel}". A coleção "${value}" está fora do escopo.`
        : `Acesso negado: agente isolado ao escopo "${scopeLabel}". O livro "${value}" está fora do escopo.`,
    listFilters: {
      books: scope.allowedBookIds,
      collections: scope.allowedCollectionIds,
    },
    authorizeTool: (_name, args) => {
      const references = [args.locations, args.beats].flatMap((rows) =>
        Array.isArray(rows) ? rows.flatMap((row) => (row?.bookId ? [row.bookId] : [])) : [],
      )
      if (Array.isArray(args.bookIds)) references.push(...args.bookIds)
      if (references.some((id) => !scope.allowedBookIds.has(id)))
        return 'Acesso negado: volume fora do escopo.'
      return null
    },
    blockedActions: [
      {
        toolName: 'gw_mutate_book',
        match: (args) => args.target === 'book',
        reason: 'Acesso negado: criação de novos livros está bloqueada no modo isolado do livro.',
      },
      {
        toolName: 'gw_mutate_collection',
        match: (args) =>
          args.action === 'create' ||
          args.action === 'promote' ||
          args.action === 'attach' ||
          args.action === 'detach',
        reason: 'Acesso negado: reorganização de coleções está bloqueada no modo isolado do livro.',
      },
    ],
  })
}
