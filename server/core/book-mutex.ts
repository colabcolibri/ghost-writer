/**
 * Lightweight in-memory FIFO mutex keyed by resource (e.g. book gitRoot).
 * Ensures concurrent subagent writes and internal `.git` snapshots for the same book
 * execute sequentially without overwriting each other or hitting `.git/index.lock`.
 */
const lockChains = new Map<string, Promise<void>>()

export async function withBookWriteLock<T>(
  lockKey: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = lockChains.get(lockKey) ?? Promise.resolve()
  let releaseCurrent!: () => void
  const currentDone = new Promise<void>((resolve) => {
    releaseCurrent = resolve
  })
  const tail = prev.then(() => currentDone)
  lockChains.set(lockKey, tail)

  await prev
  try {
    return await fn()
  } finally {
    releaseCurrent()
    if (lockChains.get(lockKey) === tail) {
      lockChains.delete(lockKey)
    }
  }
}
