import {researchLibrary} from './core/research.ts'
import {researchCommand} from './research-handler.ts'
import {coauthorRequest} from './coauthor-handler.ts'
import {chapterHistory} from './core/chapter-history.ts'
import { planReview } from './core/review-planner.ts'
import { editorialReview } from './core/editorial-review.ts'
import { recoveryHandler } from './recovery-handler.ts'
import {readBody,sendJson} from './http.ts'
import { decide, listProposals } from './core/proposals.ts'
import { archiveBook } from './core/recovery.ts'
import { writeStudioChapter, type ChapterWrite } from './core/chapter-write.ts'
import { withWriteLock } from '@ghost/engine'
import {exportEdition} from './core/edition-exporter.ts'
import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { promisify } from 'node:util'
import {
  BYOK_PROVIDER_PRESETS,
  DEFAULT_VECTOR_MODEL_PRESET,
  VECTOR_MODEL_PRESETS,
  cancelSubtask,
  deleteByokModelProfile,
  deleteByokProvider,
  deleteSubtask,
  diffBookHistory,
  disconnectAgentProvider,
  emitLiveTopics,
  ensureBooksWatcher,
  getBookWorkingChanges,
  handleAttachAgentRunStream,
  handleLiveEventsRequest,
  installAgentProvider,
  invalidateByokModelsCache,
  isVectorModelCached,
  listAgentProviders,
  listBookHistory,
  listByokModelProfiles,
  listByokProviders,
  listProviderModels,
  listSubtasks,
  loginAgentProvider,
  prepareVectorModel,
  queryLlmUsageSummary,
  readChatImageAttachment,
  readPersistedAgentPrefs,
  readRecentAgentLogs,
  recordBookSnapshot,
  restoreBookSnapshot,
  saveChatImageAttachment,
  stopAgentRun,
  testByokConnection,
  testByokModelProfile,
  upsertByokModelProfile,
  upsertByokProvider,
  writePersistedAgentPrefs,
  type AgentChatAttachment,
  type AgentProviderId,
  type ByokModelPricing,
  type ByokProtocol,
  type ByokReasoningEffort,
  type ByokStructuredOutputMode,
  type StudioContextPayload,
  type VectorModelPresetId,
  wordFormat, wordMimeTypes,
} from '@ghost/engine'
import { handleBookAgentChatStream as handleAgentChatStream } from './core/book-agent.ts'
import { getMcpDocsSnapshot } from './mcp/create-server.ts'
import {
  ASSET_MIME_TYPES,
  collectImagesRecursive,
  createBook,
  deleteChapter,
  listBooks,
  loadBookBundle,
  resolveBookLocation,
  resolveSafeImagePath,
  sanitizeSegment,
  saveCharacters,
  saveIllustrations,
  saveTags,
  updateBookMeta,
  type BookMetaFile,
} from './core/book-service.ts'
import {
  analyzeBookVectors,
  searchBookVectors,
  subscribeToBookVectorSync,
  syncBookVectorIndex,
} from './core/vectors/vector-index-service.ts'
import {
  deleteKnowledgeFile,
  listKnowledgeFiles,
  readKnowledgeBinaryFile,
  readKnowledgeFile,
  saveKnowledgeBinaryFile,
  saveKnowledgeFile,
} from './core/knowledge-service.ts'
import {
  exportReaderPackageAsZip,
  exportReaderPackageToFolder,
} from './core/reader-exporter.ts'
import {
  editorialState,
  saveEditorialState,
  type ThreadsFile,
} from './core/threads-service.ts'
import {
  addTomeToCollection,
  attachBookToCollection,
  createCollection,
  detachBookFromCollection,
  listCollections,
  promoteBookToCollection,
  reorderCollectionBooks,
  updateCollectionMeta,
} from './core/collection-service.ts'
import {
  getDefaultBooksRoot,
  readAppConfig,
  resolveEffectiveBooksRoot,
  writeAppConfig,
  type GwAppConfig,
} from './core/config-store.ts'
import {
  applyGitPullUpdate,
  checkForUpdates,
} from './core/update-checker.ts'
import { handleMcpHttpRequest } from './mcp/http-handler.ts'

const execFileAsync = promisify(execFile)

async function resolveExistingSafeImagePath(
  dirs: string[],
  segments: string[],
): Promise<string | null> {
  for (const dir of dirs) {
    const candidate = resolveSafeImagePath(dir, segments)
    if (!candidate) continue
    try {
      await fs.access(candidate)
      return candidate
    } catch {
      // try next fallback dir
    }
  }
  return null
}

async function handleImageDirectoryRoute(
  req: IncomingMessage,
  res: ServerResponse,
  method: string,
  parts: string[],
  bookId: string,
  targetDir: string,
  routeKey: 'assets' | 'references',
  fallbackDirs: string[] = [],
): Promise<boolean> {
  if (parts[1] !== routeKey) return false

  if (method === 'GET' && parts.length === 2) {
    const allDirs = [targetDir, ...fallbackDirs]
    const seen = new Set<string>()
    const assets: Awaited<ReturnType<typeof collectImagesRecursive>> = []
    for (const dir of allDirs) {
      const list = await collectImagesRecursive(dir, dir, bookId, routeKey)
      for (const item of list) {
        if (!seen.has(item.name)) {
          seen.add(item.name)
          assets.push(item)
        }
      }
    }
    sendJson(res, 200, { assets })
    return true
  }

  if (method === 'POST' && parts.length === 2) {
    const body = await readBody<{ fileName: string; dataUrl: string; category?: string }>(req)
    const rawName = path.basename(body.fileName || `img-${Date.now()}.png`)
    const safeName = rawName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9._-]+/g, '-')
    const safeCategory = body.category ? sanitizeSegment(body.category) : ''
    const base64Match = body.dataUrl.match(/^data:[^;]+;base64,(.+)$/)
    if (!base64Match) {
      sendJson(res, 400, { error: 'Formato de imagem inválido' })
      return true
    }
    const destDir = safeCategory ? path.join(targetDir, safeCategory) : targetDir
    await fs.mkdir(destDir, { recursive: true })
    await fs.writeFile(path.join(destDir, safeName), Buffer.from(base64Match[1], 'base64'))
    const relName = safeCategory ? `${safeCategory}/${safeName}` : safeName
    const encodedPath = relName.split('/').map(encodeURIComponent).join('/')
    sendJson(res, 201, {
      name: relName,
      category: safeCategory || undefined,
      url: `/api/books/${encodeURIComponent(bookId)}/${routeKey}/${encodedPath}`,
    })
    return true
  }

  if (method === 'DELETE' && parts.length >= 3) {
    const targetPath = await resolveExistingSafeImagePath([targetDir, ...fallbackDirs], parts.slice(2))
    if (targetPath) {
      await fs.rm(targetPath, { force: true })
    }
    sendJson(res, 200, { ok: true })
    return true
  }

  if (method === 'GET' && parts.length >= 3) {
    const targetPath = await resolveExistingSafeImagePath([targetDir, ...fallbackDirs], parts.slice(2))
    if (!targetPath) {
      sendJson(res, 404, { error: 'Imagem não encontrada' })
      return true
    }
    const ext = path.extname(targetPath).toLowerCase()
    const mime = ASSET_MIME_TYPES[ext] || 'application/octet-stream'
    const buffer = await fs.readFile(targetPath)
    res.statusCode = 200
    res.setHeader('Content-Type', mime)
    res.end(buffer)
    return true
  }

  return false
}

type RouteHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void> | void

export interface WriterApiDispatcher {
  handleRequest: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>
}

export function createWriterApiDispatcher(options: {
  projectRoot: string
  apiBaseUrl: string
}): WriterApiDispatcher {
  const { projectRoot, apiBaseUrl } = options
  const mounts: Array<{ prefix: string; handler: RouteHandler }> = []

  const use = (prefix: string, handler: RouteHandler) => {
    mounts.push({ prefix, handler })
  }

  use('/api/health', (_req, res) => {
    sendJson(res, 200, { ok: true, service: 'ghost-writer-api' })
  })

  use('/api/system', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'

          if (method === 'GET' && parts.length === 1 && parts[0] === 'update-check') {
            const force = url.searchParams.get('force') === '1'
            const result = await checkForUpdates(projectRoot, force)
            return sendJson(res, 200, result)
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'update-apply') {
            if (process.env.GW_DATA_DIR) return sendJson(res,409,{ok:false,error:'Use pnpm install:local'})
            const result = await applyGitPullUpdate(projectRoot)
            return sendJson(res, result.ok ? 200 : 409, result)
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'mcp-docs') {
            const booksRoot = await resolveEffectiveBooksRoot(projectRoot)
            const host = req.headers.host || '127.0.0.1:6010'
            const snapshot = await getMcpDocsSnapshot(booksRoot, `http://${host}/mcp`)
            return sendJson(res, 200, snapshot)
          }

          return sendJson(res, 404, { error: 'Rota não encontrada.' })
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erro interno'
          return sendJson(res, 500, { error: msg })
        }
      })

      use('/api/events', async (req, res) => {
        try {
          await handleLiveEventsRequest(req, res, () => resolveEffectiveBooksRoot(projectRoot))
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno no stream'
          if (!res.headersSent) {
            sendJson(res, 500, { error: message })
          }
        }
      })

      use('/api/agent', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'
          const mcpUrl = `${apiBaseUrl}/mcp`

          if(parts.length===2&&parts[0]==='coauthor'){
            const root=await resolveEffectiveBooksRoot(projectRoot)
            return coauthorRequest(root,parts[1],url,req,res)
          }
          if (method === 'GET' && parts.length === 1 && parts[0] === 'usage') {
            const daysParam = url.searchParams.get('days')
            const dateParam = url.searchParams.get('date') || undefined
            const days = daysParam ? Number.parseInt(daysParam, 10) : 7
            const summary = await queryLlmUsageSummary({
              days: Number.isFinite(days) && days > 0 ? days : 7,
              date: dateParam,
              recentLimit: 80,
            })
            return sendJson(res, 200, summary)
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'byok') {
            const [byokProviders, byokModels] = await Promise.all([
              listByokProviders(),
              listByokModelProfiles(),
            ])
            return sendJson(res, 200, {
              byokProviders,
              byokModels,
              byokPresets: BYOK_PROVIDER_PRESETS,
            })
          }

          if (method === 'GET' && parts.length === 2 && parts[0] === 'byok' && parts[1] === 'models') {
            const models = await listByokModelProfiles()
            return sendJson(res, 200, { models })
          }

          if (method === 'POST' && parts.length === 2 && parts[0] === 'byok' && parts[1] === 'models') {
            const body = await readBody<{
              id?: string
              label: string
              modelId: string
              credentialId: string
              protocol: ByokProtocol
              baseUrlOverride?: string
              reasoningEffort?: ByokReasoningEffort
              thinkingBudgetTokens?: number
              supportsTemperature?: boolean
              defaultTemperature?: number
              maxOutputTokens?: number
              structuredOutputMode?: ByokStructuredOutputMode
              supportsTools?: boolean
              minProbabilityThreshold?: number
              pricing?: ByokModelPricing
              enabled?: boolean
            }>(req)
            if (!body?.modelId?.trim() || !body?.credentialId?.trim()) {
              return sendJson(res, 400, { error: 'Informe o ID do modelo e a chave API vinculada.' })
            }
            const saved = await upsertByokModelProfile({
              ...body,
              label: body.label?.trim() || body.modelId.trim(),
              modelId: body.modelId.trim(),
              credentialId: body.credentialId.trim(),
              protocol: body.protocol || 'openai-compatible',
            })
            return sendJson(res, 200, saved)
          }

          if (
            method === 'POST' &&
            parts.length === 3 &&
            parts[0] === 'byok' &&
            parts[1] === 'models' &&
            parts[2] === 'test'
          ) {
            const body = await readBody<{ id: string }>(req)
            if (!body?.id?.trim()) {
              return sendJson(res, 400, { error: 'Informe o ID do modelo BYOK para testar.' })
            }
            const result = await testByokModelProfile(body.id)
            return sendJson(res, 200, result)
          }

          if (method === 'DELETE' && parts.length === 3 && parts[0] === 'byok' && parts[1] === 'models') {
            const result = await deleteByokModelProfile(decodeURIComponent(parts[2]))
            return sendJson(res, 200, result)
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'byok') {
            const body = await readBody<{
              id?: string
              name: string
              protocol: ByokProtocol
              baseUrl?: string
              apiKey?: string
              clearApiKey?: boolean
              defaultModel?: string
              enabled?: boolean
            }>(req)
            if (!body?.name?.trim() && !body?.id?.trim()) {
              return sendJson(res, 400, { error: 'Informe o nome ou identificador do provedor BYOK.' })
            }
            const saved = await upsertByokProvider({
              id: body.id,
              name: body.name || body.id || 'Provedor BYOK',
              protocol: body.protocol || 'openai-compatible',
              baseUrl: body.baseUrl,
              apiKey: body.apiKey,
              clearApiKey: body.clearApiKey,
              defaultModel: body.defaultModel,
              enabled: body.enabled,
            })
            invalidateByokModelsCache(saved.provider.id)
            return sendJson(res, 200, saved)
          }

          if (method === 'POST' && parts.length === 2 && parts[0] === 'byok' && parts[1] === 'test') {
            const body = await readBody<{ id: string }>(req)
            if (!body?.id?.trim()) {
              return sendJson(res, 400, { error: 'Informe o ID do provedor BYOK para testar.' })
            }
            const result = await testByokConnection(body.id)
            return sendJson(res, 200, result)
          }

          if (method === 'DELETE' && parts.length === 2 && parts[0] === 'byok') {
            const targetId = decodeURIComponent(parts[1])
            const result = await deleteByokProvider(targetId)
            invalidateByokModelsCache(targetId)
            return sendJson(res, 200, result)
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'providers') {
            const providers = await listAgentProviders()
            return sendJson(res, 200, { providers })
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'models') {
            const providerId = (url.searchParams.get('providerId') || 'agy') as AgentProviderId
            const forceRefresh = url.searchParams.get('refresh') === '1'
            const models = await listProviderModels(providerId, forceRefresh)
            return sendJson(res, 200, { models })
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'logs') {
            const lines = await readRecentAgentLogs(80)
            return sendJson(res, 200, { lines })
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'prefs') {
            const prefs = await readPersistedAgentPrefs()
            return sendJson(res, 200, { prefs })
          }

          if (method === 'PUT' && parts.length === 1 && parts[0] === 'prefs') {
            const body = await readBody<{
              providerId?: AgentProviderId
              modelForProvider?: { providerId: AgentProviderId; model: string }
              userName?: string
              userRole?: string
              roleOverrides?: Parameters<typeof writePersistedAgentPrefs>[0]['roleOverrides']
            }>(req)
            const prefs = await writePersistedAgentPrefs(body)
            return sendJson(res, 200, { prefs })
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'install') {
            const body = await readBody<{ providerId: AgentProviderId }>(req)
            const provider = await installAgentProvider(body.providerId, mcpUrl)
            return sendJson(res, 200, { provider })
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'login') {
            const body = await readBody<{ providerId: AgentProviderId }>(req)
            const result = await loginAgentProvider(body.providerId, mcpUrl)
            return sendJson(res, 200, result)
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'logout') {
            const body = await readBody<{ providerId: AgentProviderId }>(req)
            await disconnectAgentProvider(body.providerId)
            return sendJson(res, 200, { ok: true })
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'attachments') {
            const body = await readBody<{
              name?: string
              mimeType?: string
              dataBase64: string
            }>(req)
            const booksRoot = await resolveEffectiveBooksRoot(projectRoot)
            const attachment = await saveChatImageAttachment(booksRoot, body)
            return sendJson(res, 200, { attachment })
          }

          if (method === 'GET' && parts.length === 2 && parts[0] === 'attachments') {
            const booksRoot = await resolveEffectiveBooksRoot(projectRoot)
            const fileName = decodeURIComponent(parts[1])
            const { buffer, mimeType } = await readChatImageAttachment(booksRoot, fileName)
            res.statusCode = 200
            res.setHeader('Content-Type', mimeType)
            res.setHeader('Content-Length', String(buffer.length))
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
            res.end(buffer)
            return
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'chat') {
            const body = await readBody<{
              runId?: string
              providerId: AgentProviderId
              model?: string
              prompt: string
              sessionId?: string
              scopeBookId?: string
              skillId?: string
              context?: StudioContextPayload
              attachments?: AgentChatAttachment[]
            }>(req)
            const booksRoot = await resolveEffectiveBooksRoot(projectRoot)
            await handleAgentChatStream(req, res, body, { booksRoot, mcpUrl })
            return
          }

          if (method === 'GET' && parts.length === 3 && parts[0] === 'runs' && parts[2] === 'stream') {
            handleAttachAgentRunStream(req, res, parts[1])
            return
          }

          if (method === 'POST' && parts.length === 3 && parts[0] === 'runs' && parts[2] === 'stop') {
            const stopped = stopAgentRun(parts[1])
            return sendJson(res, stopped ? 200 : 404, { ok: stopped })
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'subtasks') {
            const threadId = url.searchParams.get('threadId') || undefined
            const bookId = url.searchParams.get('bookId') || undefined
            const subtasks = await listSubtasks({ threadId, bookId })
            return sendJson(res, 200, { subtasks })
          }

          if (method === 'POST' && parts.length === 3 && parts[0] === 'subtasks' && parts[2] === 'cancel') {
            const task = await cancelSubtask(parts[1])
            return sendJson(res, task ? 200 : 404, { ok: Boolean(task), task })
          }

          if (method === 'DELETE' && parts.length === 2 && parts[0] === 'subtasks') {
            const removed = await deleteSubtask(parts[1])
            return sendJson(res, removed ? 200 : 404, { ok: removed })
          }

          return sendJson(res, 404, { error: 'Rota de agente não encontrada' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno no agente'
          if (!res.headersSent) {
            sendJson(res, 500, { error: message })
          }
        }
      })

      use('/mcp', async (req, res) => {
        try {
          await handleMcpHttpRequest(req, res, () => resolveEffectiveBooksRoot(projectRoot))
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno no MCP'
          if (!res.headersSent) {
            sendJson(res, 500, { error: message })
          }
        }
      })

      use('/api/vectors', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'
          const cfg = await readAppConfig(projectRoot)
          const activePreset = cfg.vectorModelPreset || DEFAULT_VECTOR_MODEL_PRESET

          if (method === 'GET' && parts.length === 1 && parts[0] === 'models') {
            const models = await Promise.all(
              Object.values(VECTOR_MODEL_PRESETS).map(async (preset) => ({
                ...preset,
                cached: await isVectorModelCached(preset.id),
              })),
            )
            return sendJson(res, 200, { activePreset, models })
          }

          if (method === 'GET' && parts.length === 1 && parts[0] === 'prepare-stream') {
            const presetParam = url.searchParams.get('presetId') as VectorModelPresetId | null
            const presetId = presetParam || activePreset
            res.writeHead(200, {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache, no-transform',
              Connection: 'keep-alive',
            })
            const emit = (payload: unknown) => {
              if (!res.writableEnded) {
                res.write(`data: ${JSON.stringify(payload)}\n\n`)
              }
            }
            try {
              const prepared = await prepareVectorModel(presetId, (evt) => {
                emit({ type: 'progress', ...evt })
              })
              emit({ type: 'done', ...prepared })
            } catch (err) {
              emit({
                type: 'error',
                message: err instanceof Error ? err.message : 'Falha ao baixar modelo',
              })
            } finally {
              if (!res.writableEnded) res.end()
            }
            return
          }

          if (method === 'POST' && parts.length === 1 && parts[0] === 'prepare') {
            const body = await readBody<{ presetId?: VectorModelPresetId }>(req).catch(
              () => ({}) as { presetId?: VectorModelPresetId },
            )
            const presetId = body.presetId || activePreset
            const prepared = await prepareVectorModel(presetId)
            return sendJson(res, 200, prepared)
          }

          return sendJson(res, 404, { error: 'Rota de vetores não encontrada' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno nos vetores'
          if (!res.headersSent) {
            sendJson(res, 500, { error: message })
          }
        }
      })

      use('/api/collections', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'
          const booksRoot = await resolveEffectiveBooksRoot(projectRoot)

          if (method === 'GET' && parts.length === 0) {
            const collections = await listCollections(booksRoot)
            return sendJson(res, 200, { collections })
          }
          if (method === 'POST' && parts.length === 0) {
            const body = await readBody<{
              title: string
              subtitle?: string
              description?: string
              bookKind?: 'fiction' | 'nonfiction'
            }>(req)
            const created = await createCollection(booksRoot, body)
            return sendJson(res, 201, created)
          }
          if (method === 'POST' && parts.length === 1 && parts[0] === 'promote') {
            const body = await readBody<{
              bookId: string
              title: string
              subtitle?: string
              description?: string
              tomeLabel?: string
            }>(req)
            const promoted = await promoteBookToCollection(booksRoot, body.bookId, body)
            return sendJson(res, 200, promoted)
          }
          if (method === 'PUT' && parts.length === 1) {
            const colId = sanitizeSegment(parts[0])
            const body = await readBody<{ title?: string; subtitle?: string; description?: string }>(req)
            const updated = await updateCollectionMeta(booksRoot, colId, body)
            return sendJson(res, 200, updated)
          }
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'order') {
            const colId = sanitizeSegment(parts[0])
            const body = await readBody<{ bookIds: string[] }>(req)
            const updated = await reorderCollectionBooks(booksRoot, colId, body.bookIds || [])
            return sendJson(res, 200, updated)
          }
          if (method === 'POST' && parts.length === 2 && parts[1] === 'attach') {
            const colId = sanitizeSegment(parts[0])
            const body = await readBody<{ bookId: string; label?: string }>(req)
            const result = await attachBookToCollection(booksRoot, colId, body.bookId, body.label)
            return sendJson(res, 200, result)
          }
          if (method === 'POST' && parts.length === 2 && parts[1] === 'detach') {
            const colId = sanitizeSegment(parts[0])
            const body = await readBody<{ bookId: string }>(req)
            const result = await detachBookFromCollection(booksRoot, colId, body.bookId)
            return sendJson(res, 200, result)
          }
          if (method === 'POST' && parts.length === 2 && parts[1] === 'tomes') {
            const colId = sanitizeSegment(parts[0])
            const body = await readBody<{
              title: string
              subtitle?: string
              author?: string
              description?: string
              targetWords?: number
              label?: string
            }>(req)
            const config = await readAppConfig(projectRoot)
            const added = await addTomeToCollection(booksRoot, colId, {
              ...body,
              author: body.author?.trim() || config.defaultAuthor,
              targetWords: body.targetWords || config.defaultTargetWords,
            })
            return sendJson(res, 201, added)
          }
          return sendJson(res, 404, { error: 'Rota não encontrada' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno'
          return sendJson(res, 500, { error: message })
        }
      })

      use('/api/recovery', recoveryHandler(projectRoot))

      use('/api/books', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost')
          const parts = url.pathname.split('/').filter(Boolean)
          const method = req.method || 'GET'

          // GET /api/books/config
          if (method === 'GET' && parts.length === 1 && parts[0] === 'config') {
            const [booksRoot, config] = await Promise.all([
              resolveEffectiveBooksRoot(projectRoot),
              readAppConfig(projectRoot),
            ])
            return sendJson(res, 200, {
              booksRoot,
              defaultBooksRoot: getDefaultBooksRoot(projectRoot),
              envOverride: Boolean(process.env.GW_BOOKS_DIR?.trim()),
              config,
            })
          }

          // PUT /api/books/config
          if (method === 'PUT' && parts.length === 1 && parts[0] === 'config') {
            const body = await readBody<GwAppConfig>(req)
            if (body.booksDir?.trim()) {
              await fs.mkdir(path.resolve(body.booksDir.trim()), { recursive: true })
            }
            const config = await writeAppConfig(projectRoot, body)
            const booksRoot = await resolveEffectiveBooksRoot(projectRoot)
            ensureBooksWatcher(booksRoot)
            emitLiveTopics(['meta', 'collections', 'chapters', 'threads', 'history'])
            return sendJson(res, 200, {
              booksRoot,
              defaultBooksRoot: getDefaultBooksRoot(projectRoot),
              envOverride: Boolean(process.env.GW_BOOKS_DIR?.trim()),
              config,
            })
          }

          // POST /api/books/pick-folder
          if (method === 'POST' && parts.length === 1 && parts[0] === 'pick-folder') {
            if (process.platform !== 'darwin') {
              return sendJson(res, 200, { path: null, unsupported: true })
            }
            try {
              const { stdout } = await execFileAsync('osascript', [
                '-e',
                'POSIX path of (choose folder with prompt "Escolha a pasta onde salvar os livros")',
              ])
              return sendJson(res, 200, { path: stdout.trim().replace(/\/+$/, '') || null })
            } catch {
              return sendJson(res, 200, { path: null })
            }
          }

          const booksRoot = await resolveEffectiveBooksRoot(projectRoot)

          // GET /api/books
          if (method === 'GET' && parts.length === 0) {
            const books = await listBooks(booksRoot)
            return sendJson(res, 200, { books })
          }

          // POST /api/books
          if (method === 'POST' && parts.length === 0) {
            const body = await readBody<{
              title: string
              subtitle?: string
              author?: string
              description?: string
              bookKind?: 'fiction' | 'nonfiction'
              targetWords?: number
            }>(req)
            const config = await readAppConfig(projectRoot)
            const created = await createBook(booksRoot, {
              ...body,
              author: body.author?.trim() || config.defaultAuthor,
              targetWords: body.targetWords || config.defaultTargetWords,
            })
            return sendJson(res, 201, created)
          }

          const bookId = sanitizeSegment(parts[0] || '')
          const loc = await resolveBookLocation(booksRoot, bookId)
          const { bookDir, gitRoot } = loc

          if (parts[1] === 'research' && parts.length === 2) {
            if(method==='GET')return sendJson(res,200,await researchLibrary(booksRoot,bookId))
            if(method==='POST'){
              try{
                const result=await researchCommand(booksRoot,bookId,await readBody(req))
                emitLiveTopics(['knowledge','history'])
                return sendJson(res,200,result)
              }catch(err){
                return sendJson(res,400,{error:err instanceof Error?err.message:'Research unavailable'})
              }
            }
          }
          // DELETE /api/books/:bookId
          if (method === 'DELETE' && parts.length === 1) {
            await archiveBook(booksRoot, bookId, 'trash')
            emitLiveTopics([loc.collectionId ? 'collections' : 'meta'])
            return sendJson(res, 200, { ok: true })
          }

          if (method === 'GET' && parts.length === 3 && parts[1] === 'review' && parts[2] === 'versions') {
            const params = url.searchParams
            return sendJson(res, 200, await chapterHistory(booksRoot, {
              bookId, chapterId: params.get('chapterId') ?? '',
              from: params.get('from') ?? undefined,
              offset: Number(params.get('offset')),
              revision: params.get('revision') ?? undefined,
            }))
          }

          if (method === 'POST' && parts.length === 3 && parts[1] === 'review' && parts[2] === 'plan') {
            const controller = new AbortController()
            res.once('close', () => controller.abort())
            try {
              const result = await planReview(booksRoot, bookId, await readBody(req), controller.signal)
              if (!res.destroyed) sendJson(res, 200, result)
            } catch {
              if (!res.destroyed) sendJson(res, 400, { error: 'Invalid review request' })
            }
            return
          }

          if (method === 'GET' && parts[1] === 'review' && parts.length === 2) {
            const params = url.searchParams
            const compare = params.getAll('compare')
            const report = await editorialReview(booksRoot,{
              bookId,scope:params.get('scope')==='collection'?'collection':'book',
              offset:Number(params.get('offset')),compare:compare.length?compare:undefined
            })
            return sendJson(res,200,report)
          }

          if (parts[1] === 'proposals' && parts.length === 2) {
            if (method === 'GET') return sendJson(res,200,await listProposals(booksRoot,bookId))
            if (method === 'POST') {
              const result = await decide(booksRoot,bookId,await readBody(req))
              if(result.action==='accept') emitLiveTopics(['chapters','history'])
              return sendJson(res,200,result)
            }
          }

          // History routes: GET/POST /api/books/:bookId/history...
          if (parts[1] === 'history') {
            if (method === 'GET' && parts.length === 2) {
              const [entries, workingChanges] = await Promise.all([
                listBookHistory(gitRoot, 30),
                getBookWorkingChanges(gitRoot),
              ])
              return sendJson(res, 200, {
                scope: loc.collectionId ? 'collection' : 'book',
                entries,
                workingChanges,
              })
            }
            if (method === 'POST' && parts[2] === 'snapshot') {
              const body = await readBody<{ message?: string }>(req)
              const snap = await recordBookSnapshot(
                gitRoot,
                body.message?.trim() || '[studio] manual snapshot',
              )
              return sendJson(res, 200, snap)
            }
            if (method === 'GET' && parts[2] === 'diff') {
              const fromRef = url.searchParams.get('from') || 'HEAD~1'
              const toRef = url.searchParams.get('to') || undefined
              const filePath = url.searchParams.get('file') || undefined
              const diff = await diffBookHistory(gitRoot, fromRef, toRef, filePath)
              return sendJson(res, 200, { diff })
            }
            if (method === 'POST' && parts[2] === 'restore') {
              const body = await readBody<{ ref: string; filePath?: string }>(req)
              const restored = await withWriteLock('book:' + gitRoot, () =>
                restoreBookSnapshot(gitRoot, body.ref, body.filePath))
              emitLiveTopics(['chapters','threads','history','meta','collections'])
              return sendJson(res, 200, { ok: true, ...restored })
            }
          }

          if (
            (await handleImageDirectoryRoute(
              req,
              res,
              method,
              parts,
              bookId,
              path.join(bookDir, 'assets'),
              'assets',
            )) ||
            (await handleImageDirectoryRoute(
              req,
              res,
              method,
              parts,
              bookId,
              path.join(bookDir, 'referencias', 'imagens'),
              'references',
              gitRoot !== bookDir ? [path.join(gitRoot, 'referencias', 'imagens')] : [],
            ))
          ) {
            return
          }

          // GET /api/books/:bookId
          if (method === 'GET' && parts.length === 1) {
            const bundle = await loadBookBundle(booksRoot, bookId)
            if (!bundle) return sendJson(res, 404, { error: 'Livro não encontrado' })
            return sendJson(res, 200, bundle)
          }

          // PUT /api/books/:bookId/meta
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'meta') {
            const meta = await readBody<BookMetaFile>(req)
            const result = await updateBookMeta(booksRoot, bookId, meta)
            return sendJson(res, 200, { ok: true, updatedAt: result.updatedAt })
          }

          // PUT /api/books/:bookId/characters
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'characters') {
            const characters = await readBody<unknown[]>(req)
            await saveCharacters(booksRoot, bookId, characters)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/tags
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'tags') {
            const tags = await readBody<unknown>(req)
            await saveTags(booksRoot, bookId, tags)
            return sendJson(res, 200, { ok: true })
          }

          // GET/PUT /api/books/:bookId/threads
          if (parts[1] === 'threads' && parts.length === 2) {
            if (method === 'GET') {
              const data = await editorialState(booksRoot, bookId)
              return sendJson(res, 200, data)
            }
            if (method === 'PUT') {
              const payload = await readBody<ThreadsFile>(req)
              const next = await withWriteLock('book:'+gitRoot,()=>saveEditorialState(booksRoot,bookId,payload))
              if (!next) return sendJson(res,409,{error:'revision_conflict'})
              emitLiveTopics(['threads'])
              return sendJson(res, 200, { ok: true, ...next })
            }
          }

          // GET/PUT/DELETE /api/books/:bookId/knowledge
          if (parts[1] === 'knowledge') {
            if (method === 'GET' && parts.length === 2) {
              const data = await listKnowledgeFiles(booksRoot, bookId)
              return sendJson(res, 200, data)
            }
            if (method === 'GET' && parts.length === 3 && parts[2] === 'file') {
              const filePath = url.searchParams.get('path') || ''
              const scope =
                url.searchParams.get('scope') === 'collection' ? 'collection' : 'book'
              const file = await readKnowledgeFile(booksRoot, bookId, filePath, scope, wordFormat(filePath) ? { maxChars: 0 } : undefined)
              return sendJson(res, 200, file)
            }
            if (method === 'GET' && parts.length === 3 && parts[2] === 'raw') {
              const filePath = url.searchParams.get('path') || ''
              const scope =
                url.searchParams.get('scope') === 'collection' ? 'collection' : 'book'
              const { buffer, name, ext } = await readKnowledgeBinaryFile(
                booksRoot,
                bookId,
                filePath,
                scope,
              )
              const format = wordFormat(name)
              const mime = format ? wordMimeTypes[format] : ext === '.pdf' ? 'application/pdf' : 'application/octet-stream'
              res.statusCode = 200
              res.setHeader('Content-Type', mime)
              res.setHeader('Content-Disposition', `${format ? "attachment" : "inline"}; filename="${name}"`)
              res.setHeader('Content-Length', String(buffer.length))
              res.end(buffer)
              return
            }
            if (method === 'PUT' && parts.length === 3 && parts[2] === 'file') {
              const body = await readBody<{
                path: string
                content: string
                encoding?: 'utf-8' | 'base64'
                scope?: 'book' | 'collection'
              }>(req)
              const saved =
                body.encoding === 'base64'
                  ? await saveKnowledgeBinaryFile(
                      booksRoot,
                      bookId,
                      body.path,
                      Buffer.from(body.content || '', 'base64'),
                      body.scope,
                    )
                  : await saveKnowledgeFile(
                      booksRoot,
                      bookId,
                      body.path,
                      body.content ?? '',
                      body.scope,
                    )
              emitLiveTopics(['knowledge', 'history'])
              return sendJson(res, 200, saved)
            }
            if (method === 'DELETE' && parts.length === 3 && parts[2] === 'file') {
              const filePath = url.searchParams.get('path') || ''
              const scope =
                url.searchParams.get('scope') === 'collection' ? 'collection' : 'book'
              const result = await deleteKnowledgeFile(booksRoot, bookId, filePath, scope)
              emitLiveTopics(['knowledge', 'history'])
              return sendJson(res, 200, result)
            }
          }

          // POST /api/books/:bookId/export-reader
          if (method === 'POST' && parts.length === 2 && parts[1] === 'export-reader') {
            const body = await readBody<{
              mode?: 'zip' | 'folder' | 'osmo'
              accessCode?: string
              protectCopy?: boolean
            }>(req)
            const opts = {
              projectRoot: process.cwd(),
              dataRoot: projectRoot,
              booksRoot,
              bookId,
              accessCode: body.accessCode?.trim() || undefined,
              protectCopy: Boolean(body.protectCopy),
            }
            if (body.mode === 'folder') {
              const exported = await exportReaderPackageToFolder(opts)
              return sendJson(res, 200, { ok: true, ...exported })
            }
            const { fileName, buffer } = await (body.mode === 'osmo' ? exportEdition : exportReaderPackageAsZip)(opts)
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/zip')
            res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
            res.setHeader('Content-Length', String(buffer.length))
            res.end(buffer)
            return
          }

          // GET /api/books/:bookId/vectors
          if (method === 'GET' && parts.length === 2 && parts[1] === 'vectors') {
            const report = await analyzeBookVectors(booksRoot, bookId)
            return sendJson(res, 200, report)
          }

          // GET /api/books/:bookId/vectors/sync-stream
          if (
            method === 'GET' &&
            parts.length === 3 &&
            parts[1] === 'vectors' &&
            parts[2] === 'sync-stream'
          ) {
            const cfg = await readAppConfig(projectRoot)
            const presetId = cfg.vectorModelPreset || DEFAULT_VECTOR_MODEL_PRESET
            res.writeHead(200, {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache, no-transform',
              Connection: 'keep-alive',
            })
            const emit = (payload: unknown) => {
              if (!res.writableEnded) {
                res.write(`data: ${JSON.stringify(payload)}\n\n`)
              }
            }
            const sub = subscribeToBookVectorSync(booksRoot, bookId, presetId, (progress) => {
              emit({ type: 'progress', ...progress })
            })
            res.on('close', () => {
              sub.unsubscribe()
            })
            try {
              const report = await sub.promise
              emit({ type: 'done', report: {...report,activeJob:undefined} })
            } catch (err) {
              emit({
                type: 'error',
                message: err instanceof Error ? err.message : 'Falha ao indexar vetores',
              })
            } finally {
              sub.unsubscribe()
              if (!res.writableEnded) res.end()
            }
            return
          }

          // POST /api/books/:bookId/vectors/sync
          if (
            method === 'POST' &&
            parts.length === 3 &&
            parts[1] === 'vectors' &&
            parts[2] === 'sync'
          ) {
            const body = await readBody<{ presetId?: VectorModelPresetId }>(req).catch(
              () => ({}) as { presetId?: VectorModelPresetId },
            )
            const cfg = await readAppConfig(projectRoot)
            const presetId = body.presetId || cfg.vectorModelPreset || DEFAULT_VECTOR_MODEL_PRESET
            const report = await syncBookVectorIndex(booksRoot, bookId, presetId)
            return sendJson(res, 200, report)
          }

          // POST /api/books/:bookId/vectors/search
          if (
            method === 'POST' &&
            parts.length === 3 &&
            parts[1] === 'vectors' &&
            parts[2] === 'search'
          ) {
            const body = await readBody<{
              query: string
              topK?: number
              sourceTypes?: Array<'chapter' | 'concept' | 'knowledge'>
            }>(req)
            const cfg = await readAppConfig(projectRoot)
            const hits = await searchBookVectors(booksRoot, bookId, body.query, {
              topK: body.topK,
              sourceTypes: body.sourceTypes,
              presetId: cfg.vectorModelPreset || DEFAULT_VECTOR_MODEL_PRESET,
            })
            return sendJson(res, 200, { hits })
          }

          // PUT /api/books/:bookId/illustrations
          if (method === 'PUT' && parts.length === 2 && parts[1] === 'illustrations') {
            const illustrations = await readBody<unknown[]>(req)
            await saveIllustrations(booksRoot, bookId, illustrations)
            return sendJson(res, 200, { ok: true })
          }

          // PUT /api/books/:bookId/chapters/:chapterId
          if (method === 'PUT' && parts.length === 3 && parts[1] === 'chapters') {
            const chapterId = sanitizeSegment(parts[2])
            const body = await readBody<ChapterWrite>(req)
            const conflict = await writeStudioChapter(booksRoot, bookId, chapterId, body)
            if (conflict) return sendJson(res, 409, conflict)
            return sendJson(res, 200, { ok: true })
          }

          // DELETE /api/books/:bookId/chapters/:chapterId
          if (method === 'DELETE' && parts.length === 3 && parts[1] === 'chapters') {
            const chapterId = sanitizeSegment(parts[2])
            await withWriteLock(`book:${gitRoot}`, () => deleteChapter(booksRoot, bookId, chapterId, true))
            return sendJson(res, 200, { ok: true })
          }

          return sendJson(res, 404, { error: 'Rota não encontrada' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Erro interno'
          return sendJson(res, 500, { error: message })
        }
      })
      return {
        async handleRequest(req, res) {
          const rawUrl = req.url || '/'
          const parsed = new URL(rawUrl, apiBaseUrl)
          const pathname = parsed.pathname

          for (const mount of mounts) {
            if (pathname === mount.prefix || pathname.startsWith(`${mount.prefix}/`)) {
              const strippedPath = pathname.slice(mount.prefix.length) || '/'
              const prevUrl = req.url
              req.url = `${strippedPath}${parsed.search}`
              try {
                await mount.handler(req, res)
              } finally {
                req.url = prevUrl
              }
              return true
            }
          }
          return false
        },
      }
}
