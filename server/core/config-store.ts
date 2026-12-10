import fs from 'node:fs/promises'
import path from 'node:path'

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
  try {
    const raw = await fs.readFile(getConfigFilePath(projectRoot), 'utf-8')
    const parsed = JSON.parse(raw) as GwAppConfig
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export async function writeAppConfig(
  projectRoot: string,
  next: GwAppConfig,
): Promise<GwAppConfig> {
  const cleaned: GwAppConfig = {}
  if (next.booksDir?.trim()) {
    cleaned.booksDir = path.resolve(next.booksDir.trim())
  }
  if (next.defaultAuthor?.trim()) {
    cleaned.defaultAuthor = next.defaultAuthor.trim()
  }
  if (typeof next.defaultTargetWords === 'number' && next.defaultTargetWords > 0) {
    cleaned.defaultTargetWords = Math.round(next.defaultTargetWords)
  }
  if (
    next.vectorModelPreset === 'bge-m3' ||
    next.vectorModelPreset === 'multilingual-e5-base' ||
    next.vectorModelPreset === 'multilingual-e5-small'
  ) {
    cleaned.vectorModelPreset = next.vectorModelPreset
  }

  const filePath = getConfigFilePath(projectRoot)
  await fs.writeFile(filePath, JSON.stringify(cleaned, null, 2) + '\n', 'utf-8')
  return cleaned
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
