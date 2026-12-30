import { renderNarrativeEdition } from './core/narrative-edition.ts'
import {
  manuscriptHistory,
  manuscriptAtCommit,
  historicalSource,
} from './core/narrative-history.ts'
import { reviewBoard, updateReview } from './core/narrative-board.ts'
import { compile, type EditionOptions } from '../narrative/index.ts'
import { assertNarrative } from './core/manuscript.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readBody, sendJson } from './http.ts'
import {
  acceptProposal,
  readNarrative,
  saveNarrative,
  proposalFor,
  dismissProposal,
} from './core/narrative.ts'

export async function narrativeRequest(
  req: IncomingMessage,
  res: ServerResponse,
  bookId: string,
  bookDir: string,
  gitRoot: string,
) {
  let meta
  try {
    meta = await assertNarrative(bookDir)
  } catch (error) {
    return sendJson(res, 409, { error: String(error) })
  }
  const method = req.method
  const params = new URL(req.url ?? '/', 'http://localhost').searchParams
  try {
    if (method === 'GET' && params.has('commit')) {
      return sendJson(res, 200, await manuscriptAtCommit(bookDir, gitRoot, params.get('commit')!))
    }
    if (method === 'GET' && params.has('history')) {
      const rev = params.get('history')
      return sendJson(
        res,
        200,
        rev
          ? { source: await historicalSource(bookDir, rev) }
          : await manuscriptHistory(bookDir, gitRoot),
      )
    }
    if (method === 'GET' && params.has('board')) {
      const file = await readNarrative(bookDir)
      return sendJson(res, 200, {
        revision: file.revision,
        board: await reviewBoard(bookDir, compile(file.source)),
      })
    }
    if (method === 'PATCH') {
      const next = await updateReview(bookDir, gitRoot, await readBody(req))
      return sendJson(res, next ? 200 : 409, next ?? { error: 'revision_conflict' })
    }
  } catch (error) {
    return sendJson(res, 400, { error: String(error) })
  }
  if (method === 'GET')
    return sendJson(res, 200, {
      ...(await readNarrative(bookDir)),
      proposal: await proposalFor(bookDir),
    })
  if (method === 'DELETE') {
    const { id } = await readBody<{ id: string }>(req)
    const ok = await dismissProposal(bookDir, gitRoot, id)
    return sendJson(res, ok ? 200 : 409, { ok })
  }
  if (method === 'PUT' && (params.has('accept') || params.has('acceptEdited'))) {
    const { revision, edited } = await readBody<{ revision: string; edited?: string }>(req)
    if (params.has('acceptEdited') ? typeof edited !== 'string' : edited !== undefined)
      return sendJson(res, 400, { error: 'invalid_source' })
    const saved = await acceptProposal(
      bookDir,
      gitRoot,
      (params.get('acceptEdited') ?? params.get('accept'))!,
      revision,
      edited,
    )
    return saved ? sendJson(res, 200, saved) : sendJson(res, 409, { error: 'proposal_conflict' })
  }
  if (method === 'PUT' || method === 'POST') {
    const { source, revision, title, print, zip, hosted, paper, author } = await readBody<{
      source: string
      revision: string
      title: string
      paper?: EditionOptions
      author?: string
      print: boolean
      hosted?: boolean
      zip: boolean
    }>(req)
    if (typeof source !== 'string') return sendJson(res, 400, { error: 'invalid_source' })
    if (method === 'POST') {
      try {
        const digital = hosted === true ? 'hosted' : 'zip'
        const html = print === true ? 'proof' : 'html'
        const result = await renderNarrativeEdition(bookDir, meta, {
          source,
          title: String(title || bookId),
          author: String(author || ''),
          paper,
          format: paper !== undefined ? 'pdf' : zip === true ? digital : html,
        })
        if (result.report)
          return sendJson(res, 200, { ...result.report, pdf: result.data.toString('base64') })
        if (typeof result.data === 'string') return sendJson(res, 200, { html: result.data })
        res.setHeader('Content-Type', 'application/zip')
        res.setHeader('Content-Disposition', `attachment; filename="${bookId}.zip"`)
        return res.end(result.data)
      } catch (error) {
        return sendJson(res, 400, { error: String(error) })
      }
    }
    const next = await saveNarrative(bookDir, gitRoot, source, revision)
    return next ? sendJson(res, 200, next) : sendJson(res, 409, { error: 'revision_conflict' })
  }
  return sendJson(res, 405, { error: 'method_not_allowed' })
}
