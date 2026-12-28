import type { IncomingMessage, ServerResponse } from 'node:http'
import { address, locateMemory, readPreferences, savePreference } from './core/author-memory.ts'
import { skillDetails, editSkill } from './core/coauthor-skills.ts'
import { readBody, sendJson } from './http.ts'

export async function coauthorRequest(
  root: string,
  resource: string,
  url: URL,
  req: IncomingMessage,
  res: ServerResponse,
) {
  try {
    if (req.method === 'GET') {
      if (resource === 'skills') return sendJson(res, 200, await skillDetails(root))
      if (resource === 'memory') {
        const loc = await locateMemory(root, address.parse(Object.fromEntries(url.searchParams)))
        return sendJson(res, 200, await readPreferences(root, loc))
      }
    }
    if (req.method === 'POST' && req.headers['content-type']?.startsWith('application/json')) {
      if (resource === 'skills') return sendJson(res, 200, await editSkill(root, await readBody(req)))
      if (resource === 'memory')
        return sendJson(res, 200, await savePreference(root, await readBody(req)))
    }
    return sendJson(res, 404, { error: 'Unknown coauthor resource' })
  } catch (e) {
    return sendJson(res, 400, { error: e instanceof Error ? e.message : 'Invalid change' })
  }
}
