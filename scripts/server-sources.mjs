import fs from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'

// Node executes TS directly. Include the shared modules used by the API, MCP
// and reader without shipping the whole browser source tree.
export async function serverSources(root) {
  const sources = new Set()
  const queue = []
  for (const dir of ['server', 'narrative']) {
    const files = await fs.readdir(path.join(root, dir), { recursive: true })
    for (const name of files) {
      if (name.endsWith('.ts')) queue.push(path.join(root, dir, name))
    }
  }
  const sharedRoot = path.join(root, 'src') + path.sep
  for (const file of queue) {
    const code = await fs.readFile(file, 'utf8')
    for (const { fileName } of ts.preProcessFile(code, true, true).importedFiles) {
      if (!fileName.startsWith('.') || !fileName.endsWith('.ts')) continue
      const target = path.resolve(path.dirname(file), fileName)
      if (!target.startsWith(sharedRoot) || sources.has(target)) continue
      sources.add(target)
      queue.push(target)
    }
  }
  return [...sources].map(file => path.relative(root, file)).sort()
}
