import { listFileHistory, readFileVersion } from '@ghost/engine'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { chapterRevision } from './chapter-revision.ts'
import type { Snapshot } from '../../narrative/management.ts'

export async function readText(file: string) {
  const handle = await fs.open(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    return await handle.readFile('utf8')
  } finally {
    await handle.close()
  }
}
export async function writeText(file: string, text: string | Buffer) {
  const temp = file + '.' + randomUUID()
  await fs.writeFile(temp, text, { flag: 'wx' })
  try {
    await fs.rename(temp, file)
  } finally {
    await fs.unlink(temp).catch(() => {})
  }
}
async function folder(dir: string, create = false) {
  const target = path.join(dir, '.narrative-versions')
  if (create) await fs.mkdir(target, { recursive: true })
  const stat = await fs.lstat(target).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!stat) return
  if (!stat.isDirectory()) throw Error('Pasta de versões inválida')
  return target
}
export async function versions(dir: string): Promise<Snapshot[]> {
  const base = await folder(dir)
  if (!base) return []
  const files = (await fs.readdir(base, { withFileTypes: true })).filter(
    (f) => f.isFile() && /^[a-f0-9]{64}\.gz$/.test(f.name),
  )
  const rows = await Promise.all(
    files.map(async (f) => {
      const stat = await fs.stat(path.join(base, f.name))
      return { revision: f.name.slice(0, -3), time: stat.mtime.toISOString(), size: stat.size }
    }),
  )
  return rows.sort((a, b) => b.time.localeCompare(a.time))
}
export async function archive(dir: string, previous: { source: string; revision: string }) {
  if (!previous.source) return
  const base = await folder(dir, true)
  if (!base) throw Error('Histórico indisponível')
  await writeText(path.join(base, previous.revision + '.gz'), gzipSync(previous.source))
}
export async function historicalSource(dir: string, revision: string) {
  if (!/^[a-f0-9]{64}$/.test(revision)) throw Error('Revisão inválida')
  const base = await folder(dir)
  if (!base) throw Error('Histórico indisponível')
  const file = await fs.open(
    path.join(base, revision + '.gz'),
    fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
  )
  try {
    const source = gunzipSync(await file.readFile()).toString('utf8')
    if (chapterRevision(source) !== revision) throw Error('Versão corrompida')
    return source
  } finally {
    await file.close()
  }
}

export async function manuscriptHistory(dir: string, root: string) {
  const [backups, commits] = await Promise.allSettled([
    versions(dir),
    listFileHistory(root, path.join(dir, 'narrative.ghost')),
  ])
  return {
    versions: backups.status === 'fulfilled' ? backups.value : [],
    git: commits.status === 'fulfilled' ? commits.value : [],
    gitUnavailable: commits.status === 'rejected',
    backupsUnavailable: backups.status === 'rejected',
  }
}

export async function manuscriptAtCommit(dir: string, root: string, hash: string) {
  const source = await readFileVersion(root, path.join(dir, 'narrative.ghost'), hash)
  return { source, revision: chapterRevision(source) }
}
