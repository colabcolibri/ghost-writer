import type { IncomingMessage, ServerResponse } from 'node:http'
import { emitLiveTopics } from '@ghost/engine'
import { resolveEffectiveBooksRoot } from './core/config-store.ts'
import { archiveBook, listRecovery, restoreCopy } from './core/recovery.ts'
import { readBody, sendJson } from './http.ts'

export function recoveryHandler(projectRoot: string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const root = await resolveEffectiveBooksRoot(projectRoot)
      if (req.method === 'GET') return sendJson(res, 200, await listRecovery(root))
      if (req.method === 'POST') {
        const { id } = await readBody<{ id: string }>(req)
        if (typeof id !== 'string' || !id) throw Error('Invalid id')
        if (req.url === '/backup' || req.url === '/trash') {
          const trash = req.url === '/trash'
          await archiveBook(root, id, trash ? 'trash' : 'backup')
          if (trash) emitLiveTopics(['collections','meta'])
          return sendJson(res, 201, { ok: true })
        }
        if (req.url === '/restore') {
          const result = await restoreCopy(root, id)
          emitLiveTopics(['meta'])
          return sendJson(res, 201, result)
        }
      }
      return sendJson(res, 404, { error: 'Unknown operation' })
    } catch (error) {
      return sendJson(res, 400, { error: String(error) })
    }
  }
}
