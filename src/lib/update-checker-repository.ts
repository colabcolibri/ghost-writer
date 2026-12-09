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

export interface UpdateApplyResult {
  ok: boolean
  output: string
  needsRestart: boolean
}

export const updateCheckerRepository = {
  async check(force = false): Promise<UpdateCheckResult> {
    const url = force ? '/api/system/update-check?force=1' : '/api/system/update-check'
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as UpdateCheckResult
  },

  async applyUpdate(): Promise<UpdateApplyResult> {
    const res = await fetch('/api/system/update-apply', { method: 'POST' })
    const data = (await res.json()) as UpdateApplyResult
    if (!res.ok) {
      throw new Error(data.output || `HTTP ${res.status}`)
    }
    return data
  },
}
