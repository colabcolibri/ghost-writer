import { withBookStructure } from '../../src/lib/book-structure.ts'
import { buildZipBuffer, type ZipEntryInput } from '@ghost/engine'
import fs from 'node:fs/promises'
import path from 'node:path'
import { resolveBookLocation, type BookMetaFile } from './book-service.ts'
import type { ExportReaderOptions } from './reader-exporter.ts'

/** Content-only export. Never ship prompts, source notes, unreferenced media or the preview server. */
export async function exportEdition({ booksRoot, bookId }: ExportReaderOptions) {
  const { bookDir } = await resolveBookLocation(booksRoot, bookId)
  const root = await fs.realpath(bookDir)
  async function read(file: string) {
    const real = await fs.realpath(path.join(root, file))
    if (!real.startsWith(root + path.sep)) throw Error('invalid_path')
    return fs.readFile(real)
  }
  const meta = withBookStructure(JSON.parse((await read('book.json')).toString())) as BookMetaFile & {
    language?: string
    coverConfig?: { imageName?: string }
    translations?: Array<{ code: string; title?: string; chapterTitles?: Record<string, string> }>
  }
  const { id, title, subtitle, author, description, language = 'pt-BR' } = meta
  const parts = meta.parts.map(({ id, title, order }) => ({ id, title, order }))
  const chapters = meta.chapters.map(({ id, title, kind, partId, order, file }) => ({
    id,
    title,
    kind,
    partId,
    order,
    file,
  }))
  const translations = (meta.translations ?? []).map(({ code, title, chapterTitles }) => ({
    code,
    title,
    chapterTitles: Object.fromEntries(chapters.map((c) => [c.id, chapterTitles?.[c.id]])),
  }))
  const coverImageName = meta.coverConfig?.imageName
  const entries: ZipEntryInput[] = []
  const assets = new Set<string>()
  if (coverImageName) assets.add(coverImageName.replace(/^assets\//, ''))
  for (const { file } of chapters) {
    if (!/^chapters\/[^/\\]+\.md$/i.test(file)) throw Error('invalid_chapter')
    for (const lang of ['', ...translations.map((t) => t.code)]) {
      if (lang && !/^[a-zA-Z0-9_-]+$/.test(lang)) throw Error('invalid_locale')
      const name = lang ? 'translations/' + lang + '/' + file : file
      const data = await read(name).catch((err: NodeJS.ErrnoException) => {
        if (lang && err.code === 'ENOENT') return null
        throw err
      })
      if (!data) continue
      entries.push({ path: 'data/' + name, data })
      for (const match of data.toString().matchAll(/!\[[^\]]*\]\(([^)]+)\)/g))
        assets.add(match[1].trim().replace(/^(?:\.\.?\/)*assets\//, ''))
    }
  }
  for (const name of assets) {
    if (!/^[^/\\]+\.(?:png|webp|jpe?g)$/i.test(name)) throw Error('invalid_image')
    entries.push({ path: 'data/assets/' + name, data: await read('assets/' + name) })
  }
  entries.push({
    path: 'data/manifest.json',
    data: JSON.stringify({
      format: 'osmo-1',
      coverImageName,
      meta: { id, title, subtitle, author, description, language, parts, chapters, translations },
    }),
  })
  return { fileName: 'osmo-' + bookId + '.zip', buffer: buildZipBuffer(entries) }
}
