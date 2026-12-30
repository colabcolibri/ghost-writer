import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createBook, resolveBookLocation } from '../server/core/book-service.ts'
import { createCollection, addTomeToCollection } from '../server/core/collection-service.ts'
import {
  readNarrative,
  saveNarrative,
  proposeNarrative,
  acceptProposal,
} from '../server/core/narrative.ts'
import {
  manuscriptHistory,
  manuscriptAtCommit,
  historicalSource,
} from '../server/core/narrative-history.ts'
import { chapterHistory } from '../server/core/chapter-history.ts'
import { writeStudioChapter } from '../server/core/chapter-write.ts'

async function library(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gw-editorial-git-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}
test('Writer and accepted proposals create isolated, reversible versions in the collection', async (t) => {
  const root = await library(t)
  const { id } = await createCollection(root, { title: 'Coleção' })
  const { bookId: a } = await addTomeToCollection(root, id, { title: 'A origem' })
  const { bookId: b } = await addTomeToCollection(root, id, {
    title: 'A volta',
    format: 'interactive',
  })
  const { bookDir, gitRoot } = await resolveBookLocation(root, b)
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: gitRoot, encoding: 'utf8' }).trim()
  const other = path.join((await resolveBookLocation(root, a)).bookDir, 'chapters/cap-01.md')
  await writeFile(other, 'edição externa')
  const base = await readNarrative(bookDir)
  const first = await saveNarrative(
    bookDir,
    gitRoot,
    ':: inicio\nUm texto.\n@finish\n',
    base.revision,
  )
  assert.ok(first?.snapshotHash)
  const head = git('rev-parse', 'HEAD')
  assert.equal(git('show', '--format=', '--name-only', head), 'tomes/' + b + '/narrative.ghost')
  assert.equal(await saveNarrative(bookDir, gitRoot, 'stale', base.revision), null)
  await saveNarrative(bookDir, gitRoot, first.source, first.revision)
  const proposed = await proposeNarrative(
    bookDir,
    gitRoot,
    ':: fim\nFim\n@finish',
    first.revision,
    'Outra cena',
  )
  assert.equal(git('rev-parse', 'HEAD'), head)
  const saved = await acceptProposal(bookDir, gitRoot, proposed, first.revision)
  assert.ok(saved?.snapshotHash)
  assert.equal(git('status', '--porcelain'), 'M tomes/' + a + '/chapters/cap-01.md')
  const query = { bookId: a, chapterId: 'cap-01' }
  await writeStudioChapter(root, a, query.chapterId, { content: 'Outra versão' })
  const chapter = await chapterHistory(root, query)
  assert.ok('entries' in chapter && chapter.entries?.[0].message.includes('Capítulo'))
  const history = await manuscriptHistory(bookDir, gitRoot)
  assert.equal(history.git[0].shortHash, saved.snapshotHash)
  assert.equal(history.git[1].hash, head)
  assert.equal((await manuscriptAtCommit(bookDir, gitRoot, head)).source, first.source)
  assert.equal(await historicalSource(bookDir, first.revision), first.source)
  await assert.rejects(manuscriptAtCommit(bookDir, gitRoot, git('rev-parse', 'HEAD')))
  assert.equal((await readNarrative(bookDir)).source, saved.source)
})
test('unavailable Git does not undo a successful manuscript write or remove backups', async (t) => {
  const root = await library(t)
  const { id } = await createBook(root, { title: 'Teste', format: 'interactive' })
  const dir = path.join(root, id)
  const first = await saveNarrative(dir, dir, 'primeiro', (await readNarrative(dir)).revision)
  assert.ok(first?.snapshotHash)
  await writeFile(path.join(dir, '.git/index.lock'), '')
  const next = await saveNarrative(dir, dir, 'segundo', first.revision)
  assert.ok(next?.gitWarning)
  assert.equal(await readFile(path.join(dir, 'narrative.ghost'), 'utf8'), 'segundo')
  assert.equal(await historicalSource(dir, first.revision), 'primeiro')
})
