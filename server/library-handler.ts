import { accessCommand, layoutCommand } from './core/knowledge-access.ts'
import {
  catalogCommand,
  changeCatalog,
  readCatalog,
  CatalogConflict,
} from './core/entity-catalog.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { emitLiveTopics, wordFormat, wordMimeTypes } from '@ghost/engine'
import { readBody, sendJson } from './http.ts'
import {
  ResearchConflict,
  researchCatalog,
  researchLibrary,
  writeResearch,
} from './core/research.ts'
import { researchCommand } from './research-handler.ts'
import type { LibraryTarget } from './core/library-location.ts'
import {
  KnowledgeConflict,
  changeKnowledgeAccess,
  changeKnowledgeLayout,
  mutateKnowledge,
  knowledgeMove,
  knowledgeSave,
  listKnowledgeFiles,
  readKnowledgeBinaryFile,
  readKnowledgeFile,
} from './core/knowledge-service.ts'

export async function handleLibraryRequest(
  req: IncomingMessage,
  res: ServerResponse,
  booksRoot: string,
  target: LibraryTarget,
  parts: string[],
  url: URL,
) {
  const method = req.method ?? 'GET'
  try {
    if (parts[1] === 'catalog') {
      if (parts.length === 2 && method === 'GET')
        return sendJson(res, 200, { characters: await readCatalog(booksRoot, target) })
      if (parts.length !== 2 || method !== 'POST')
        return sendJson(res, 404, { error: 'Operação indisponível.' })
      const command = catalogCommand.safeParse(await readBody(req))
      if (!command.success) throw Error('Confira a ficha e sua revisão.')
      const { characters } = await changeCatalog(booksRoot, target, command.data)
      emitLiveTopics(['characters', 'collections', 'history'])
      return sendJson(res, 200, { characters })
    }
    const scope = url.searchParams.get('scope') ?? undefined
    if (scope !== undefined && scope !== 'book' && scope !== 'collection')
      return sendJson(res, 400, { error: 'Escopo inválido.' })
    if (parts[1] === 'research') {
      if (parts.length === 3 && method === 'DELETE') {
        const expectedRevision = url.searchParams.get('expectedRevision')
        if (!scope || !expectedRevision)
          return sendJson(res, 400, { error: 'Informe o escopo e a revisão da pesquisa.' })
        const { id } = await writeResearch(booksRoot, target, {
          action: 'delete',
          id: parts[2],
          scope,
          expectedRevision,
        })
        emitLiveTopics(['knowledge', 'history'])
        return sendJson(res, 200, { deleted: true, id })
      }
      if (parts.length === 2 && method === 'GET') {
        const section = url.searchParams.get('manage')
        const volume = url.searchParams.get('volume') || undefined
        const data =
          section === 'research' || section === 'sources'
            ? await researchCatalog(booksRoot, target, section, volume)
            : await researchLibrary(booksRoot, target, volume)
        return sendJson(res, 200, data)
      }
      if (parts.length === 2 && method === 'POST') {
        const result = await researchCommand(booksRoot, target, await readBody(req))
        emitLiveTopics(['knowledge', 'history'])
        return sendJson(res, 200, result)
      }
      return sendJson(res, 404, { error: 'Pesquisa indisponível.' })
    }
    if (method === 'GET' && parts.length === 2) {
      const manage = url.searchParams.get('manage') === 'true'
      const data = await listKnowledgeFiles(
        booksRoot,
        target,
        manage,
        url.searchParams.get('volume') || undefined,
      )
      return sendJson(res, 200, data)
    }
    if (method === 'GET' && parts.length === 3 && parts[2] === 'file') {
      const filePath = url.searchParams.get('path') || ''
      const file = await readKnowledgeFile(
        booksRoot,
        target,
        filePath,
        scope,
        wordFormat(filePath) ? { maxChars: 0 } : undefined,
      )
      return sendJson(res, 200, file)
    }
    if (method === 'GET' && parts.length === 3 && parts[2] === 'raw') {
      const filePath = url.searchParams.get('path') || ''
      const { buffer, name, ext } = await readKnowledgeBinaryFile(
        booksRoot,
        target,
        filePath,
        scope,
      )
      const format = wordFormat(name)
      const mime = format
        ? wordMimeTypes[format]
        : ext === '.pdf'
          ? 'application/pdf'
          : 'application/octet-stream'
      res.statusCode = 200
      res.setHeader('Content-Type', mime)
      res.setHeader(
        'Content-Disposition',
        `${format ? 'attachment' : 'inline'}; filename="${encodeURIComponent(name)}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      )
      res.setHeader('Content-Length', String(buffer.length))
      res.end(buffer)
      return
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'layout') {
      await changeKnowledgeLayout(booksRoot, target, layoutCommand.parse(await readBody(req)))
      emitLiveTopics(['knowledge', 'history'])
      return sendJson(res, 200, { ok: true })
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'access') {
      const input = accessCommand.parse(await readBody(req))
      await changeKnowledgeAccess(booksRoot, target, input)
      emitLiveTopics(['knowledge', 'history'])
      return sendJson(res, 200, { ok: true })
    }
    if (method === 'POST' && parts.length === 3 && parts[2] === 'move') {
      const input = knowledgeMove.safeParse(await readBody(req))
      if (!input.success) throw Error('Informe o arquivo e a revisão de origem.')
      const result = await mutateKnowledge(booksRoot, target, { action: 'move', ...input.data })
      emitLiveTopics(['knowledge', 'history'])
      return sendJson(res, 200, result.file)
    }
    if (method === 'PUT' && parts.length === 3 && parts[2] === 'file') {
      const input = knowledgeSave.safeParse(await readBody(req))
      if (!input.success) throw Error('Dados de arquivo inválidos.')
      const { encoding, content, ...file } = input.data
      const result = await mutateKnowledge(booksRoot, target, {
        action: 'save',
        ...file,
        content: encoding === 'base64' ? Buffer.from(content, 'base64') : content,
      })
      emitLiveTopics(['knowledge', 'history'])
      return sendJson(res, 200, result.file)
    }
    if (method === 'DELETE' && parts.length === 3 && parts[2] === 'file') {
      const result = await mutateKnowledge(booksRoot, target, {
        action: 'delete',
        path: url.searchParams.get('path') || '',
        scope,
        expectedRevision: url.searchParams.get('expectedRevision') ?? undefined,
      })
      emitLiveTopics(['knowledge', 'history'])
      return sendJson(res, 200, result)
    }

    return sendJson(res, 404, { error: 'Operação indisponível.' })
  } catch (error) {
    return sendJson(
      res,
      error instanceof CatalogConflict ||
        error instanceof KnowledgeConflict ||
        error instanceof ResearchConflict
        ? 409
        : 400,
      {
        error:
          error instanceof Error && !('code' in error)
            ? error.message
            : 'Não foi possível acessar este material.',
      },
    )
  }
}
