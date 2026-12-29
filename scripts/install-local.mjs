import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../', import.meta.url))
const home = path.resolve(process.env.GW_INSTALL_DIR || path.join(os.homedir(), '.ghost-writer'))
const releases = path.join(home, 'releases')
const state = path.join(home, 'versions.json')
const previous = await fs
  .readFile(state, 'utf8')
  .then(JSON.parse)
  .catch((error) => {
    if (error.code !== 'ENOENT') throw error
    return {}
  })
async function activate(current) {
  const temp = state + '.' + randomUUID()
  await fs.writeFile(temp, JSON.stringify({ current, previous: previous.current }))
  await fs.rename(temp, state)
}
if (process.argv.includes('--rollback')) {
  if (!previous.previous) throw Error('No previous installation')
  await fs.access(path.join(releases, previous.previous, 'server/api-server.ts'))
  await activate(previous.previous)
} else {
  const version = randomUUID()
  const dest = path.join(releases, version)
  await fs.mkdir(releases, { recursive: true })
  await fs.mkdir(dest)
  try {
    for (const entry of [
      'package.json',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
      'LICENSE',
      'vendor',
      'dist',
      'dist-reader',
      'server',
      'narrative',
      'skills',
      'src/types/book.ts',
      'src/lib/agent-limits.ts',
      'src/lib/canon-categories.ts',
      'src/lib/research.ts',
      'src/lib/relevance.ts',
      'src/lib/evaluation',
      'src/lib/editorial',
      'src/lib/editorial-sections.ts',
      'src/lib/nonfiction-taxonomy.ts',
    ]) {
      await fs.cp(path.join(source, entry), path.join(dest, entry), { recursive: true })
    }
    const run = (command, args) =>
      execFileSync(command, args, { cwd: dest, stdio: 'inherit', env: { ...process.env, CI: 'true' } })
    run('pnpm', ['install', '--prod', '--frozen-lockfile', '--prefer-offline'])
    run(process.execPath, ['--input-type=module', '-e', "await import('./server/api-handler.ts')"])
    await fs.access(path.join(dest, 'dist/index.html'))
    await fs.access(path.join(dest, 'dist-reader/reader.html'))
    await fs.mkdir(path.join(home, 'data', 'books'), { recursive: true })
    const launcher = path.join(home, 'writer.mjs')
    const temp = launcher + '.' + version
    await fs.copyFile(path.join(source, 'scripts/launch-local.mjs'), temp)
    await fs.rename(temp, launcher)
    await activate(version)
  } catch (error) {
    await fs.rm(dest, { recursive: true, force: true })
    throw error
  }
}
console.log('node ' + JSON.stringify(path.join(home, 'writer.mjs')))
