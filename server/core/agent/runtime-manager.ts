import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { AgentProviderId } from './types.ts'

const execFileAsync = promisify(execFile)

const EXTRA_SYSTEM_BIN_DIRS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  path.join(os.homedir(), '.local', 'bin'),
  path.join(os.homedir(), '.npm-global', 'bin'),
]

export function getGwHomeDir(): string {
  return path.join(os.homedir(), '.gw')
}

export function getManagedRuntimeDir(providerId: AgentProviderId): string {
  return path.join(getGwHomeDir(), 'runtimes', providerId)
}

export function getIsolatedProfileDir(providerId: AgentProviderId): string {
  return path.join(getGwHomeDir(), 'profiles', providerId)
}

export async function ensureIsolatedProfileDir(providerId: AgentProviderId): Promise<string> {
  const dir = getIsolatedProfileDir(providerId)
  await fs.mkdir(dir, { recursive: true })
  return dir
}

export async function clearIsolatedProfileDir(providerId: AgentProviderId): Promise<void> {
  const dir = getIsolatedProfileDir(providerId)
  await fs.rm(dir, { recursive: true, force: true })
}

export function getManagedBinPath(providerId: AgentProviderId, binName: string): string {
  const suffix = process.platform === 'win32' ? '.cmd' : ''
  return path.join(getManagedRuntimeDir(providerId), 'node_modules', '.bin', `${binName}${suffix}`)
}

async function isExecutable(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath, fs.constants.X_OK)
    return true
  } catch {
    return false
  }
}

export async function resolveProviderBinary(
  providerId: AgentProviderId,
  binName: string,
): Promise<{ path: string; source: 'managed' | 'system' } | null> {
  // 1. Prefer GW-managed isolated runtime first
  const managed = getManagedBinPath(providerId, binName)
  if (await isExecutable(managed)) {
    return { path: managed, source: 'managed' }
  }

  // 2. Fallback to system-installed binary
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which'
    const { stdout } = await execFileAsync(cmd, [binName], { timeout: 3000 })
    const found = stdout.trim().split('\n')[0]?.trim()
    if (found && (await isExecutable(found))) {
      return { path: found, source: 'system' }
    }
  } catch {
    // Check common macOS/Linux user bin dirs when PATH is minimal
  }

  for (const dir of EXTRA_SYSTEM_BIN_DIRS) {
    const candidate = path.join(dir, binName)
    if (await isExecutable(candidate)) {
      return { path: candidate, source: 'system' }
    }
  }

  return null
}

export async function installManagedRuntime(
  providerId: AgentProviderId,
  npmPackage: string,
): Promise<string> {
  const dir = getManagedRuntimeDir(providerId)
  await fs.mkdir(dir, { recursive: true })

  const pkgJsonPath = path.join(dir, 'package.json')
  try {
    await fs.access(pkgJsonPath)
  } catch {
    await fs.writeFile(
      pkgJsonPath,
      JSON.stringify({ name: `gw-runtime-${providerId}`, private: true }, null, 2) + '\n',
      'utf-8',
    )
  }

  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  await execFileAsync(
    npmBin,
    ['install', '--no-audit', '--no-fund', '--silent', npmPackage],
    {
      cwd: dir,
      timeout: 180_000,
      maxBuffer: 8 * 1024 * 1024,
    },
  )

  return dir
}

/**
 * Generates an isolated MCP configuration file inside ~/.gw/mcp-config.json
 * pointing directly to the running Ghost Writer MCP endpoint.
 */
export async function ensureManagedMcpConfig(mcpUrl: string): Promise<string> {
  const gwHome = getGwHomeDir()
  await fs.mkdir(gwHome, { recursive: true })
  const configPath = path.join(gwHome, 'mcp-config.json')
  const payload = {
    mcpServers: {
      'ghost-writer': {
        type: 'http',
        url: mcpUrl,
      },
    },
  }
  await fs.writeFile(configPath, JSON.stringify(payload, null, 2) + '\n', 'utf-8')
  return configPath
}
