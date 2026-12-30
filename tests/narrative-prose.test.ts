import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {
  compile,
  defaults,
  explore,
  formatExit,
  linkPassage,
  paperEdition,
  readExit,
  runtime,
} from '../narrative/index.ts'
import { proseBlocks, proseImageName, proseSpans } from '../narrative/prose.ts'
import { readingStory, withNotes } from '../narrative/footnotes.ts'
import { printBlocks } from '../narrative/print-layout.ts'
import { gamebookPdf } from '../server/core/gamebook-pdf.ts'
import { embedMedia } from '../server/core/narrative-media.ts'
import { publish } from '../server/core/narrative-export.ts'

test('arrival notes survive escaped delimiters, editing, effects, replay and return, for one move only', () => {
  const base =
    '@var total = 0\n:: a\n@finish\n:: b\n@do total += 1\n+ Voltar -> @return | | | "De volta"'
  const note = '**Placar** {{total}} | "texto"\n\n+ linha\n@finish'
  const src = linkPassage(base, 'a', 'b', 'Ler', note)
  const line = src.split('\n')[2]
  const choice = readExit(line)
  assert.equal(choice.note, note)
  assert.equal(formatExit(choice), line)
  const game = runtime(
    compile(src.replace(line, formatExit({ ...choice, call: true, effects: 'total += 2' }))),
  )
  const start = game.start(1)
  const next = game.choose(start, 0)
  assert.equal(game.view(next).arrival, note.replace('{{total}}', '3'))
  assert.equal(game.view(start).arrival, undefined)
  assert.equal(game.view(game.replay([0, 0], 1)).arrival, 'De volta')
  assert.throws(() => compile(src.replace('{{total}}', '{{unknown}}')), /desconhecida/)
  assert.throws(() => compile(':: a\n+ A -> a | | | 4'), /aspas/)
})

test('two paths to the same scene keep separate lessons and merge again after the next choice', async () => {
  const src = await readFile('examples/o-banco-azul.ghost', 'utf8')
  const story = compile(src)
  const game = runtime(story)
  const report = explore(story)
  assert.ok(report.scenarios.every((t) => t.ok))
  const a = game.view(game.replay([0])),
    b = game.view(game.replay([1]))
  assert.equal(a.text, b.text)
  assert.match(a.arrival!, /Descrever/)
  assert.match(b.arrival!, /conclusão/)
  const { sections } = paperEdition(story)
  assert.equal(sections.length, 5)
  const [first, second] = sections[0].links.map((l) => sections[l.to - 1])
  assert.equal(first.arrival, a.arrival)
  assert.equal(second.arrival, b.arrival)
  assert.deepEqual(first.links, second.links)
  assert.ok(gamebookPdf(story, 'Teste', '', defaults).bytes().length)
  assert.match(await publish(src, 'Prova', true), /Ao chegar, leia antes do texto/)
  const loop = runtime(compile(':: a\n+ A -> b | | | "Uma vez"\n:: b\n+ B -> a'))
  assert.equal(loop.view(loop.replay([0, 0])).arrival, undefined)
})

test('chapter Markdown blocks and safe inline formatting are shared with interactive prose', async () => {
  const source =
    '## Capítulo\n\n> Voz\n\n- A\n- B\n\n:::callout[tip]\n**Ideia**\n:::\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n---\n\n1. Um\n2. Dois'
  const story = compile(':: a\n' + source + '\n@finish')
  const game = runtime(story)
  assert.deepEqual(
    proseBlocks(game.view(game.start()).text).map((b) => b.type),
    ['heading', 'blockquote', 'list', 'callout', 'table', 'divider', 'list'],
  )
  assert.deepEqual(proseBlocks('```ts\n**literal**\n```'), [{ type: 'code', text: '**literal**' }])
  assert.ok(printBlocks(source).some((b) => b.card && b.text === '**Ideia**'))
  assert.equal(proseSpans('[A](javascript:bad)')[0].href, undefined)
  assert.equal(proseSpans('[**A**](https://example.com)')[0].bold, true)
  const html = await publish(':: a\n' + source + '\n@finish', 'Story')
  assert.doesNotMatch(html, /^import\s/m)
  assert.match(html, /renderProse\(/)
})

test('footnotes remain inside their conditional passage text', () => {
  const story = compile(
    '@var flag = false\n:: a\nVoz.\n@if flag\nRua.[^r]\n\n[^r]: Outra pista.\n@end\n@finish',
  )
  const game = runtime(readingStory(story))
  const state = game.start()
  assert.equal(game.view(state).text, 'Voz.')
  state.vars.flag = true
  assert.match(game.view(state).text, /1\. Outra pista/)
  assert.match(withNotes('Texto.^[Referência]'), /1\. Referência/)
})

test('inline illustrations stay local and reach the digital and printed editions', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'gw-images-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await mkdir(path.join(dir, 'assets'))
  await writeFile(
    path.join(dir, 'assets', 'mapa.png'),
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    ),
  )
  const src = ':: a\n![Mapa](assets/mapa.png)\n@finish'
  const story = compile(src)
  assert.equal(proseImageName('../mapa.png'), undefined)
  await assert.rejects(
    publish(src.replace('assets/', 'https://example.org/'), 'Teste', false, dir),
    /local/,
  )
  const html = await publish(src, 'Teste', false, dir)
  assert.match(html, /data:image\/png;base64/)
  const media = await embedMedia(story, dir, true)
  const pdf = gamebookPdf(story, 'Teste', '', defaults, undefined, undefined, media)
  assert.match(pdf.bytes().toString('latin1'), /\/Subtype \/Image/)
})
