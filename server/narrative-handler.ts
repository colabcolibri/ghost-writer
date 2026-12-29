import { versions, historicalSource } from './core/narrative-history.ts'
import { reviewBoard, updateReview } from './core/narrative-board.ts'
import { compile, type EditionOptions } from '../narrative/index.ts'
import { assertNarrative } from './core/manuscript.ts'
import { narrativeReaderEntries } from './core/reader-exporter.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readBody, sendJson } from './http.ts'
import { buildZipBuffer } from '@ghost/engine'
import { readNarrative, saveNarrative, proposalFor, dismissProposal } from './core/narrative.ts'
import { publish } from './core/narrative-export.ts'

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
    if (method === 'GET' && params.has('history')) {
      const rev = params.get('history')
      return sendJson(
        res,
        200,
        rev
          ? { source: await historicalSource(bookDir, rev) }
          : { versions: await versions(bookDir) },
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
        if (paper !== undefined) {
          const { gamebookPdf } = await import('./core/gamebook-pdf.ts')
          const edition = gamebookPdf(
            compile(source),
            String(title || bookId),
            String(author || ''),
            paper,
            meta.layoutConfig,
            meta.pageTemplate,
          )
          return sendJson(res, 200, {
            pages: edition.pages,
            index: edition.index,
            unseen: edition.unseen,
            untested: edition.untested,
            pdf: edition.bytes().toString('base64'),
          })
        }
        const html = await publish(
          source,
          String(title || bookId),
          print === true,
          bookDir,
          meta.layoutConfig,
          meta.pageTemplate,
        )
        if (zip === true) {
          const buffer = buildZipBuffer(
            hosted === true ? narrativeReaderEntries(html) : [{ path: 'index.html', data: html }],
          )
          res.setHeader('Content-Type', 'application/zip')
          res.setHeader('Content-Disposition', `attachment; filename="${bookId}.zip"`)
          return res.end(buffer)
        }
        return sendJson(res, 200, { html })
      } catch (error) {
        return sendJson(res, 400, { error: String(error) })
      }
    }
    const next = await saveNarrative(bookDir, gitRoot, source, revision)
    return next ? sendJson(res, 200, next) : sendJson(res, 409, { error: 'revision_conflict' })
  }
  return sendJson(res, 405, { error: 'method_not_allowed' })
}
