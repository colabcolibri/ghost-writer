import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { withBookWriteLock } from './book-mutex.ts'

const execFileAsync = promisify(execFile)

export interface BookHistoryEntry {
  hash: string
  shortHash: string
  date: string
  message: string
}

async function runGit(bookDir: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd: bookDir,
    maxBuffer: 4 * 1024 * 1024,
  })
  return stdout.trim()
}

export async function ensureBookGitRepo(bookDir: string): Promise<void> {
  const gitDir = path.join(bookDir, '.git')
  let exists = false
  try {
    const stat = await fs.stat(gitDir)
    exists = stat.isDirectory()
  } catch {
    exists = false
  }

  if (!exists) {
    await runGit(bookDir, ['init', '-b', 'main'])
    await runGit(bookDir, ['config', 'user.name', 'Ghost Writer'])
    await runGit(bookDir, ['config', 'user.email', 'gw@local'])
    const ignorePath = path.join(bookDir, '.gitignore')
    try {
      await fs.access(ignorePath)
    } catch {
      await fs.writeFile(ignorePath, '.tmp-*\n.DS_Store\n', 'utf-8')
    }
    await runGit(bookDir, ['add', '-A'])
    const status = await runGit(bookDir, ['status', '--porcelain'])
    if (status) {
      await runGit(bookDir, ['commit', '-m', 'init: initial book snapshot'])
    }
  }
}

export async function recordBookSnapshot(
  bookDir: string,
  message: string,
): Promise<{ committed: boolean; hash?: string }> {
  const gitKey = `git:${path.resolve(bookDir)}`
  return withBookWriteLock(gitKey, async () => {
    await ensureBookGitRepo(bookDir)
    await runGit(bookDir, ['add', '-A'])
    const status = await runGit(bookDir, ['status', '--porcelain'])
    if (!status) {
      return { committed: false }
    }
    const cleanMsg = message.replace(/\s+/g, ' ').trim().slice(0, 140) || 'snapshot'
    await runGit(bookDir, ['commit', '-m', cleanMsg])
    const hash = await runGit(bookDir, ['rev-parse', '--short', 'HEAD'])
    return { committed: true, hash }
  })
}

export async function listBookHistory(bookDir: string, limit = 25): Promise<BookHistoryEntry[]> {
  await ensureBookGitRepo(bookDir)
  const safeLimit = Math.max(1, Math.min(100, Math.round(limit)))
  try {
    const raw = await runGit(bookDir, [
      'log',
      `-n`,
      String(safeLimit),
      '--pretty=format:%H%x1f%h%x1f%cI%x1f%s',
    ])
    if (!raw) return []
    return raw.split('\n').map((line) => {
      const [hash, shortHash, date, message] = line.split('\x1f')
      return { hash, shortHash, date, message }
    })
  } catch {
    return []
  }
}

export async function getBookWorkingChanges(
  bookDir: string,
): Promise<{ dirtyCount: number; diff: string }> {
  await ensureBookGitRepo(bookDir)
  const status = await runGit(bookDir, ['status', '--porcelain'])
  if (!status) return { dirtyCount: 0, diff: '' }
  const dirtyCount = status.split('\n').filter(Boolean).length
  let diff = ''
  try {
    diff = await runGit(bookDir, ['diff', 'HEAD'])
  } catch {
    diff = await runGit(bookDir, ['diff']).catch(() => '')
  }
  return { dirtyCount, diff }
}

export async function diffBookHistory(
  bookDir: string,
  fromRef: string,
  toRef?: string,
  filePath?: string,
): Promise<string> {
  await ensureBookGitRepo(bookDir)
  const cleanFrom = fromRef.replace(/[^a-zA-Z0-9_~^.-]/g, '')
  if (!cleanFrom) throw new Error('Referência de commit inválida.')
  if (toRef === '__commit__') {
    const args = ['show', '--patch', '--format=', cleanFrom]
    if (filePath?.trim()) {
      args.push('--', filePath.trim())
    }
    return runGit(bookDir, args)
  }
  const args = ['diff', cleanFrom]
  if (toRef?.trim()) {
    args.push(toRef.replace(/[^a-zA-Z0-9_~^.-]/g, ''))
  }
  if (filePath?.trim()) {
    args.push('--', filePath.trim())
  }
  return runGit(bookDir, args)
}

export async function restoreBookSnapshot(
  bookDir: string,
  ref: string,
  filePath?: string,
): Promise<{ safetyHash?: string; restoredHash?: string; target: string }> {
  await ensureBookGitRepo(bookDir)
  const cleanRef = ref.replace(/[^a-zA-Z0-9_~^.-]/g, '')
  if (!cleanRef) throw new Error('Referência de commit inválida.')

  // Always save current state first so rollback itself is reversible
  const safety = await recordBookSnapshot(bookDir, `safety: snapshot before restoring ${cleanRef}`)

  if (filePath?.trim()) {
    const cleanFile = filePath.trim().replace(/^\/+/, '')
    await runGit(bookDir, ['checkout', cleanRef, '--', cleanFile])
    const restored = await recordBookSnapshot(bookDir, `restore: ${cleanFile} -> ${cleanRef}`)
    return {
      safetyHash: safety.hash,
      restoredHash: restored.hash,
      target: cleanFile,
    }
  }

  await runGit(bookDir, ['checkout', cleanRef, '--', '.'])
  const restored = await recordBookSnapshot(bookDir, `restore: full book -> ${cleanRef}`)
  return {
    safetyHash: safety.hash,
    restoredHash: restored.hash,
    target: 'all',
  }
}
