import path from 'node:path'
import { recordBookSnapshot, withWriteLock } from '@ghost/engine'

export type GitReceipt = { snapshotHash?: string; gitWarning?: string }
type Location = { gitRoot: string; bookDir: string }

// Caller holds the workspace lock across validation, write and commit. A Git
// failure must not make a successful disk write look like a rejected edit.
export async function commitEdit(
  loc: Location,
  message: string,
  files: string[],
): Promise<GitReceipt> {
  try {
    const { hash } = await recordBookSnapshot(
      loc.gitRoot,
      message + ' · ' + path.basename(loc.bookDir),
      {
        files: files.map((file) => path.resolve(loc.bookDir, file)),
      },
    )
    return hash ? { snapshotHash: hash } : {}
  } catch (error) {
    console.warn(
      '[writer:git] Unable to record saved edit',
      error instanceof Error ? error.name : 'Git',
    )
    return {
      gitWarning:
        'Arquivo salvo no disco, mas o Git não conseguiu registrar a versão. Confira o histórico antes de continuar.',
    }
  }
}

export function studioWrite<T>(
  loc: Location,
  message: string,
  files: string[],
  write: () => Promise<T>,
) {
  return withWriteLock('book:' + loc.gitRoot, async () => {
    const result = await write()
    const receipt = result === null ? {} : await commitEdit(loc, message, files)
    return { result, receipt }
  })
}
