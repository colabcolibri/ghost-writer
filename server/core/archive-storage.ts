import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
export type Kind = 'trash' | 'backup' | 'chapter'
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
export async function folder(root: string) {
  const dir = path.join(root, '.gw-recovery')
  await fs.mkdir(dir, { recursive: true, mode: 0o700 })
  if (!(await fs.lstat(dir)).isDirectory()) throw Error('Invalid recovery directory')
  return dir
}
export async function json(file: string) {
  if (!(await fs.lstat(file)).isFile()) throw Error('Invalid manifest')
  return JSON.parse(await fs.readFile(file, 'utf8'))
}
export async function copy(from: string, to: string) {
  await fs.cp(from, to, {
    recursive: true,
    force: false,
    errorOnExist: true,
    filter: async (file) => {
      if (
        [
          '.git',
          '.gw-recovery',
          '.gw-proposals',
          '.agents',
          '.env',
          '.mcp.json',
          '.claude',
          '.gemini',
          '.codex',
        ].includes(path.basename(file))
      )
        return false
      const stat = await fs.lstat(file)
      if (!stat.isFile() && !stat.isDirectory()) throw Error('Unsupported file in book')
      return true
    },
  })
}
export async function entry(base: string, id: string) {
  if (!uuid.test(id)) throw Error('Invalid recovery id')
  const dir = path.join(base, id)
  if (!(await fs.lstat(dir)).isDirectory() || !(await fs.lstat(path.join(dir, 'data'))).isDirectory())
    throw Error('Invalid entry')
  const { kind, title, createdAt } = await json(path.join(dir, 'info.json'))
  if (
    !['trash', 'backup', 'chapter'].includes(kind) ||
    typeof title !== 'string' ||
    typeof createdAt !== 'string'
  )
    throw Error('Invalid record')
  return { id, kind, title, createdAt }
}

export async function snapshot(root: string, src: string, title: string, kind: 'backup' | 'chapter') {
  const dir = path.join(await folder(root), randomUUID())
  await fs.mkdir(dir)
  try {
    await copy(src, path.join(dir, 'data'))
    const info = { kind, title, createdAt: new Date().toISOString() }
    await fs.writeFile(path.join(dir, 'info.json'), JSON.stringify(info), { flag: 'wx' })
  } catch (error) {
    await fs.rm(dir, { recursive: true, force: true })
    throw error
  }
}
