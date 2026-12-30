import path from 'node:path'
import { diffBookHistory, listFileHistory, withWriteLock } from '@ghost/engine'
import { z } from 'zod'
import { readChapter, resolveBookLocation } from './book-service.ts'
import { chapterExcerpt, chapterRevision } from './chapter-revision.ts'

export const versionQuery = z.object({
  bookId: z.string().min(1),
  chapterId: z.string().min(1),
  from: z
    .string()
    .regex(/^[a-f0-9]{7,64}$/)
    .optional(),
  offset: z.number().int().min(0).default(0),
  revision: z.string().length(64).optional(),
})

export async function chapterHistory(root: string, input: z.input<typeof versionQuery>) {
  const { bookId, chapterId, from, offset, revision } = versionQuery.parse(input)
  const { gitRoot, bookDir } = await resolveBookLocation(root, bookId)
  return withWriteLock('book:' + gitRoot, async () => {
    const { chapter, content } = await readChapter(root, bookId, chapterId)
    const file = path.resolve(bookDir, chapter.file)
    if (!file.startsWith(path.resolve(bookDir, 'chapters') + path.sep))
      throw Error('Invalid chapter')
    if (!from) {
      const entries = await listFileHistory(gitRoot, file, 100)
      return {
        entries: entries.map(({ hash, date, message }) => ({
          hash,
          date,
          message: message.slice(0, 120),
        })),
      }
    }
    const current = chapterRevision(content)
    if (revision && revision !== current) throw Error('Chapter changed')
    const diff = await diffBookHistory(gitRoot, from, undefined, path.relative(gitRoot, file))
    const start = offset ? diff.lastIndexOf('\n', offset - 1) + 1 : 0
    const continuation = start < offset ? diff[start] : undefined
    return {
      bookId,
      chapterId,
      from,
      revision: current,
      continuation,
      ...chapterExcerpt(diff, offset, 4000),
    }
  })
}
