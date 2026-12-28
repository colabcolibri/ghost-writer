import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'

const files = await readdir('dist', { recursive: true })
for (const name of ['index.html', 'gw-logo.jpg', 'gw-mascot.jpg']) assert.ok(files.includes(name), name)
for (const file of files) {
  assert.ok(!file.split(path.sep).some(segment => ['books', 'published', '.ghost', '.git'].includes(segment)), file)
  assert.ok(!/\.(md|json|env)$/i.test(file), file)
}
assert.doesNotMatch(await readFile('dist/index.html', 'utf8'), /fonts\.(googleapis|gstatic)/)
console.log('Local distribution checked')

// Vite emits static entry dependencies as modulepreload links.
const { gzipSync } = await import('node:zlib')
const html = await readFile('dist/index.html', 'utf8')
const initial = new Set([...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map(match => match[1]))
assert.ok(initial.size, 'Missing initial JS')
let bytes = 0
for (const name of initial) bytes += gzipSync(await readFile(path.join('dist', name))).length
console.log('Initial JS (gzip bytes)', bytes)
assert.ok(bytes <= 365000, 'Initial JavaScript exceeds 365 kB gzip. Check eager imports.')
