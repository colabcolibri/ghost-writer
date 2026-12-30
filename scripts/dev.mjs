import { spawn } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(__dirname, '..')

const apiHost = process.env.GW_API_HOST || '127.0.0.1'
const apiPort = Number(process.env.GW_API_PORT || 6110)
const healthUrl = `http://${apiHost}:${apiPort}/api/health`

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(healthUrl, { timeout: 800 }, (res) => {
      res.resume()
      resolve(res.statusCode === 200)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

async function waitForApi(maxMs = 6000) {
  const deadline = Date.now() + maxMs
  while (Date.now() < deadline) {
    if (await checkHealth()) return true
    await new Promise((r) => setTimeout(r, 150))
  }
  return false
}

const children = []
let shuttingDown = false

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM')
    }
  }
  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) {
        child.kill('SIGKILL')
      }
    }
    process.exit(code)
  }, 500).unref()
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

const alreadyUp = await checkHealth()
if (alreadyUp) {
  console.log(`[dev] reusing running ghost-writer-api at http://${apiHost}:${apiPort}`)
} else {
  // Vite ignores server/. Reload the API's imported modules independently of the editor.
  const watch = ['--watch']
  const canDefer = process.platform !== 'win32' && process.allowedNodeEnvironmentFlags.has('--watch-kill-signal')
  if (canDefer) watch.push('--watch-kill-signal=SIGUSR2')
  const apiProc = spawn(process.execPath, [...watch, path.join(appRoot, 'server/api-server.ts')], {
    env: canDefer ? { ...process.env, GW_DEFER_WATCH_RELOAD: '1' } : process.env,
    cwd: appRoot,
    stdio: 'inherit',
  })
  children.push(apiProc)
  apiProc.on('exit', async (code) => {
    if (shuttingDown) return
    if (code && (await checkHealth())) {
      console.log(`[dev] reusing existing ghost-writer-api at http://${apiHost}:${apiPort}`)
      return
    }
    console.error(`[dev] ghost-writer-api exited (${code ?? 0})`)
    shutdown(code ?? 1)
  })

  const ready = await waitForApi()
  if (!ready) {
    console.warn(`[dev] ghost-writer-api did not answer ${healthUrl} yet; starting Vite anyway...`)
  }
}

const viteBin = path.join(appRoot, 'node_modules/.bin/vite')
const viteArgs = process.argv.slice(2)
const viteProc = spawn(viteBin, viteArgs, {
  cwd: appRoot,
  env: process.env,
  stdio: 'inherit',
})
children.push(viteProc)

viteProc.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0)
  }
})
