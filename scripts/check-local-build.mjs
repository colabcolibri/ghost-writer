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
