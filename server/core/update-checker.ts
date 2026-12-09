import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const CACHE_TTL_MS = 30 * 60 * 1000 // 30 minutes
const DEFAULT_REPO = 'colabcolibri/ghost-writer'

export interface UpdateCommitSummary {
  sha: string
  message: string
  date?: string
}

export interface UpdateCheckResult {
  status: 'up_to_date' | 'update_available' | 'ahead' | 'offline'
  appVersion: string
  branch: string
  localSha?: string
  localShortSha?: string
  remoteSha?: string
  remoteShortSha?: string
  behindBy: number
  aheadBy: number
  latestCommits: UpdateCommitSummary[]
  repoUrl: string
  checkedAt: string
}

let cachedResult: { expiresAt: number; data: UpdateCheckResult } | null = null

async function runGit(projectRoot: string, args: string[]): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('git', args, {
      cwd: projectRoot,
      timeout: 8000,
    })
    return stdout.trim()
  } catch {
    return null
  }
}

function parseGithubSlug(remoteUrl: string | null): string {
  if (!remoteUrl) return DEFAULT_REPO
  const httpsMatch = remoteUrl.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i)
  return httpsMatch ? httpsMatch[1] : DEFAULT_REPO
}

async function readAppVersion(projectRoot: string): Promise<string> {
  try {
    const raw = await fs.readFile(path.join(projectRoot, 'package.json'), 'utf-8')
    const parsed = JSON.parse(raw) as { version?: string }
    return parsed.version || '0.1.0'
  } catch {
    return '0.1.0'
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5000): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ghost-writer-studio',
      },
      signal: controller.signal,
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function checkForUpdates(
  projectRoot: string,
  force = false,
): Promise<UpdateCheckResult> {
  if (!force && cachedResult && cachedResult.expiresAt > Date.now()) {
    return cachedResult.data
  }

  const [appVersion, localSha, branchRaw, remoteUrl] = await Promise.all([
    readAppVersion(projectRoot),
    runGit(projectRoot, ['rev-parse', 'HEAD']),
    runGit(projectRoot, ['rev-parse', '--abbrev-ref', 'HEAD']),
    runGit(projectRoot, ['remote', 'get-url', 'origin']),
  ])

  const branch = branchRaw && branchRaw !== 'HEAD' ? branchRaw : 'main'
  const slug = parseGithubSlug(remoteUrl)
  const repoUrl = `https://github.com/${slug}`
  const checkedAt = new Date().toISOString()

  const base: UpdateCheckResult = {
    status: 'offline',
    appVersion,
    branch,
    localSha: localSha || undefined,
    localShortSha: localSha ? localSha.slice(0, 7) : undefined,
    behindBy: 0,
    aheadBy: 0,
    latestCommits: [],
    repoUrl,
    checkedAt,
  }

  const headCommit = await fetchJsonWithTimeout<{
    sha?: string
    commit?: { message?: string; committer?: { date?: string } }
  }>(`https://api.github.com/repos/${slug}/commits/${encodeURIComponent(branch)}`)

  if (!headCommit?.sha) {
    cachedResult = { expiresAt: Date.now() + 5 * 60 * 1000, data: base }
    return base
  }

  const remoteSha = headCommit.sha
  const remoteShortSha = remoteSha.slice(0, 7)

  if (!localSha) {
    const data: UpdateCheckResult = {
      ...base,
      status: 'up_to_date',
      remoteSha,
      remoteShortSha,
    }
    cachedResult = { expiresAt: Date.now() + CACHE_TTL_MS, data }
    return data
  }

  if (localSha === remoteSha) {
    const data: UpdateCheckResult = {
      ...base,
      status: 'up_to_date',
      remoteSha,
      remoteShortSha,
    }
    cachedResult = { expiresAt: Date.now() + CACHE_TTL_MS, data }
    return data
  }

  const compare = await fetchJsonWithTimeout<{
    status?: string
    ahead_by?: number
    behind_by?: number
    commits?: Array<{
      sha?: string
      commit?: { message?: string; committer?: { date?: string } }
    }>
  }>(
    `https://api.github.com/repos/${slug}/compare/${encodeURIComponent(localSha)}...${encodeURIComponent(remoteSha)}`,
  )

  if (!compare) {
    // Local commit isn't pushed yet or compare failed — check conservatively
    const data: UpdateCheckResult = {
      ...base,
      status: 'ahead',
      remoteSha,
      remoteShortSha,
    }
    cachedResult = { expiresAt: Date.now() + CACHE_TTL_MS, data }
    return data
  }

  // In GitHub compare(base=local...head=remote):
  // - ahead_by = commits on remote that local does NOT have (i.e. local is behind!)
  // - behind_by = commits on local that remote does NOT have (i.e. local is ahead!)
  const behindBy = compare.ahead_by ?? 0
  const aheadBy = compare.behind_by ?? 0
  const latestCommits: UpdateCommitSummary[] = (compare.commits || [])
    .slice(-5)
    .reverse()
    .map((c) => ({
      sha: (c.sha || '').slice(0, 7),
      message: (c.commit?.message || '').split('\n')[0].trim(),
      date: c.commit?.committer?.date,
    }))
    .filter((c) => Boolean(c.message))

  const status: UpdateCheckResult['status'] =
    behindBy > 0 ? 'update_available' : aheadBy > 0 ? 'ahead' : 'up_to_date'

  const data: UpdateCheckResult = {
    ...base,
    status,
    remoteSha,
    remoteShortSha,
    behindBy,
    aheadBy,
    latestCommits,
  }
  cachedResult = { expiresAt: Date.now() + CACHE_TTL_MS, data }
  return data
}

export async function applyGitPullUpdate(projectRoot: string): Promise<{
  ok: boolean
  output: string
  needsRestart: boolean
}> {
  const branchRaw = await runGit(projectRoot, ['rev-parse', '--abbrev-ref', 'HEAD'])
  const branch = branchRaw && branchRaw !== 'HEAD' ? branchRaw : 'main'
  try {
    const { stdout, stderr } = await execFileAsync(
      'git',
      ['pull', '--ff-only', 'origin', branch],
      { cwd: projectRoot, timeout: 25_000 },
    )
    cachedResult = null
    return {
      ok: true,
      output: [stdout, stderr].filter(Boolean).join('\n').trim() || 'Atualizado com sucesso.',
      needsRestart: true,
    }
  } catch (err) {
    const e = err as { stderr?: string; stdout?: string; message?: string }
    return {
      ok: false,
      output:
        (e.stderr || e.stdout || e.message || 'Falha ao atualizar via git pull --ff-only.').trim(),
      needsRestart: false,
    }
  }
}
