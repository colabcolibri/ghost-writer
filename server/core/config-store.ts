import fs from 'node:fs/promises'
import path from 'node:path'
import { readEngineConfig, writeEngineConfig } from '@ghost/engine'

export interface GwAppConfig {
  booksDir?: string
  defaultAuthor?: string
  defaultTargetWords?: number
  vectorModelPreset?: 'bge-m3' | 'multilingual-e5-base' | 'multilingual-e5-small'
}

const CONFIG_FILENAME = '.gw-config.json'

export function getConfigFilePath(projectRoot: string): string {
  return path.join(path.resolve(projectRoot), CONFIG_FILENAME)
}

export function getDefaultBooksRoot(projectRoot: string): string {
  return path.resolve(projectRoot, 'books')
}

export async function readAppConfig(projectRoot: string): Promise<GwAppConfig> {
  let appCfg: GwAppConfig = {}
  try {
    const raw = await fs.readFile(getConfigFilePath(projectRoot), 'utf-8')
    const parsed = JSON.parse(raw) as GwAppConfig
    if (parsed && typeof parsed === 'object') appCfg = parsed
  } catch {
    appCfg = {}
  }

  const engineCfg = await readEngineConfig(projectRoot).catch(
    () => ({} as { vectorModelPreset?: GwAppConfig['vectorModelPreset'] }),
  )
  return {
    ...appCfg,
    vectorModelPreset: engineCfg.vectorModelPreset ?? appCfg.vectorModelPreset,
  }
}

export async function writeAppConfig(
  projectRoot: string,
  next: GwAppConfig,
): Promise<GwAppConfig> {
  const cleanedApp: Omit<GwAppConfig, 'vectorModelPreset'> = {}
  if (next.booksDir?.trim()) {
    cleanedApp.booksDir = path.resolve(next.booksDir.trim())
  }
  if (next.defaultAuthor?.trim()) {
    cleanedApp.defaultAuthor = next.defaultAuthor.trim()
  }
  if (typeof next.defaultTargetWords === 'number' && next.defaultTargetWords > 0) {
    cleanedApp.defaultTargetWords = Math.round(next.defaultTargetWords)
  }

  let vectorModelPreset: GwAppConfig['vectorModelPreset']
  if (
    next.vectorModelPreset === 'bge-m3' ||
    next.vectorModelPreset === 'multilingual-e5-base' ||
    next.vectorModelPreset === 'multilingual-e5-small'
  ) {
    vectorModelPreset = next.vectorModelPreset
    await writeEngineConfig({ vectorModelPreset }, projectRoot)
  }

  const filePath = getConfigFilePath(projectRoot)
  await fs.writeFile(filePath, JSON.stringify(cleanedApp, null, 2) + '\n', 'utf-8')
  const engineCfg = await readEngineConfig(projectRoot).catch(
    () => ({} as { vectorModelPreset?: GwAppConfig['vectorModelPreset'] }),
  )
  return {
    ...cleanedApp,
    vectorModelPreset: vectorModelPreset ?? engineCfg.vectorModelPreset,
  }
}

export async function resolveEffectiveBooksRoot(projectRoot: string): Promise<string> {
  const envDir = process.env.GW_BOOKS_DIR?.trim()
  if (envDir) return path.resolve(envDir)

  const config = await readAppConfig(projectRoot)
  if (config.booksDir?.trim()) {
    return path.resolve(config.booksDir.trim())
  }
  return getDefaultBooksRoot(projectRoot)
}
