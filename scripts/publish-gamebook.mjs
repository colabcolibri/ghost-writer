import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { compile, defaults } from '../narrative/index.ts'
import { gamebookPdf } from '../server/core/gamebook-pdf.ts'
import { publish } from '../server/core/narrative-export.ts'
import { showcaseGamebook as sample } from '../src/lib/showcase-gamebook.ts'

const source = await readFile(sample.source, 'utf8')
const html = await publish(source, sample.title)
const pdf = gamebookPdf(compile(source), sample.title, '', defaults)

// Keep interactive editions separate from the chapter reader's JSON catalog.
for (const [file, content] of [
  [sample.reader, html],
  [sample.print, pdf.bytes()],
]) {
  const output = path.join('public', file)
  await mkdir(path.dirname(output), { recursive: true })
  await writeFile(output, content)
  console.log(`Published ${output}`)
}
