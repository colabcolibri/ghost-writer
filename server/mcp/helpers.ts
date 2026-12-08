import { recordBookSnapshot } from '../core/book-history.ts'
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
  const result = await fn()
  try {
    const loc = await resolveBookLocation(booksRoot, bookId)
    const snap = await recordBookSnapshot(loc.gitRoot, commitMessage)
    return jsonResult(snap.hash ? { ...result, snapshotHash: snap.hash } : result)
  } catch {
    return jsonResult(result)
  }
}
