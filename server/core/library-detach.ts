import {materializeCatalog} from './detach-catalog.ts'
import fs from 'node:fs/promises'
import path from 'node:path'
import { KNOWLEDGE_DIR_NAME } from './knowledge-service.ts'
import { restoreSharedResearch } from './research.ts'

function statIfPresent(file: string) {
  return fs.lstat(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error
    return undefined
  })
}

async function mergeMaterials(collection: string, volume: string) {
  const source = path.join(collection, KNOWLEDGE_DIR_NAME)
  const target = path.join(volume, KNOWLEDGE_DIR_NAME)
  if (!(await statIfPresent(source))) return
  // Check every directory in the destination too. A symlink must never redirect a copy.
  await fs.cp(source, target, {
    recursive: true,
    force: false,
    preserveTimestamps: true,
    filter: async (from, to) => {
      const stat = await fs.lstat(from)
      const current = await statIfPresent(to)
      if (!stat.isDirectory() && !stat.isFile())
        throw Error('Há um arquivo especial no acervo. A coleção foi preservada.')
      if (current && !(stat.isDirectory() && current.isDirectory()))
        throw Error(
          'Há um conflito em ' +
            path.relative(source, from) +
            '. A coleção foi preservada. Renomeie um dos arquivos antes de remover o livro.',
        )
      return true
    },
  })
}

// A same-ID collection is dissolved on detach. Prepare the replacement beside
// the original so collisions or a failed copy cannot destroy either library.
export async function restoreStandaloneVolume(collection: string, book: string, id: string) {
  const stage = await fs.mkdtemp(path.join(path.dirname(collection), '.gw-detach-'))
  const next = path.join(stage, 'volume')
  const previous = path.join(stage, 'collection')
  let published = false
  let stagedOriginal = false
  try {
    await fs.cp(book, next, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true })
    await materializeCatalog(collection,next,id,true)
    await mergeMaterials(collection, next)
    await restoreSharedResearch(collection, next, id)
    await fs.rename(collection, previous)
    stagedOriginal = true
    const history = path.join(previous, '.git')
    const newHistory = path.join(next, '.git')
    let movedHistory = false
    try {
      await fs.rename(history, newHistory)
      movedHistory = true
      await fs.rename(next, collection)
      published = true
    } catch (error) {
      if (movedHistory) await fs.rename(newHistory, history)
      await fs.rename(previous, collection)
      stagedOriginal = false
      throw error
    }
  } finally {
    // Keep recovery files if rollback itself failed.
    if (!stagedOriginal || published) await fs.rm(stage, { recursive: true, force: true })
  }
}
