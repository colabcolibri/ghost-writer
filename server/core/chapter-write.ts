import { withWriteLock } from '@ghost/engine'
import { readChapter, resolveBookLocation, saveChapter } from './book-service.ts'
import { chapterRevision } from './chapter-revision.ts'

export interface ChapterWrite {
  content: string
  expectedRevision?: string
}

// Use the same lock as MCP snapshots. An acknowledged write can be retried after a lost response.
export async function writeStudioChapter(root: string, bookId: string, chapterId: string, body: ChapterWrite) {
  if (typeof body.content !== 'string') throw Error('Conteúdo de capítulo inválido.')
  const { gitRoot } = await resolveBookLocation(root, bookId)
  return withWriteLock(`book:${gitRoot}`, async () => {
    if (body.expectedRevision !== undefined) {
      const current = await readChapter(root, bookId, chapterId)
      if (chapterRevision(current.content) !== body.expectedRevision) {
        return current.content === body.content ? null : { current: current.content }
      }
    }
    await saveChapter(root, bookId, chapterId, body.content)
    return null
  })
}
