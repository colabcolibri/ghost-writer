import path from 'node:path'
import { commitEdit } from './editorial-git.ts'
import { withWriteLock } from '@ghost/engine'
import {
  readChapter,
  readBookMeta,
  resolveChapterPath,
  resolveBookLocation,
  saveChapter,
  sanitizeSegment,
  type BookLocation,
} from './book-service.ts'
import { chapterRevision } from './chapter-revision.ts'

export interface ChapterWrite {
  content: string
  expectedRevision?: string
}

// Caller holds the workspace lock. Keep any existing, unversioned chapter
// (e.g. from an older Writer installation) before replacing it.
export async function versionChapter<T>(
  loc: BookLocation,
  id: string,
  message: string,
  write: () => Promise<T>,
  lang?: string,
) {
  const meta = await readBookMeta(path.join(loc.bookDir, 'book.json'))
  const chapter = meta?.chapters.find((c) => c.id === id)
  const file = resolveChapterPath(
    loc.bookDir,
    chapter?.file ?? 'chapters/' + sanitizeSegment(id) + '.md',
    lang,
  )
  const previous = await commitEdit(loc, '[Writer] Antes da edição · ' + id, [file])
  const result = await write()
  const receipt = await commitEdit(
    loc,
    message,
    lang?.trim() ? [file] : [file, 'book.json', 'tags.json'],
  )
  return {
    result,
    receipt: previous.gitWarning ? { ...receipt, gitWarning: previous.gitWarning } : receipt,
  }
}

export async function saveStudioChapter(
  root: string,
  bookId: string,
  chapterId: string,
  body: ChapterWrite,
) {
  if (typeof body.content !== 'string') throw Error('Conteúdo de capítulo inválido.')
  const loc = await resolveBookLocation(root, bookId)
  return withWriteLock('book:' + loc.gitRoot, async () => {
    const current = await readChapter(root, bookId, chapterId)
    if (current.content === body.content) return { receipt: {} }
    if (
      body.expectedRevision !== undefined &&
      chapterRevision(current.content) !== body.expectedRevision
    )
      return { conflict: { current: current.content } }
    const { receipt } = await versionChapter(
      loc,
      chapterId,
      '[Writer] Capítulo · ' + current.chapter.title,
      () => saveChapter(root, bookId, chapterId, body.content),
    )
    return { receipt }
  })
}

export async function writeStudioChapter(
  root: string,
  bookId: string,
  chapterId: string,
  body: ChapterWrite,
) {
  return (await saveStudioChapter(root, bookId, chapterId, body)).conflict ?? null
}
