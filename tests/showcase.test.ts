import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

test('Pages reads only the approved edition even when a private book has the same ID', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-showcase-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const sample = 'a-arte-da-escuta'
  for (const [library, id] of [
    ['examples/library', sample],
    ['examples/library', 'other-volume'],
    ['books', sample],
    ['books', 'private'],
  ]) {
    const dir = path.join(root, library, sample, 'tomes', id)
    await mkdir(dir, { recursive: true })
    const chapters = [{ id: 'one', file: 'one.md' }]
    await writeFile(path.join(dir, 'book.json'), JSON.stringify({ id, chapters }))
    await writeFile(path.join(dir, 'one.md'), library === 'books' ? 'Private text' : 'Test chapter')
  }
  const script = fileURLToPath(new URL('../scripts/publish-stories.mjs', import.meta.url))
  const publish = () => execFileSync(process.execPath, [script], {
    cwd: root,
    env: { ...process.env, GW_BOOKS_DIR: path.join(root, 'books') },
  })
  publish()
  const output = path.join(root, 'public/published')
  assert.deepEqual((await readdir(output)).sort(), [sample, 'catalog.json'])
  const story = await readFile(path.join(output, sample, 'story.json'), 'utf8')
  assert.match(story, /Test chapter/)
  assert.doesNotMatch(story, /Private text/)
  const catalog = JSON.parse(await readFile(path.join(output, 'catalog.json'), 'utf8'))
  assert.deepEqual(
    catalog.map((book: { id: string }) => book.id),
    [sample],
  )
  const metadata = path.join(root, 'examples/library', sample, 'tomes', sample, 'book.json')
  for (const meta of [{ chapters: [] }, { format: 'interactive', chapters: [{ id: 'one', file: 'one.md' }] }]) {
    await writeFile(metadata, JSON.stringify(meta))
    publish()
    assert.deepEqual(await readdir(output), ['catalog.json'])
    assert.deepEqual(JSON.parse(await readFile(path.join(output, 'catalog.json'), 'utf8')), [])
  }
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
