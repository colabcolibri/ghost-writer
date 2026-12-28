import { Worker } from 'node:worker_threads'
import { once } from 'node:events'

export const maxOutput = 8000
let running = 0

// Host permissions remain outside the isolate. A single worker handles one invocation.
export async function transform(
  code: string,
  data: unknown,
  signal: AbortSignal,
  read: (payload: unknown, signal: AbortSignal) => Promise<unknown>,
) {
  signal.throwIfAborted()
  if (running >= 3) throw Error('Processadores ocupados. Tente novamente em instantes.')
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
    workerData: { code, data: JSON.stringify(data), maxOutput },
    env: {},
    execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: 64, stackSizeMb: 2 },
  })
  running++
  try {
    const failure = new AbortController()
    worker.once('error', (error) => failure.abort(error))
    worker.once('exit', () => failure.abort(Error('Processador encerrado.')))
    const stopped = AbortSignal.any([signal, failure.signal, AbortSignal.timeout(6000)])
    for (;;) {
      const [msg] = await once(worker, 'message', { signal: stopped })
      if (msg.type === 'output') return JSON.parse(msg.output)
      if (msg.type !== 'read') throw Error(msg.message || 'Programa interrompido.')
      const result = await read(JSON.parse(msg.payload), stopped)
      stopped.throwIfAborted()
      worker.postMessage(JSON.stringify(result))
    }
  } finally {
    try {
      await worker.terminate()
    } finally {
      running--
    }
  }
}
