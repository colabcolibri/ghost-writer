import { archive, readText, writeText } from './narrative-history.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { withWriteLock } from '@ghost/engine'
import { chapterRevision } from './chapter-revision.ts'

export async function readNarrative(dir: string) {
  const source = await readText(path.join(dir, 'narrative.ghost')).catch((error) => {
    if (error.code === 'ENOENT') return ''
    throw error
  })
  return { source, revision: chapterRevision(source) }
}
export async function saveNarrative(dir: string, root: string, source: string, revision: string) {
  return withWriteLock('book:' + root, () => saveNarrativeLocked(dir, source, revision, 'writer'))
}

// The caller owns the book lock through the write and any agent snapshot.
export async function saveNarrativeLocked(
  dir: string,
  source: string,
  revision: string,
  actor: 'writer' | 'agent',
) {
  const current = await readNarrative(dir)
  if (actor === 'agent' && (await proposalFor(dir)))
    throw Error('Revise a proposta pendente no Writer antes de salvar.')
  if (current.source === source && actor === 'writer') return current
  if (current.revision !== revision) return null
  await archive(dir, current)
  await writeText(path.join(dir, 'narrative.ghost'), source)
  return { source, revision: chapterRevision(source) }
}

// A proposal is never copied to narrative.ghost without a separate Writer save.
export async function proposeNarrative(
  dir: string,
  root: string,
  source: string,
  revision: string,
  summary: string,
) {
  return withWriteLock('book:' + root, async () => {
    const current = await readNarrative(dir)
    if (current.revision !== revision) throw Error('revision_conflict')
    const proposal = { source, revision, summary, id: randomUUID() }
    await fs.writeFile(path.join(dir, 'narrative.proposal.json'), JSON.stringify(proposal), {
      flag: 'wx',
    })
    return proposal.id
  })
}
export async function proposalFor(dir: string) {
  const handle = await fs
    .open(
      path.join(dir, 'narrative.proposal.json'),
      fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
    )
    .catch((e) => {
      if (e.code !== 'ENOENT') throw e
    })
  if (!handle) return null
  try {
    return JSON.parse(await handle.readFile('utf8'))
  } finally {
    await handle.close()
  }
}
export async function dismissProposal(dir: string, root: string, id: string) {
  return withWriteLock('book:' + root, async () => {
    if (!id || (await proposalFor(dir))?.id !== id) return false
    await fs.unlink(path.join(dir, 'narrative.proposal.json'))
    return true
  })
}
