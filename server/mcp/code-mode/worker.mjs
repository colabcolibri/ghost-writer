// Trusted worker shell. Only QuickJS/WASM evaluates program text.
import { parentPort, workerData } from 'node:worker_threads'
import { once } from 'node:events'
import { newAsyncContext } from 'quickjs-emscripten'

const vm = await newAsyncContext()
vm.runtime.setMemoryLimit(16 * 1024 * 1024)
vm.runtime.setMaxStackSize(256 * 1024)
let deadline = performance.now() + 500
vm.runtime.setInterruptHandler(() => performance.now() > deadline)
try {
  const request = vm.newAsyncifiedFunction('request', async (value) => {
    if (!value || vm.typeof(value) !== 'string') throw Error('Expected JSON')
    const payload = vm.getString(value)
    if (payload.length > 12000) throw Error('Request too large')
    const started = performance.now()
    const reply = once(parentPort, 'message')
    parentPort.postMessage({ type: 'read', payload })
    const [json] = await reply
    deadline += performance.now() - started
    return vm.newString(json)
  })
  request.consume((fn) => vm.setProp(vm.global, 'request', fn))
  const source = `"use strict";
    const data = JSON.parse(${JSON.stringify(workerData.data)});
    const read = (name, args = {}) => JSON.parse(request(JSON.stringify({name, args})));
    JSON.stringify((function () {
      ${workerData.code}
    })())`
  const result = await vm.evalCodeAsync(source, 'transform.js', { type: 'global' })
  if (result.error) {
    result.error.dispose()
    throw Error('Programa inválido, interrompido ou acima dos limites.')
  }
  const output = result.value.consume((v) => (vm.typeof(v) === 'string' ? vm.getString(v) : ''))
  if (!output || output.length > workerData.maxOutput)
    throw Error('Retorne um JSON menor usando return.')
  parentPort.postMessage({ type: 'output', output })
} catch (error) {
  parentPort.postMessage({ type: 'error', message: error.message })
} finally {
  vm.dispose()
}
