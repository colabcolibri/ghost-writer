import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

test('Pages includes the chapter sample and skips blank volumes and gamebooks', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-showcase-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const id of ['sample', 'empty', 'interactive']) {
    const dir = path.join(root, 'books/a-arte-da-escuta/tomes', id)
    await mkdir(dir, { recursive: true })
    const chapters = id === 'empty' ? [] : [{ id: 'one', file: 'one.md' }]
    const format = id === 'interactive' ? 'interactive' : undefined
    await writeFile(path.join(dir, 'book.json'), JSON.stringify({ id, chapters, format }))
    await writeFile(path.join(dir, 'one.md'), 'Test chapter')
  }
  const script = fileURLToPath(new URL('../scripts/publish-stories.mjs', import.meta.url))
  execFileSync(process.execPath, [script], { cwd: root })
  const output = path.join(root, 'public/published')
  assert.deepEqual((await readdir(output)).sort(), ['catalog.json', 'sample'])
  const catalog = JSON.parse(await readFile(path.join(output, 'catalog.json'), 'utf8'))
  assert.deepEqual(
    catalog.map((book: { id: string }) => book.id),
    ['sample'],
  )
})

test('Pages builds the approved gamebook in the offline reader and as a linked PDF', async (t) => {
  const { showcaseGamebook: sample } = await import('../src/lib/showcase-gamebook.ts')
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-gamebook-showcase-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(path.join(root, 'examples'))
  await writeFile(path.join(root, sample.source), await readFile(sample.source))
  await writeFile(path.join(root, 'examples/private.ghost'), 'Unpublished manuscript')
  const script = fileURLToPath(new URL('../scripts/publish-gamebook.mjs', import.meta.url))
  execFileSync(process.execPath, [script], { cwd: root })
  const output = path.join(root, 'public')
  const html = await readFile(path.join(output, sample.reader), 'utf8')
  assert.ok(html.includes(`<title>${sample.title}</title>`))
  assert.match(html, /<script type="module">/)
  assert.match(html, /Pedir a Dalva/)
  assert.doesNotMatch(html, /Lia retorna à rádio|Unpublished manuscript/)
  const pdf = await readFile(path.join(output, sample.print), 'latin1')
  assert.match(pdf, /^%PDF-/)
  assert.match(pdf, /\/Subtype\s*\/Link/)
  assert.deepEqual(
    (await readdir(path.join(output, 'published/gamebooks'))).sort(),
    [path.basename(sample.reader), path.basename(sample.print)].sort(),
  )
})
