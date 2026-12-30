import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import {
  countWords,
  loadBookBundle,
  resolveBookLocation,
} from './book-service.ts'
import { buildZipBuffer, type ZipEntryInput } from '@ghost/engine'

const execFileAsync = promisify(execFile)

export interface ExportReaderOptions {
  dataRoot?: string
  projectRoot: string
  booksRoot: string
  bookId: string
  accessCode?: string
  protectCopy?: boolean
}

function buildStandaloneServerJs(defaults: {
  interactive?: boolean
  defaultAccessCode?: string
  protectCopy?: boolean
}): string {
  const defaultCodeLiteral = JSON.stringify(defaults.defaultAccessCode || '')
  const protectCopyLiteral = defaults.protectCopy ? 'true' : 'false'

  return `import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(__dirname, 'public')
const DATA_DIR = path.join(__dirname, 'data')

const PORT = Number(process.env.PORT || 3000)
const HOST = process.env.HOST || '0.0.0.0'
const ACCESS_CODE = (process.env.READER_ACCESS_CODE ?? ${defaultCodeLiteral}).trim()
const INTERACTIVE = ${Boolean(defaults.interactive)}
if (INTERACTIVE && !ACCESS_CODE) throw Error('Configure READER_ACCESS_CODE')
const PROTECT_COPY =
  process.env.READER_PROTECT_COPY !== undefined
    ? process.env.READER_PROTECT_COPY === 'true'
    : ${protectCopyLiteral}
const COOKIE_NAME = 'gw_reader_session'
const SESSION_SECRET =
  process.env.READER_SESSION_SECRET ||
  crypto.createHash('sha256').update(ACCESS_CODE || 'gw-reader-open').digest('hex')

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}

// Lightweight per-IP rate limit (180 requests / minute)
const rateBucket = new Map()
function isRateLimited(ip) {
  const now = Date.now()
  const entry = rateBucket.get(ip)
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 })
    return false
  }
  entry.count += 1
  return entry.count > 180
}

function makeAuthToken() {
  return crypto.createHmac('sha256', SESSION_SECRET).update(ACCESS_CODE).digest('hex')
}

function hasValidSession(req) {
  if (!ACCESS_CODE) return true
  const cookieHeader = req.headers.cookie || ''
  const match = cookieHeader
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(COOKIE_NAME + '='))
  if (!match) return false
  const received = match.slice(COOKIE_NAME.length + 1)
  const expected = makeAuthToken()
  if (received.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected))
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 32 * 1024) throw new Error('Payload too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}')
}

function safeJoin(baseDir, relPath) {
  const resolved = path.resolve(baseDir, relPath)
  const normalizedBase = path.resolve(baseDir)
  if (resolved !== normalizedBase && !resolved.startsWith(normalizedBase + path.sep)) {
    return null
  }
  return resolved
}

let cachedManifest = null
async function loadManifest() {
  if (cachedManifest) return cachedManifest
  const raw = await fs.readFile(path.join(DATA_DIR, 'manifest.json'), 'utf-8')
  cachedManifest = JSON.parse(raw)
  return cachedManifest
}

const server = http.createServer(async (req, res) => {
  try {
    const ip = req.socket.remoteAddress || 'unknown'
    if (isRateLimited(ip)) {
      return sendJson(res, 429, { error: 'Too many requests. Please slow down.' })
    }

    const url = new URL(req.url || '/', 'http://localhost')
    const pathname = decodeURIComponent(url.pathname)

    if (pathname === '/api/health') {
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/unlock' && req.method === 'POST') {
      if (!ACCESS_CODE) return sendJson(res, 200, { ok: true })
      const body = await readJsonBody(req)
      const submitted = typeof body.code === 'string' ? body.code.trim() : ''
      const a = Buffer.from(submitted)
      const b = Buffer.from(ACCESS_CODE)
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return sendJson(res, 401, { error: 'Código de acesso inválido.' })
      }
      const token = makeAuthToken()
      return sendJson(
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': \`\${COOKIE_NAME}=\${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000\`,
        },
      )
    }

    if (INTERACTIVE) {
      if (pathname !== '/' && pathname !== '/index.html') return sendJson(res, 404, { error: 'Not found' })
      const target = hasValidSession(req) ? path.join(DATA_DIR, 'story.html') : path.join(PUBLIC_DIR, 'index.html')
      const data = await fs.readFile(target)
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' })
      return res.end(data)
    }

    if (pathname === '/api/book' && req.method === 'GET') {
      const manifest = await loadManifest()
      if (!hasValidSession(req)) {
        return sendJson(res, 401, {
          locked: true,
          bookTitle: manifest.meta.title,
          bookAuthor: manifest.meta.author,
          coverImageName: manifest.coverImageName || null,
        })
      }
      return sendJson(res, 200, { ...manifest, protectCopy: PROTECT_COPY })
    }

    if (pathname.startsWith('/api/chapters/') && req.method === 'GET') {
      if (!hasValidSession(req)) {
        return sendJson(res, 401, { error: 'Unauthorized' })
      }
      const manifest = await loadManifest()
      const chapterId = pathname.slice('/api/chapters/'.length)
      const chapter = manifest.meta.chapters.find((c) => c.id === chapterId)
      if (!chapter) {
        return sendJson(res, 404, { error: 'Chapter not found' })
      }
      const requestedLang = (url.searchParams.get('lang') || '').trim()
      const defaultLang = manifest.meta.language || 'pt-BR'

      let content = ''
      let title = chapter.title
      let bookTitle = manifest.meta.title
      let bookSubtitle = manifest.meta.subtitle
      let bookDescription = manifest.meta.description

      if (requestedLang && requestedLang !== defaultLang) {
        const trMeta = (manifest.meta.translations || []).find((t) => t.code === requestedLang)
        if (trMeta) {
          if (trMeta.title) bookTitle = trMeta.title
          if (trMeta.subtitle) bookSubtitle = trMeta.subtitle
          if (trMeta.description) bookDescription = trMeta.description
          if (trMeta.chapterTitles && trMeta.chapterTitles[chapterId]) {
            title = trMeta.chapterTitles[chapterId]
          }
        }
        const trFile = safeJoin(DATA_DIR, path.join('translations', requestedLang, 'chapters', chapter.file))
        if (trFile) {
          content = await fs.readFile(trFile, 'utf-8').catch(() => '')
        }
      }

      if (!content) {
        const baseFile = safeJoin(DATA_DIR, path.join('chapters', chapter.file))
        if (baseFile) {
          content = await fs.readFile(baseFile, 'utf-8').catch(() => '')
        }
      }

      const wordCount = content.trim() ? content.trim().split(/\\s+/).length : 0
      return sendJson(res, 200, {
        id: chapter.id,
        title,
        content,
        wordCount,
        bookTitle,
        bookSubtitle,
        bookDescription,
      })
    }

    if (pathname.startsWith('/api/assets/') && req.method === 'GET') {
      const manifest = await loadManifest()
      const rel = pathname.slice('/api/assets/'.length)
      const isCoverAsset = manifest.coverImageName && rel === manifest.coverImageName
      if (!isCoverAsset && !hasValidSession(req)) {
        return sendJson(res, 401, { error: 'Unauthorized' })
      }
      const target = safeJoin(path.join(DATA_DIR, 'assets'), rel)
      if (!target) return sendJson(res, 400, { error: 'Invalid asset path' })
      try {
        const data = await fs.readFile(target)
        const ext = path.extname(target).toLowerCase()
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'private, max-age=3600',
          'X-Robots-Tag': 'noindex, nofollow',
        })
        res.end(data)
        return
      } catch {
        return sendJson(res, 404, { error: 'Asset not found' })
      }
    }

    // Serve static reader SPA from public/
    const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\\/+/, '')
    let filePath = safeJoin(PUBLIC_DIR, cleanRel)
    let stat = filePath ? await fs.stat(filePath).catch(() => null) : null
    if (!stat || !stat.isFile()) {
      filePath = path.join(PUBLIC_DIR, 'index.html')
      stat = await fs.stat(filePath).catch(() => null)
    }
    if (!filePath || !stat) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const content = await fs.readFile(filePath)
    const ext = path.extname(filePath).toLowerCase()
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Robots-Tag': 'noindex, nofollow',
    })
    res.end(content)
  } catch (err) {
    console.error('[gw-reader]', err)
    sendJson(res, 500, { error: 'Internal server error' })
  }
})

server.listen(PORT, HOST, () => {
  console.log(\`Ghost Writer Reader listening on http://\${HOST}:\${PORT}\`)
  if (ACCESS_CODE) console.log('Access protection: ENABLED (READER_ACCESS_CODE)')
})
`
}

async function ensureReaderDist(projectRoot: string): Promise<string> {
  const distDir = path.join(projectRoot, 'dist-reader')
  const htmlPath = path.join(distDir, 'reader.html')
  try {
    await fs.access(htmlPath)
    return distDir
  } catch {
    // Build the lightweight standalone reader bundle on demand
    const viteBin = path.join(projectRoot, 'node_modules', '.bin', 'vite')
    await execFileAsync(viteBin, ['build', '--config', 'vite.reader.config.ts'], {
      cwd: projectRoot,
      maxBuffer: 10 * 1024 * 1024,
    })
    return distDir
  }
}

async function collectFilesRecursive(
  dir: string,
  prefix: string,
  out: ZipEntryInput[],
): Promise<void> {
  let entries: import('node:fs').Dirent[] = []
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const fullPath = path.join(dir, entry.name)
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      await collectFilesRecursive(fullPath, relPath, out)
    } else if (entry.isFile()) {
      const data = await fs.readFile(fullPath)
      out.push({ path: relPath, data })
    }
  }
}

async function buildReaderPackageEntries(
  opts: ExportReaderOptions,
): Promise<{ slug: string; entries: ZipEntryInput[] }> {
  const bundle = await loadBookBundle(opts.booksRoot, opts.bookId)
  if (!bundle) throw new Error(`Livro não encontrado: ${opts.bookId}`)
  const location = await resolveBookLocation(opts.booksRoot, opts.bookId)
  const bookDir = location.bookDir
  const slug = `gw-reader-${opts.bookId}`

  const distDir = await ensureReaderDist(opts.projectRoot)
  const entries: ZipEntryInput[] = []

  // 1. Reader frontend -> public/
  const distEntries: ZipEntryInput[] = []
  await collectFilesRecursive(distDir, '', distEntries)
  for (const item of distEntries) {
    if (item.path === 'reader.html') {
      const html = item.data
        .toString('utf-8')
        .replace(/<title>[^<]*<\/title>/, `<title>${bundle.meta.title.replace(/</g, '&lt;')}</title>`)
      entries.push({ path: `${slug}/public/index.html`, data: html })
    } else {
      entries.push({ path: `${slug}/public/${item.path}`, data: item.data })
    }
  }

  // 2. Private book data -> data/
  const chapterWordCounts: Record<string, number> = {}
  let totalWords = 0
  for (const ch of bundle.meta.chapters) {
    const content = bundle.chaptersContent[ch.id] || ''
    const w = countWords(content)
    chapterWordCounts[ch.id] = w
    totalWords += w
  }

  const rawMeta = bundle.meta as typeof bundle.meta & {
    translations?: Array<{ code: string; label?: string }>
    coverConfig?: { imageName?: string }
  }
  const defaultLang = rawMeta.language || 'pt-BR'
  const translationsList = Array.isArray(rawMeta.translations) ? rawMeta.translations : []
  const availableLanguages = [
    { code: defaultLang, label: defaultLang, isDefault: true },
    ...translationsList.map((tr) => ({
      code: tr.code,
      label: tr.label || tr.code,
      isDefault: false,
    })),
  ]

  // Determine cover image filename
  let coverImageName: string | null = rawMeta.coverConfig?.imageName || null
  if (!coverImageName) {
    const coverCh = bundle.meta.chapters.find((c) => c.kind === 'cover')
    if (coverCh) {
      const content = bundle.chaptersContent[coverCh.id] || ''
      const m = content.match(/!\[[^\]]*\]\((?:\.\/)?assets\/([^)]+)\)/)
      if (m) coverImageName = m[1].trim()
    }
  }

  const manifest = {
    meta: bundle.meta,
    totalWords,
    chapterWordCounts,
    availableLanguages,
    coverImageName,
  }
  entries.push({
    path: `${slug}/data/manifest.json`,
    data: `${JSON.stringify(manifest, null, 2)}\n`,
  })

  await collectFilesRecursive(path.join(bookDir, 'chapters'), `${slug}/data/chapters`, entries)
  await collectFilesRecursive(path.join(bookDir, 'assets'), `${slug}/data/assets`, entries)
  await collectFilesRecursive(
    path.join(bookDir, 'translations'),
    `${slug}/data/translations`,
    entries,
  )

  // 3. Micro-server + deploy files
  entries.push({
    path: `${slug}/server.mjs`,
    data: buildStandaloneServerJs({
      defaultAccessCode: opts.accessCode,
      protectCopy: opts.protectCopy,
    }),
  })

  entries.push({
    path: `${slug}/package.json`,
    data: `${JSON.stringify(
      {
        name: slug,
        version: '1.0.0',
        private: true,
        type: 'module',
        scripts: {
          start: 'node server.mjs',
        },
        engines: {
          node: '>=20.0.0',
        },
      },
      null,
      2,
    )}\n`,
  })

  entries.push({
    path: `${slug}/Dockerfile`,
    data: `FROM node:22-alpine
WORKDIR /app
COPY . .
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.mjs"]
`,
  })

  entries.push({
    path: `${slug}/.env.example`,
    data: `PORT=3000
HOST=0.0.0.0
# Defina um código para exigir acesso à leitura (deixe vazio para leitura aberta)
READER_ACCESS_CODE=${opts.accessCode || ''}
# true para dificultar cópia/seleção de texto no navegador
READER_PROTECT_COPY=${opts.protectCopy ? 'true' : 'false'}
`,
  })

  entries.push({
    path: `${slug}/README.md`,
    data: `# ${bundle.meta.title} — Leitor Digital (Ghost Writer)

Pacote autocontido pronto para publicação web. O conteúdo dos capítulos fica protegido na pasta privada \`data/\` e é entregue capítulo a capítulo pelo \`server.mjs\` (zero dependências externas).

## Subir localmente ou em qualquer servidor Node 20+
\`\`\`bash
node server.mjs
\`\`\`
Acesse \`http://localhost:3000\`.

## Subir com Docker (Coolify, Fly.io, Render, Railway, VPS)
\`\`\`bash
docker build -t ${slug} .
docker run -p 3000:3000 -e READER_ACCESS_CODE="" ${slug}
\`\`\`

## Variáveis de ambiente opcionais
- \`PORT\`: porta HTTP (padrão: \`3000\`)
- \`READER_ACCESS_CODE\`: senha/código opcional para liberar a leitura (cookie HttpOnly)
- \`READER_PROTECT_COPY\`: \`true\` para desativar seleção/cópia casual no navegador
`,
  })

  return { slug, entries }
}

export async function exportReaderPackageAsZip(
  opts: ExportReaderOptions,
): Promise<{ fileName: string; buffer: Buffer }> {
  const { slug, entries } = await buildReaderPackageEntries(opts)
  const buffer = buildZipBuffer(entries)
  return { fileName: `${slug}.zip`, buffer }
}

export async function createExportFolder(dataRoot: string, slug: string) {
  const exportsRoot = path.resolve(dataRoot, 'exports')
  await fs.mkdir(exportsRoot, {recursive:true})
  if (!(await fs.lstat(exportsRoot)).isDirectory() || path.basename(slug) !== slug)
    throw Error('Pasta de exportação inválida.')
  return fs.mkdtemp(path.join(exportsRoot, slug + '-'))
}

export async function exportReaderPackageToFolder(
  opts: ExportReaderOptions,
): Promise<{ outputDir: string; fileCount: number }> {
  const { slug, entries } = await buildReaderPackageEntries(opts)
  const outputDir = await createExportFolder(opts.dataRoot || opts.projectRoot, slug)
  for (const entry of entries) {
    if (!entry.path.startsWith(slug + '/')) throw Error('Invalid reader entry')
    const target = path.resolve(outputDir, entry.path.slice(slug.length+1))
    if (!target.startsWith(outputDir + path.sep)) throw Error('Invalid export path')
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, entry.data, {flag:'wx'})
  }

  return { outputDir, fileCount: entries.length }
}

/** Same unlock and session flow as the linear Web Reader. Only the login page is public. */
export function narrativeReaderEntries(html:string):ZipEntryInput[]{
 return [
 {path:'server.mjs',data:buildStandaloneServerJs({interactive:true})},
 {path:'data/story.html',data:html},
 {path:'public/index.html',data:`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Leitura privada</title>
 <style>body{margin:0;display:grid;place-items:center;min-height:100svh;background:#f8f4eb;color:#172e31;font:1rem system-ui}h1{font:2.5rem Georgia}form{width:min(85vw,24rem)}input,button{box-sizing:border-box;width:100%;margin:.5rem 0;padding:1rem;font:inherit;border:1px solid #c7bfb1;border-radius:6px}button{background:#172e31;color:white;cursor:pointer}</style>
 <form><h1>Leitura privada</h1><label>Código de acesso<input type="password" name="code" required autocomplete="current-password"></label><button>Entrar</button><p role="alert"></p></form>
 <script>document.querySelector('form').onsubmit=async e=>{e.preventDefault();const code=new FormData(e.target).get('code');try{const res=await fetch('./api/unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});if(res.ok)location.replace('./');else document.querySelector('p').textContent=res.status===401?'Código inválido.':'Tente novamente mais tarde.'}catch{document.querySelector('p').textContent='Servidor indisponível.'}}</script></html>`},
 {path:'README.md',data:'Execute node server.mjs com READER_ACCESS_CODE definido no ambiente do servidor. Configure HOST e PORT se necessário. Sirva pelo processo Node, sem expor o diretório data ou o ZIP. O navegador recebe a obra completa após a entrada. Use HTTPS em produção.\n'}
 ]
}
