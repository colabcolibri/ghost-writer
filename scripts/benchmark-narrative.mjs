// Run with Node's native TypeScript support. Timings are in milliseconds.
import { compile, inspectRoutes, runtime, storyTree } from '../narrative/index.ts'
import { performance } from 'node:perf_hooks'
const source = Array.from(
  { length: 2000 },
  (_, i) =>
    ':: p' +
    i +
    ' | Cena ' +
    i +
    '\n' +
    'Texto de teste. '.repeat(60) +
    '\n' +
    (i === 1999 ? '@finish' : '+ Continuar -> p' + (i + 1)),
).join('\n')
const t = performance.now()
const book = compile(source)
const t1 = performance.now()
const engine = runtime(book)
const mem = process.memoryUsage().heapUsed
const report = inspectRoutes(book)
const t2 = performance.now()
const tree = storyTree(book, report.edges)
const t3 = performance.now()
const usage = process.memoryUsage().heapUsed - mem
const path = report.routes.p1999
const state = engine.replay(path)
const t4 = performance.now()
const current = engine.replay(path.slice(0, -1))
const t5 = performance.now()
for (let i = 0; i < 1000; i++) engine.choose(current, 0)
console.log(
  JSON.stringify({
    version: process.version,
    size: source.length,
    states: report.states,
    parents: tree.parent.size,
    end: state.at,
    compile: t1 - t,
    audit: t2 - t1,
    tree: t3 - t2,
    heapDeltaBytes: usage,
    replay: t4 - t3,
    choice: (performance.now() - t5) / 1000,
    routeBytes: Buffer.byteLength(JSON.stringify({ seed: 1, path })),
  }),
)
