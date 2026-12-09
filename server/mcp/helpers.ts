import { recordBookSnapshot } from '../core/book-history.ts'
import { withBookWriteLock } from '../core/book-mutex.ts'
import { resolveBookLocation } from '../core/book-service.ts'

export function jsonResult(payload: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  }
}

export function errorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: message,
      },
    ],
  }
}

/**
 * Executes a book mutation and automatically records a snapshot commit inside
 * that book's isolated internal `.git` repository so every agent change is reversible.
 */
export async function withBookSnapshot<T extends Record<string, unknown>>(
  booksRoot: string,
  bookId: string,
  commitMessage: string,
  fn: () => Promise<T>,
) {
  let lockKey = `book:${bookId}`
  let gitRoot: string | null = null
  try {
    const loc = await resolveBookLocation(booksRoot, bookId)
    gitRoot = loc.gitRoot
    lockKey = `book:${loc.gitRoot}`
  } catch {
    // fallback to bookId lock if book does not exist yet
  }

  return withBookWriteLock(lockKey, async () => {
    const result = await fn()
    try {
      const targetGitRoot = gitRoot || (await resolveBookLocation(booksRoot, bookId)).gitRoot
      const snap = await recordBookSnapshot(targetGitRoot, commitMessage)
      return jsonResult(snap.hash ? { ...result, snapshotHash: snap.hash } : result)
    } catch {
      return jsonResult(result)
    }
  })
}
