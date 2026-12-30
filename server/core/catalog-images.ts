import { constants } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { Entry } from './catalog-storage.ts'

async function reference(dir: string, name: string, create = false) {
  const parts = ['referencias', 'imagens', ...name.split('/')]
  if (parts.some((part) => !part || part === '.' || part === '..' || part.includes('\\')))
    throw Error('Caminho de referência inválido.')
  const file = parts.pop()!
  for (const part of parts) {
    dir = path.join(dir, part)
    if (create)
      await fs.mkdir(dir).catch((e) => {
        if (e.code !== 'EEXIST') throw e
      })
    const info = await fs.lstat(dir).catch((e) => {
      if (e.code !== 'ENOENT') throw e
    })
    if (!info) return
    if (!info.isDirectory()) throw Error('Pasta de referência inválida.')
  }
  const location = path.join(dir, file)
  const info = await fs.lstat(location).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (info && !info.isFile()) throw Error('Arquivo de referência inválido.')
  return { location, exists: !!info }
}

// Preserve originals. Only dissolution also carries over unassigned reference images.
export async function copyCatalogImages(
  from: string,
  to: string,
  items: Entry[],
  priority: 'source' | 'destination' = 'source',
  additionalFiles: string[] = [],
) {
  const names = new Set(
    items.flatMap((c) => [
      c.avatarImage,
      ...(Array.isArray(c.referenceImages) ? c.referenceImages : []),
    ]),
  )
  for (const name of additionalFiles) names.add(name)
  const created: string[] = []
  const rollback = async () => {
    for (const file of created) await fs.unlink(file).catch(() => {})
  }
  // The card follows its original file when moving across scopes. An editor
  // picking an existing destination image uses that scope's version instead.
  const renamed = new Map<string, string>()
  try {
    for (const name of names) {
      if (typeof name !== 'string' || !name) continue
      if (priority === 'destination' && (await reference(to, name))?.exists) continue
      const src = await reference(from, name)
      if (!src?.exists) continue
      const ext = path.posix.extname(name)
      const base = name.slice(0, name.length - ext.length)
      for (let i = 1; ; i++) {
        const candidate: string = i === 1 ? name : base + '-' + i + ext
        if (candidate !== name && names.has(candidate)) continue
        const dest = await reference(to, candidate, true)
        if (!dest) throw Error('Não foi possível copiar a imagem.')
        if (dest.exists) {
          if (!(await fs.readFile(src.location)).equals(await fs.readFile(dest.location))) continue
        } else {
          await fs.copyFile(src.location, dest.location, constants.COPYFILE_EXCL)
          created.push(dest.location)
        }
        if (candidate !== name) renamed.set(name, candidate)
        break
      }
    }
    const rename = (value: unknown) =>
      typeof value === 'string' ? (renamed.get(value) ?? value) : value
    if (renamed.size)
      for (const item of items) {
        if (item.avatarImage) item.avatarImage = rename(item.avatarImage)
        if (Array.isArray(item.referenceImages))
          item.referenceImages = item.referenceImages.map(rename)
      }
    return rollback
  } catch (e) {
    await rollback()
    throw e
  }
}
