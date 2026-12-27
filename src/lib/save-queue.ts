export type SaveState = 'saved' | 'saving' | 'error'
type Write = () => Promise<void>

// One queue per studio. A failed resource remains dirty until it succeeds or is superseded.
export function createSaveQueue(report: (state: SaveState) => void, delay = 700, maxDelay = 5000) {
  const waiting = new Map<string, { timer: ReturnType<typeof setTimeout>, write: Write, deadline: number }>()
  const failures = new Map<string, Write>()
  const pending = new Map<string, Promise<void>>()
  let tail = Promise.resolve()
  let revision = 0

  const dirty = () => pending.size > 0 || failures.size > 0 || waiting.size > 0
  const notify = () => report(failures.size ? 'error' : dirty() ? 'saving' : 'saved')
  function enqueue(key: string, write: Write) {
    revision++
    failures.delete(key)
    const task = tail.then(async () => {
      try {
        await write()
        failures.delete(key)
      } catch {
        failures.set(key, write)
      } finally {
        if (pending.get(key) === task) {
          pending.delete(key)
        }
        notify()
      }
    })
    pending.set(key, task)
    tail = task
    notify()
    return task
  }
  function schedule(key: string, write: Write) {
    revision++
    const prior = waiting.get(key)
    if (prior) clearTimeout(prior.timer)
    failures.delete(key)
    const deadline = prior?.deadline ?? Date.now() + maxDelay
    const timer = setTimeout(() => {
      waiting.delete(key)
      void enqueue(key, write)
    }, Math.max(0, Math.min(delay, deadline - Date.now())))
    waiting.set(key, { timer, write, deadline })
    notify()
  }
  async function flush() {
    do {
      for (const [key, job] of waiting) {
        clearTimeout(job.timer)
        waiting.delete(key)
        void enqueue(key, job.write)
      }
      await tail
    } while (waiting.size || pending.size)
    return !failures.size
  }
  function retry() {
    for (const [key, write] of failures) {
      if (!pending.has(key) && !waiting.has(key)) void enqueue(key, write)
    }
    return flush()
  }
  return { enqueue, schedule, flush, retry, dirty, revision: () => revision }
}
