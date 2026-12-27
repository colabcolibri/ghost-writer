import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const home = fileURLToPath(new URL('.', import.meta.url))
const { current } = JSON.parse(await fs.readFile(path.join(home, 'versions.json'), 'utf8'))
if (!/^[a-f0-9-]{36}$/.test(current)) throw Error('Invalid release')
const app = path.join(home, 'releases', current)
process.env.GW_DATA_DIR = path.join(home, 'data')
process.env.GW_API_HOST = '127.0.0.1'
process.env.NODE_ENV = 'production'
process.chdir(app)
const { startWriterApiServer } = await import(pathToFileURL(path.join(app, 'server/api-server.ts')).href)
startWriterApiServer()
