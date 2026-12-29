import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  createBook,
  listBooks,
  loadBookBundle,
  saveChapter,
  getBookOverview,
  updateBookMeta,
} from '../server/core/book-service.ts'
import { assertNarrative } from '../server/core/manuscript.ts'
import { gamebookPdf } from '../server/core/gamebook-pdf.ts'
import { compile, defaults, paperEdition, movePassage, runtime } from '../narrative/index.ts'
import { templates } from '../narrative/presets.ts'

test('formats are exclusive and adaptation is an independent copy', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-format-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Original' })
  await assert.rejects(assertNarrative(path.join(root, id)))
  await saveChapter(root, id, 'cap-01', 'Olá\n:: literal\n+ falso -> texto\n@finish')
  await saveChapter(root, id, 'cap-02', 'Fim', { title: 'Fim' })
  const original = await loadBookBundle(root, id)
  const copy = await createBook(root, { title: 'Adaptação', format: 'interactive', adaptFrom: id })
  const dir = path.join(root, copy.id)
  await assertNarrative(dir)
  const bundle = await loadBookBundle(root, copy.id)
  assert.equal(bundle.meta.adaptedFrom, id)
  assert.deepEqual(bundle.meta.chapters, [])
  assert.deepEqual(bundle.meta.parts, [])
  await assert.rejects(readFile(path.join(dir, 'chapters/cap-01.md')))
  const text = await readFile(path.join(dir, 'narrative.ghost'), 'utf8')
  const game = runtime(compile(text))
  assert.equal(game.view(game.start()).text, original.chaptersContent['cap-01'])
  assert.equal(game.view(game.replay([0])).text, 'Fim')
  await assert.rejects(saveChapter(root, copy.id, 'cap-01', 'x'), /passagens/)
  await assert.rejects(
    updateBookMeta(root, copy.id, { ...bundle.meta, format: 'linear' }),
    /formato/,
  )
  assert.equal((await getBookOverview(root, copy.id)).passageCount, 2)
  const summary = (await listBooks(root)).find((b) => b.id === copy.id)
  assert.equal(summary.passageCount, 2)
  assert.equal(summary.format, 'interactive')
  assert.ok(summary.totalWords > 0)
  await writeFile(path.join(dir, 'narrative.ghost'), 'novo')
  assert.deepEqual(await loadBookBundle(root, id), original)
  await assert.rejects(createBook(root, { title: 'Bad', format: 'both' }))
})
test('unmarked legacy books keep their saved story and chapters', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-legacy-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const { id } = await createBook(root, { title: 'Antigo' })
  const dir = path.join(root, id)
  const { meta } = await loadBookBundle(root, id)
  delete meta.format
  await writeFile(path.join(dir, 'book.json'), JSON.stringify(meta))
  await writeFile(path.join(dir, 'narrative.ghost'), templates.classic)
  await assertNarrative(dir)
  const restored = await loadBookBundle(root, id)
  assert.equal(restored.meta.hasNarrative, true)
  assert.equal(restored.meta.chapters.length, 1)
})
test('two numbering modes preserve the actual game including calls and inventory', () => {
  const story = compile(templates.shop)
  const engine = runtime(story)
  for (const order of ['source', 'shuffle']) {
    const options = { ...defaults, order, seed: 42 }
    const edition = paperEdition(story, options)
    assert.deepEqual(edition, paperEdition(story, options))
    const queue = [[engine.start(), 1]],
      seen = new Set()
    for (const [state, n] of queue) {
      const section = edition.sections[n - 1]
      const view = engine.view(state)
      assert.equal(section.id, state.at)
      assert.equal(section.text, view.text)
      const choices = view.choices.filter((c) => c.enabled)
      assert.deepEqual(
        section.links.map((l) => l.label),
        choices.map((c) => c.label),
      )
      if (seen.has(n)) continue
      seen.add(n)
      for (const [i, l] of section.links.entries())
        queue.push([engine.choose(state, choices[i].index), l.to])
    }
    assert.equal(seen.size, edition.sections.length)
  }
})
test('numbering preserves cycles, one-time choices and excludes unreachable passages', () => {
  const { sections, unseen } = paperEdition(
    compile(':: a\n* Once -> b\n+ End -> c\n:: b\n+ Back -> a\n:: c\n@finish\n:: d\n@finish'),
  )
  assert.deepEqual(unseen, ['d'])
  assert.deepEqual(
    sections[0].links.map((l) => l.to),
    [3, 4],
  )
  assert.equal(sections[2].links[0].to, 2)
  assert.equal(sections[1].links.length, 1)
  const moved = movePassage(templates.classic, 'mala', -1)
  assert.equal(compile(moved).scenes[0].id, 'mala')
  assert.equal(movePassage(moved, 'mala', 1), templates.classic)
  assert.equal(paperEdition(compile(templates.classic)).sections[1].links[0].to, 1)
})
test('no silent truncation, roll substitution, broken routes or invalid layouts', () => {
  assert.throws(() => paperEdition(compile(templates.combat)), /dados/)
  assert.throws(() => paperEdition(compile(':: a\n+ Loop -> a')), /final/)
  assert.throws(
    () =>
      paperEdition(compile('@var x = 0\n:: a\n+ stay -> a | | x += 1\n+ end -> b\n:: b\n@finish')),
    /3.000/,
  )
  assert.throws(
    () => paperEdition(compile(templates.classic), { ...defaults, seed: -1 }),
    /inválidas/,
  )
  assert.throws(() => gamebookPdf(compile(templates.classic), '🫶', '', defaults), /fonte/)
})
test('A5 pagination handles long passages and internal PDF links', () => {
  const doc = gamebookPdf(
    compile(
      ':: a\n' +
        'Longa passagem. '.repeat(400) +
        '\n+ Ir -> b\n:: b\n+ Voltar -> a\n+ Acabar -> c\n:: c\n@finish',
    ),
    'História',
    'Autor',
    { ...defaults, separate: true },
  )
  assert.ok(doc.index[1].page > 3)
  assert.equal(doc.index.at(-1).page, doc.pages)
  const raw = doc.bytes().toString('latin1')
  assert.ok(raw.startsWith('%PDF-'))
  assert.equal(raw.match(/\/Subtype \/Link/g)?.length, 3)
  assert.equal(raw.match(/\/Type \/Page\b/g)?.length, doc.pages)
})

test('print uses the book defaults, respects zero spacing and removes blank manuscript rows', async () => {
  const { printTemplate } = await import('../src/lib/editorial/page-model.ts')
  const { resolveBookLayout } = await import('../src/lib/editorial/layout.ts')
  const { printParagraphs } = await import('../narrative/print-layout.ts')
  const { DEFAULT_BOOK_LAYOUT } = await import('../src/types/book.ts')
  const layout = resolveBookLayout()
  for (const key of [
    'fontFamily',
    'fontSize',
    'paragraphGap',
    'lineHeight',
    'firstLineIndent',
    'textAlign',
  ] as const)
    assert.equal(layout[key], DEFAULT_BOOK_LAYOUT[key])
  assert.equal(printTemplate().margin, 13.5)
  assert.equal(resolveBookLayout({ paragraphGap: 0 }).paragraphGap, 0)
  assert.equal(resolveBookLayout({ fontFamily: '../../foo' as never }).fontFamily, 'newsreader')
  assert.deepEqual(printParagraphs('A.\r\n\r\n   \n— B.\n\n'), ['A.', '— B.'])
  const prose = Array.from({ length: 80 }, (_, i) => 'Texto ' + i + '.')
  function make(separator: string, paragraphGap?: number) {
    return gamebookPdf(
      compile(':: a\n' + prose.join(separator) + '\n@finish'),
      'Prosa',
      '',
      defaults,
      { paragraphGap },
    )
  }
  assert.equal(make('\n').pages, make('\n\n\n').pages)
  assert.ok(make('\n', 0).pages < make('\n', 20).pages)
})
test('continuous pagination can start a section on a partly filled page and split the body', () => {
  const prose = Array.from({ length: 15 }, () => 'Um parágrafo curto.').join('\n\n')
  const story = compile(':: a\n' + prose + '\n+ Ler -> b\n:: b\n' + prose + '\n@finish')
  const compact = gamebookPdf(story, 'Página', '', defaults)
  const separate = gamebookPdf(story, 'Página', '', { ...defaults, separate: true })
  assert.equal(compact.index[1].page, 2)
  assert.equal(separate.index[1].page, 3)
  assert.ok(compact.pages > 2)
})
test('measured breaks discard top gaps and protect headings, decisions and their last line', async () => {
  const { paginate } = await import('../server/core/gamebook-pagination.ts')
  const blocks = [
    { height: 50, gap: 12 },
    { height: 15, gap: 4, keep: true },
    { height: 20, gap: 2, keep: true },
    { height: 20, gap: 2 },
  ]
  const pages = paginate(blocks, 100)
  assert.deepEqual(
    pages.map((page) => page.map((item) => item.top)),
    [[0], [0, 17, 39]],
  )
  assert.deepEqual(
    pages.flat().map((item) => item.row),
    blocks,
  )
})
test('every Writer font embeds regular, italic and bold glyphs and retains accented page links', async () => {
  const { printFamilies } = await import('../src/lib/editorial/layout.ts')
  const story = compile(
    ':: a\n**Ação** e *diálogo* — “Olá!”\n+ Ouvir -> b\n:: b\nÉ o fim.\n@finish',
  )
  for (const fontFamily of Object.keys(printFamilies) as (keyof typeof printFamilies)[]) {
    const pdf = gamebookPdf(story, 'A frequência das águas', 'Lia', defaults, { fontFamily })
    const bytes = pdf.bytes().toString('latin1')
    assert.equal(bytes.match(/\/FontFile2\b/g)?.length, 3, fontFamily)
    assert.equal(bytes.match(/\/Subtype \/Link/g)?.length, 1)
  }
})

test('the Writer sheet and print adapters share the six A5 frames and running titles', async () => {
  const { printTemplate, pageChrome } = await import('../src/lib/editorial/page-model.ts')
  const ctx = { bookTitle: 'Livro', chapterTitle: 'Capítulo', pageNumber: 2, pageIndex: 0 }
  for (const [id, width, hidden, footer] of [
    ['editorial-classico', 121, false, 'center'],
    ['literario-elegante', 118, true, 'center'],
    ['pocket-romance', 123, true, 'left'],
    ['moderno-nao-ficcao', 122, false, 'left'],
    ['caderno-pratico', 123, false, 'left'],
    ['ensaio-academico', 120, true, 'left'],
  ] as const) {
    const model = printTemplate(id)
    assert.equal(model.textWidthMm, width)
    assert.equal(model.textWidthMm + 2 * model.margin, model.widthMm)
    const even = pageChrome(id, ctx)
    assert.equal(even.hidden, hidden)
    assert.equal(even.footerAlign, footer)
    assert.equal(pageChrome(id, { ...ctx, isToc: true }).hidden, false)
    assert.equal(pageChrome(id, { ...ctx, hideOpeningHeader: true }).hidden, true)
    const odd = pageChrome(id, { ...ctx, pageNumber: 3, pageIndex: 1 })
    assert.equal(odd.title, ctx.chapterTitle)
    assert.equal(odd.footerAlign, footer === 'left' ? 'right' : 'center')
    assert.equal(odd.hidden, false)
  }
  assert.equal(pageChrome('literario-elegante', ctx).title, 'Livro')
  assert.equal(pageChrome('editorial-classico', ctx).folio, '— 2 —')
  assert.equal(printTemplate('constructor' as never).template, 'editorial-classico')
})

test('oversized decision groups split without losing lines or creating empty pages', async () => {
  const { paginate } = await import('../server/core/gamebook-pagination.ts')
  const rows = Array.from({ length: 10 }, (_, n) => ({
    height: 25,
    gap: 0,
    keep: n !== 0,
    newPage: n === 0 || n === 6,
  }))
  const pages = paginate(rows, 100)
  assert.deepEqual(
    pages.map((page) => page.length),
    [1, 4, 1, 4],
  )
  assert.deepEqual(
    pages.flat().map((item) => item.row),
    rows,
  )
  assert.throws(() => paginate([{ height: 101, gap: 0 }], 100), /Linha maior/)
})

test('the layout dialog and the server apply the same typography limits and editorial defaults', async () => {
  const { DOCUMENT_TYPOGRAPHY_LIMITS: limits } = await import('@ghost/docs')
  const { resolveBookLayout } = await import('../src/lib/editorial/layout.ts')
  const layout = resolveBookLayout({
    fontSize: 1,
    lineHeight: 55,
    firstLineIndent: -8,
    paragraphGap: 999,
    editorialRules: { hideOpeningHeader: true, noIndentAfterHeading: undefined },
  })
  assert.equal(layout.fontSize, limits.fontSize.min)
  assert.equal(layout.lineHeight, limits.lineHeight.max)
  assert.equal(layout.firstLineIndent, limits.firstLineIndent.min)
  assert.equal(layout.paragraphGap, limits.paragraphSpacing.max)
  assert.equal(layout.editorialRules.noIndentAfterHeading, true)
  assert.equal(layout.editorialRules.hideOpeningHeader, true)
  assert.equal(layout.editorialRules.allowParagraphSplit, false)
})
