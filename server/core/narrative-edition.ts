import { buildZipBuffer } from '@ghost/engine'
import { compile, type EditionOptions } from '../../narrative/index.ts'
import { defaults } from '../../narrative/paper.ts'
import type { assertNarrative } from './manuscript.ts'
import { publish } from './narrative-export.ts'
import { embedMedia } from './narrative-media.ts'
import { narrativeReaderEntries } from './reader-exporter.ts'

export const editionFormats = ['pdf', 'html', 'proof', 'zip', 'hosted'] as const
type EditionRequest = {
  format: (typeof editionFormats)[number]
  source: string
  title: string
  author?: string
  paper?: EditionOptions
}

// One rendering path for studio downloads, agent preflight and local exports.
export async function renderNarrativeEdition(
  bookDir: string,
  meta: Awaited<ReturnType<typeof assertNarrative>>,
  { format, source, title, author = '', paper = defaults }: EditionRequest,
) {
  const { layoutConfig, pageTemplate } = meta
  if (format === 'pdf') {
    const { gamebookPdf } = await import('./gamebook-pdf.ts')
    const story = compile(source)
    const { bytes, ...report } = gamebookPdf(
      story,
      title,
      author,
      paper,
      layoutConfig,
      pageTemplate,
      await embedMedia(story, bookDir, true),
    )
    return { format, data: bytes(), report }
  }
  const html = await publish(source, title, format === 'proof', bookDir, layoutConfig, pageTemplate)
  if (format === 'zip' || format === 'hosted') {
    const entries =
      format === 'hosted' ? narrativeReaderEntries(html) : [{ path: 'index.html', data: html }]
    return { format, data: buildZipBuffer(entries) }
  }
  return { format, data: html }
}
