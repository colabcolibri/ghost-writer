import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  CornerUpLeft,
  Eye,
  EyeOff,
  History,
  ImagePlus,
  Layers,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Plug,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import {
  AppConfirmDialog,
  AppDictationButton,
  Badge,
  Button,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components'
import { useLiveSync } from '@/hooks/use-live-sync'
import { useI18n } from '@/i18n'
import {
  buildMessageExcerpt,
  buildQuotedMessagesPrompt,
  deriveThreadTitle,
  loadAgentPrefs,
  loadAgentThreads,
  loadCachedModels,
  saveAgentPrefs,
  finalizeChatMessage,
  saveAgentThreads,
  saveCachedModels,
  type ChatMessage,
  type QuotedChatMessage,
  type SavedAgentThread,
} from '@/lib/agent-chat-store'
import {
  agentRepository,
  type AgentChatAttachment,
  type AgentModelOption,
  type AgentStreamEvent,
  type AgentProviderId,
  type AgentProviderStatus,
  type AgentSubtaskRecord,
  type StudioContextPayload,
} from '@/lib/agent-repository'
import { formatRelativeDate } from '@/lib/text-metrics'
import { createId } from '@/lib/utils'
import {
  computeThreadWorkStatus,
  type AgentWorkStatus,
} from './agent-work-status'
import {
  ChatAttachmentStrip,
  type PendingChatAttachment,
} from './ChatAttachmentStrip'
import { ChatMarkdown } from './ChatMarkdown'
import { ChatQuotedMessagesStrip } from './ChatQuotedMessagesStrip'
import { ProviderConnectDialog } from './ProviderConnectDialog'
import { SubtaskActivityBar } from './SubtaskActivityBar'
import { ToolActivityList } from './ToolActivityList'

export interface QueuedAgentPrompt {
  id: number
  prompt: string
  displayLabel?: string
}

interface StudioAgentDrawerProps {
  open: boolean
  onToggle: () => void
  onClose: () => void
  context: StudioContextPayload
  queuedPrompt: QueuedAgentPrompt | null
  onConsumeQueuedPrompt: () => void
  onNavigateGwLink?: (href: string) => void
}

interface PersistedActiveRun {
  runId: string
  threadId: string
  assistantMsgId: string
}

function activeThreadStorageKey(bookKey: string): string {
  return `atelie:agent-active-thread:${bookKey}`
}

function activeRunStorageKey(bookKey: string): string {
  return `atelie:agent-active-run:${bookKey}`
}

function draftStorageKey(bookKey: string): string {
  return `atelie:agent-draft:${bookKey}`
}

function loadDraft(bookKey: string): string {
  try {
    return window.localStorage.getItem(draftStorageKey(bookKey)) || ''
  } catch {
    return ''
  }
}

function saveDraft(bookKey: string, value: string): void {
  try {
    if (value) {
      window.localStorage.setItem(draftStorageKey(bookKey), value)
    } else {
      window.localStorage.removeItem(draftStorageKey(bookKey))
    }
  } catch {
    // ignore
  }
}

function draftAttachmentsStorageKey(bookKey: string): string {
  return `gw:agent-draft-attachments:v1:${bookKey || '__global__'}`
}

function loadDraftAttachments(bookKey: string): PendingChatAttachment[] {
  try {
    const raw = window.localStorage.getItem(draftAttachmentsStorageKey(bookKey))
    if (!raw) return []
    const parsed = JSON.parse(raw) as AgentChatAttachment[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((att) => Boolean(att && typeof att.id === 'string' && typeof att.url === 'string'))
      .slice(0, 8)
      .map((att) => ({
        localId: att.id,
        name: att.name || 'imagem.png',
        previewUrl: att.url,
        status: 'ready' as const,
        attachment: att,
      }))
  } catch {
    return []
  }
}

function saveDraftAttachments(bookKey: string, items: PendingChatAttachment[]): void {
  try {
    const ready = items
      .filter((item): item is PendingChatAttachment & { attachment: AgentChatAttachment } =>
        item.status === 'ready' && Boolean(item.attachment),
      )
      .map((item) => item.attachment)
    if (ready.length > 0) {
      window.localStorage.setItem(draftAttachmentsStorageKey(bookKey), JSON.stringify(ready))
    } else {
      window.localStorage.removeItem(draftAttachmentsStorageKey(bookKey))
    }
  } catch {
    // ignore storage errors
  }
}

function loadActiveThreadId(bookKey: string): string | null {
  try {
    return window.localStorage.getItem(activeThreadStorageKey(bookKey))
  } catch {
    return null
  }
}

function saveActiveThreadId(bookKey: string, threadId: string | null): void {
  try {
    if (threadId) {
      window.localStorage.setItem(activeThreadStorageKey(bookKey), threadId)
    } else {
      window.localStorage.removeItem(activeThreadStorageKey(bookKey))
    }
  } catch {
    // ignore
  }
}

function loadActiveRun(bookKey: string): PersistedActiveRun | null {
  try {
    const raw = window.localStorage.getItem(activeRunStorageKey(bookKey))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PersistedActiveRun>
    if (parsed.runId && parsed.threadId && parsed.assistantMsgId) {
      return parsed as PersistedActiveRun
    }
    return null
  } catch {
    return null
  }
}

function saveActiveRun(bookKey: string, run: PersistedActiveRun): void {
  try {
    window.localStorage.setItem(activeRunStorageKey(bookKey), JSON.stringify(run))
  } catch {
    // ignore
  }
}

function clearActiveRun(bookKey: string): void {
  try {
    window.localStorage.removeItem(activeRunStorageKey(bookKey))
  } catch {
    // ignore
  }
}

export function StudioAgentDrawer({
  open,
  onToggle,
  onClose,
  context,
  queuedPrompt,
  onConsumeQueuedPrompt,
  onNavigateGwLink,
}: StudioAgentDrawerProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const bookKey = context.bookId || '__global__'

  const initialPrefs = useMemo(() => loadAgentPrefs(), [])
  const [providers, setProviders] = useState<AgentProviderStatus[]>([])
  const [loadingProviders, setLoadingProviders] = useState(true)
  const [providerId, setProviderId] = useState<AgentProviderId>(
    initialPrefs.providerId || 'agy',
  )
  const [models, setModels] = useState<AgentModelOption[]>(() => {
    const cached = loadCachedModels(initialPrefs.providerId || 'agy')
    return cached?.models ?? []
  })
  const [loadingModels, setLoadingModels] = useState(false)
  const [modelPickerOpen, setModelPickerOpen] = useState(false)
  const [expandedWindow, setExpandedWindow] = useState(false)
  const [model, setModel] = useState<string>(
    initialPrefs.modelByProvider[initialPrefs.providerId || 'agy'] || 'auto',
  )
  const [connectOpen, setConnectOpen] = useState(false)
  const [historyListOpen, setHistoryListOpen] = useState(false)
  const [subtasksPanelOpen, setSubtasksPanelOpen] = useState(false)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)
  const [includeContext, setIncludeContext] = useState(true)

  const [savedThreads, setSavedThreads] = useState<SavedAgentThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [bookSubtasks, setBookSubtasks] = useState<AgentSubtaskRecord[]>([])
  const wokenSubtasksRef = useRef<Set<string>>(new Set())
  const [pendingDeleteThread, setPendingDeleteThread] = useState<SavedAgentThread | null>(null)
  const [pendingDeliverBatch, setPendingDeliverBatch] = useState<AgentSubtaskRecord[] | null>(null)
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [quotedMessages, setQuotedMessages] = useState<QuotedChatMessage[]>([])
  const [draft, setDraft] = useState<string>(() => loadDraft(bookKey))
  const [interimSpeech, setInterimSpeech] = useState('')
  const [dictationListening, setDictationListening] = useState(false)
  const [dictationStopSignal, setDictationStopSignal] = useState(0)
  const [speechError, setSpeechError] = useState<string | null>(null)
  const [streaming, setStreaming] = useState(false)
  const [pendingAttachments, setPendingAttachments] = useState<PendingChatAttachment[]>(() =>
    loadDraftAttachments(bookKey),
  )
  const [dragOverComposer, setDragOverComposer] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const activeRunIdRef = useRef<string | null>(null)
  const pageUnloadingRef = useRef(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const isNearBottomRef = useRef(true)
  const consumedPromptIdRef = useRef<number | null>(null)
  const scrolledThreadRef = useRef<string | null | undefined>(undefined)

  const userTouchedPrefsRef = useRef(false)

  // Hydrate durable server-side preferences (~/.gw/agent-prefs.json) on mount
  useEffect(() => {
    let cancelled = false
    void agentRepository
      .getPrefs()
      .then((serverPrefs) => {
        if (cancelled || userTouchedPrefsRef.current) return
        const localPrefs = loadAgentPrefs()
        const resolvedProvider = serverPrefs.providerId || localPrefs.providerId || 'agy'
        const mergedModels = {
          ...localPrefs.modelByProvider,
          ...serverPrefs.modelByProvider,
        }
        const resolvedModel = mergedModels[resolvedProvider] || 'auto'

        saveAgentPrefs({
          providerId: resolvedProvider,
          modelForProvider: { providerId: resolvedProvider, model: resolvedModel },
        })
        setProviderId(resolvedProvider)
        setModel(resolvedModel)
      })
      .catch(() => {
        // fallback silently to localStorage prefs
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Persist user's chosen provider & model explicitly (localStorage + ~/.gw/agent-prefs.json)
  const handleSelectProvider = useCallback((nextProvider: AgentProviderId) => {
    userTouchedPrefsRef.current = true
    const prefs = saveAgentPrefs({ providerId: nextProvider })
    void agentRepository.savePrefs({ providerId: nextProvider }).catch(() => undefined)
    setProviderId(nextProvider)
    const savedModel = prefs.modelByProvider[nextProvider] || 'auto'
    setModel(savedModel)
    const cached = loadCachedModels(nextProvider)
    setModels(cached?.models ?? [])
    setSessionId(undefined)
  }, [])

  const handleSelectModel = useCallback(
    (nextModel: string) => {
      userTouchedPrefsRef.current = true
      setModel(nextModel)
      saveAgentPrefs({ modelForProvider: { providerId, model: nextModel } })
      void agentRepository
        .savePrefs({ modelForProvider: { providerId, model: nextModel } })
        .catch(() => undefined)
    },
    [providerId],
  )

  const applyStreamEvent = useCallback((assistantMsgId: string, event: AgentStreamEvent) => {
    if (event.type === 'session') {
      setSessionId(event.sessionId)
      return
    }
    if (event.type === 'tool') {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== assistantMsgId) return m
          const existing = m.tools || []
          if (event.stepId) {
            const idx = existing.findIndex((tItem) => tItem.stepId === event.stepId)
            if (idx >= 0) {
              const nextTools = [...existing]
              nextTools[idx] = {
                ...nextTools[idx],
                name: event.name || nextTools[idx].name,
                detail: event.detail ?? nextTools[idx].detail,
                status: event.status ?? nextTools[idx].status,
                input: event.input ?? nextTools[idx].input,
                output: event.output ?? nextTools[idx].output,
                durationMs: event.durationMs ?? nextTools[idx].durationMs,
              }
              return { ...m, tools: nextTools }
            }
          }
          return {
            ...m,
            tools: [
              ...existing,
              {
                id: createId('tool'),
                stepId: event.stepId,
                name: event.name,
                detail: event.detail,
                status: event.status,
                input: event.input,
                output: event.output,
                durationMs: event.durationMs,
              },
            ],
          }
        }),
      )
      return
    }
    if (event.type === 'text') {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId ? { ...m, content: `${m.content}${event.delta}` } : m,
        ),
      )
      return
    }
    if (event.type === 'error') {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId ? finalizeChatMessage(m, { error: event.message }) : m,
        ),
      )
      return
    }
    if (event.type === 'done') {
      if (event.sessionId) setSessionId(event.sessionId)
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? finalizeChatMessage(m) : m)),
      )
    }
  }, [])

  // Load saved threads when book changes & re-attach to any running background agent
  useEffect(() => {
    setDraft(loadDraft(bookKey))
    abortRef.current?.abort()
    abortRef.current = null
    activeRunIdRef.current = null

    const loaded = loadAgentThreads(bookKey)
    setSavedThreads(loaded)

    const pendingRun = loadActiveRun(bookKey)
    const savedThreadId = loadActiveThreadId(bookKey)
    const targetThread =
      (pendingRun && loaded.find((tr) => tr.id === pendingRun.threadId)) ||
      (savedThreadId && loaded.find((tr) => tr.id === savedThreadId)) ||
      loaded[0] ||
      null

    if (!targetThread) {
      setActiveThreadId(null)
      setSessionId(undefined)
      setMessages([])
      setStreaming(false)
      if (pendingRun) clearActiveRun(bookKey)
      return
    }

    setActiveThreadId(targetThread.id)
    setSessionId(targetThread.sessionId)

    const hasMatchingRun =
      pendingRun &&
      pendingRun.threadId === targetThread.id &&
      targetThread.messages.some((m) => m.id === pendingRun.assistantMsgId)

    if (!hasMatchingRun) {
      setMessages(targetThread.messages.map((m) => (m.streaming ? { ...m, streaming: false } : m)))
      setStreaming(false)
      if (pendingRun) clearActiveRun(bookKey)
      return
    }

    // Reset the target assistant message before replaying buffered SSE events
    setMessages(
      targetThread.messages.map((m) =>
        m.id === pendingRun.assistantMsgId
          ? { ...m, content: '', tools: [], error: undefined, streaming: true }
          : m.streaming
            ? { ...m, streaming: false }
            : m,
      ),
    )
    setStreaming(true)
    activeRunIdRef.current = pendingRun.runId

    const controller = new AbortController()
    abortRef.current = controller

    void (async () => {
      try {
        const result = await agentRepository.attachRunStream(
          pendingRun.runId,
          (event) => applyStreamEvent(pendingRun.assistantMsgId, event),
          controller.signal,
        )
        if (result === 'not_found') {
          clearActiveRun(bookKey)
        } else {
          clearActiveRun(bookKey)
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          clearActiveRun(bookKey)
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          activeRunIdRef.current = null
          setStreaming(false)
          setMessages((prev) =>
            prev.map((m) => (m.streaming ? finalizeChatMessage(m) : m)),
          )
        }
      }
    })()

    return () => {
      controller.abort()
    }
  }, [bookKey, applyStreamEvent])

  useEffect(() => {
    const handleBeforeUnload = () => {
      pageUnloadingRef.current = true
      abortRef.current?.abort()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [])

  useEffect(() => {
    setPendingAttachments(loadDraftAttachments(bookKey))
  }, [bookKey])

  useEffect(() => {
    saveActiveThreadId(bookKey, activeThreadId)
  }, [bookKey, activeThreadId])

  useEffect(() => {
    saveDraft(bookKey, draft)
  }, [bookKey, draft])

  useEffect(() => {
    saveDraftAttachments(bookKey, pendingAttachments)
  }, [bookKey, pendingAttachments])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 152)}px`
  }, [draft, open])

  useEffect(() => {
    if (!open) return
    const raf = window.requestAnimationFrame(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      const len = el.value.length
      el.setSelectionRange(len, len)
    })
    return () => window.cancelAnimationFrame(raf)
  }, [open])

  // Persist active thread whenever messages or sessionId change
  useEffect(() => {
    if (!activeThreadId || messages.length === 0) return
    const firstUser = messages.find((m) => m.role === 'user')
    const title = firstUser
      ? deriveThreadTitle(firstUser.content, firstUser.displayLabel)
      : t('agent.newChat')
    const now = new Date().toISOString()

    setSavedThreads((prev) => {
      const existing = prev.find((tr) => tr.id === activeThreadId)
      const updated: SavedAgentThread = {
        id: activeThreadId,
        bookId: bookKey,
        title: existing?.title || title,
        providerId,
        model,
        sessionId,
        updatedAt: now,
        messages,
      }
      const next = [updated, ...prev.filter((tr) => tr.id !== activeThreadId)]
      saveAgentThreads(bookKey, next)
      return next
    })
  }, [activeThreadId, messages, sessionId, providerId, model, bookKey, t])

  const refreshProviders = useCallback(async () => {
    setLoadingProviders(true)
    try {
      const list = await agentRepository.listProviders()
      setProviders(list)
      setProviderId((prev) => {
        const current = list.find((p) => p.id === prev)
        let next = prev
        if (!(current?.installed && current.authenticated)) {
          const ready = list.find((p) => p.installed && p.authenticated)
          if (ready) next = ready.id
          else {
            const installed = list.find((p) => p.installed)
            if (installed) next = installed.id
          }
        }
        if (next !== prev) {
          const savedModel = loadAgentPrefs().modelByProvider[next] || 'auto'
          setModel(savedModel)
        }
        return next
      })
    } catch {
      // keep UI resilient
    } finally {
      setLoadingProviders(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      void refreshProviders()
    }
  }, [open, refreshProviders])

  useEffect(() => {
    if (!open || historyListOpen) return
    const viewport = bottomRef.current?.closest('[data-slot="scroll-area-viewport"]') as
      | HTMLElement
      | null
      | undefined
    if (!viewport) return

    const updateNearBottom = () => {
      const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight
      const near = distance <= 80
      isNearBottomRef.current = near
      setShowScrollToBottom(!near && viewport.scrollHeight > viewport.clientHeight + 80)
    }

    updateNearBottom()
    viewport.addEventListener('scroll', updateNearBottom, { passive: true })
    return () => viewport.removeEventListener('scroll', updateNearBottom)
  }, [open, historyListOpen, activeThreadId, messages.length])

  useEffect(() => {
    if (!open || historyListOpen) return
    const threadKey = activeThreadId ?? '__empty__'
    if (scrolledThreadRef.current !== threadKey) {
      scrolledThreadRef.current = threadKey
      isNearBottomRef.current = true
      setShowScrollToBottom(false)
      const raf = window.requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' })
      })
      return () => window.cancelAnimationFrame(raf)
    }
  }, [open, historyListOpen, activeThreadId])

  useEffect(() => {
    if (!open || historyListOpen) return
    const last = messages[messages.length - 1]
    if (!last && !streaming) return
    // Only auto-scroll if the user is already near the bottom (sticky scroll)
    if (
      scrolledThreadRef.current === (activeThreadId ?? '__empty__') &&
      isNearBottomRef.current
    ) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, streaming])

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === providerId) ?? null,
    [providers, providerId],
  )

  const refreshModels = useCallback(
    async (targetProvider: AgentProviderId, force = false, silent = false) => {
      if (!silent) setLoadingModels(true)
      try {
        const list = await agentRepository.listModels(targetProvider, force)
        setModels(list)
        if (list.length > 0) {
          saveCachedModels(targetProvider, list)
        }
      } catch {
        if (!silent) setModels([])
      } finally {
        if (!silent) setLoadingModels(false)
      }
    },
    [],
  )

  useEffect(() => {
    if (!open || !activeProvider?.installed) {
      return
    }
    const cached = loadCachedModels(providerId)
    if (cached && cached.models.length > 0) {
      // Instant 0ms hydration from persistent cache — no loading flicker!
      setModels(cached.models)
      setLoadingModels(false)
      if (cached.isStale) {
        void refreshModels(providerId, false, true)
      }
      return
    }
    void refreshModels(providerId, false, false)
  }, [open, providerId, activeProvider?.installed, refreshModels])

  const availableModels = useMemo(() => {
    const base = [{ id: 'auto', label: t('agent.modelAuto') }, ...models]
    // Always preserve user's persisted model option even before full list finishes refreshing
    if (model !== 'auto' && !base.some((m) => m.id === model)) {
      base.push({ id: model, label: model })
    }
    return base
  }, [models, model, t])

  const isProviderReady = Boolean(activeProvider?.installed && activeProvider?.authenticated)

  const handleStop = useCallback(() => {
    if (activeRunIdRef.current) {
      void agentRepository.stopRun(activeRunIdRef.current)
      activeRunIdRef.current = null
    }
    clearActiveRun(bookKey)
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    setMessages((prev) => prev.map((m) => (m.streaming ? finalizeChatMessage(m) : m)))
  }, [bookKey])

  const sendMessage = useCallback(
    async (
      promptText: string,
      displayLabel?: string,
      attachments?: AgentChatAttachment[],
      quotes?: QuotedChatMessage[],
    ) => {
      const clean = promptText.trim()
      const validAttachments = attachments && attachments.length > 0 ? attachments : undefined
      const validQuotes = quotes && quotes.length > 0 ? quotes : undefined
      if ((!clean && !validAttachments) || streaming) return
      const effectivePrompt = buildQuotedMessagesPrompt(
        validQuotes,
        clean || t('agent.imageOnlyPrompt'),
        isEn,
      )

      // Handle /model slash command right inside the chat
      if (!validAttachments && (clean === '/model' || clean === '/models')) {
        setDraft('')
        setHistoryListOpen(false)
        setModelPickerOpen(true)
        if (models.length === 0 && !loadingModels) {
          void refreshModels(providerId, true)
        }
        return
      }
      if (!validAttachments && clean.startsWith('/model ')) {
        const requested = clean.slice('/model '.length).trim()
        if (requested) {
          handleSelectModel(requested)
          setDraft('')
          setModelPickerOpen(false)
        }
        return
      }

      setModelPickerOpen(false)

      const threadId = activeThreadId || createId('chat')
      if (!activeThreadId) {
        setActiveThreadId(threadId)
      }
      setHistoryListOpen(false)

      const userMsgId = createId('msg')
      const assistantMsgId = createId('msg')

      setMessages((prev) => [
        ...prev,
        {
          id: userMsgId,
          role: 'user',
          content: clean,
          displayLabel,
          quotedMessages: validQuotes,
          attachments: validAttachments,
        },
        {
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          tools: [],
          streaming: true,
        },
      ])
      setDraft('')
      isNearBottomRef.current = true
      setStreaming(true)

      const runId = createId('run')
      activeRunIdRef.current = runId
      saveActiveRun(bookKey, { runId, threadId, assistantMsgId })

      const controller = new AbortController()
      abortRef.current = controller

      try {
        await agentRepository.streamChat(
          {
            runId,
            providerId,
            model: model !== 'auto' ? model : undefined,
            prompt: effectivePrompt,
            sessionId,
            context: includeContext
              ? { ...context, threadId, locale }
              : { threadId, locale },
            attachments: validAttachments,
          },
          (event) => applyStreamEvent(assistantMsgId, event),
          controller.signal,
        )
        clearActiveRun(bookKey)
      } catch (err) {
        const isAbortOrUnload =
          pageUnloadingRef.current || (err instanceof Error && err.name === 'AbortError')
        if (!isAbortOrUnload) {
          clearActiveRun(bookKey)
          const rawMsg = err instanceof Error ? err.message : t('agent.streamError')
          const isStreamDisconnect = /error in input stream|network error|failed to fetch|load failed/i.test(
            rawMsg,
          )
          const message = isStreamDisconnect
            ? isEn
              ? 'Connection to the server was interrupted (possible GW restart). You can continue normally.'
              : 'Conexão com o servidor interrompida (possível reinício do GW). Você pode continuar normalmente.'
            : rawMsg
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? finalizeChatMessage(m, { error: message }) : m,
            ),
          )
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          activeRunIdRef.current = null
          setStreaming(false)
          setMessages((prev) =>
            prev.map((m) => (m.streaming ? finalizeChatMessage(m) : m)),
          )
        }
      }
    },
    [
      activeThreadId,
      streaming,
      providerId,
      model,
      models.length,
      loadingModels,
      refreshModels,
      handleSelectModel,
      sessionId,
      includeContext,
      context,
      locale,
      t,
    ],
  )

  useEffect(() => {
    if (!open || !queuedPrompt) return
    if (consumedPromptIdRef.current === queuedPrompt.id) return
    if (loadingProviders) return
    consumedPromptIdRef.current = queuedPrompt.id
    onConsumeQueuedPrompt()
    setDraft(queuedPrompt.prompt)
    if (!isProviderReady) {
      setConnectOpen(true)
    }
  }, [open, queuedPrompt, loadingProviders, isProviderReady, onConsumeQueuedPrompt])

  const refreshSubtasks = useCallback(async () => {
    try {
      const list = await agentRepository.listSubtasks(
        context.bookId ? { bookId: context.bookId } : undefined,
      )
      setBookSubtasks(list)
    } catch {
      // Keep chat resilient if subtasks endpoint is unavailable
    }
  }, [context.bookId])

  const subtasks = useMemo(
    () => (activeThreadId ? bookSubtasks.filter((st) => st.threadId === activeThreadId) : []),
    [bookSubtasks, activeThreadId],
  )

  const activeWorkSummary = useMemo(
    () =>
      computeThreadWorkStatus({
        isStreaming: streaming,
        messages,
        subtasks,
      }),
    [streaming, messages, subtasks],
  )

  const renderWorkStatusBadge = useCallback(
    (status: AgentWorkStatus, runningSubtasks = 0) => {
      if (status === 'idle') return null
      if (status === 'running') {
        return (
          <Badge
            variant="outline"
            className="gap-1 border-sky-500/35 bg-sky-500/10 px-1.5 py-0 text-[10px] font-medium text-sky-600 dark:text-sky-400"
          >
            <Loader2 className="size-2.5 animate-spin" />
            {runningSubtasks > 0
              ? t('agent.workStatusRunningWithSubtasks', { count: runningSubtasks })
              : t('agent.workStatusRunning')}
          </Badge>
        )
      }
      if (status === 'pending') {
        return (
          <Badge
            variant="outline"
            className="gap-1 border-amber-500/35 bg-amber-500/10 px-1.5 py-0 text-[10px] font-medium text-amber-600 dark:text-amber-400"
          >
            <Clock className="size-2.5" />
            {t('agent.workStatusPending')}
          </Badge>
        )
      }
      if (status === 'error') {
        return (
          <Badge
            variant="outline"
            className="gap-1 border-rose-500/35 bg-rose-500/10 px-1.5 py-0 text-[10px] font-medium text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="size-2.5" />
            {t('agent.workStatusError')}
          </Badge>
        )
      }
      return (
        <Badge
          variant="outline"
          className="gap-1 border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
        >
          <CheckCircle2 className="size-2.5" />
          {t('agent.workStatusDone')}
        </Badge>
      )
    },
    [t],
  )

  useEffect(() => {
    void refreshSubtasks()
  }, [refreshSubtasks])

  useLiveSync(['subtasks'], () => {
    void refreshSubtasks()
  })

  const pendingInboxSubtasks = useMemo(
    () =>
      activeThreadId
        ? subtasks.filter(
            (st) =>
              st.threadId === activeThreadId &&
              st.source !== 'native' &&
              st.status === 'done' &&
              !st.deliveredToParent,
          )
        : [],
    [subtasks, activeThreadId],
  )

  const runningThreadSubtasksCount = useMemo(
    () =>
      activeThreadId
        ? subtasks.filter((st) => st.threadId === activeThreadId && st.status === 'running').length
        : 0,
    [subtasks, activeThreadId],
  )

  const deliverQueuedSubtasks = useCallback(
    (batch: AgentSubtaskRecord[]) => {
      if (batch.length === 0 || streaming || !isProviderReady) return
      for (const st of batch) {
        wokenSubtasksRef.current.add(st.id)
      }
      if (batch.length === 1) {
        const only = batch[0]
        void sendMessage(
          t('agent.subtaskAutoWakePrompt', {
            title: only.title,
            role: only.role,
          }),
          `✓ ${only.role}: ${only.title}`,
        )
        return
      }
      const listSummary = batch.map((st) => `- ${st.role}: ${st.title}`).join('\n')
      const prompt = isEn
        ? `${batch.length} background subtasks finished and were delivered to this thread's inbox:\n${listSummary}\n\nPlease review all delivered results together and summarize the outcome cleanly.`
        : `${batch.length} sub-tasks em background foram concluídas e entregues acumuladas na fila desta conversa:\n${listSummary}\n\nPor favor, consolide todos os resultados entregues e apresente um resumo claro.`
      const displayLabel = isEn
        ? `✓ ${batch.length} subtasks ready from queue`
        : `✓ ${batch.length} sub-tasks entregues da fila`
      void sendMessage(prompt, displayLabel)
    },
    [streaming, isProviderReady, sendMessage, t, isEn],
  )

  // Batch inbox auto-delivery: never interrupts while the user is typing/dictating or while
  // other parallel subtasks are still running. Once idle, delivers the accumulated batch together.
  useEffect(() => {
    if (!activeThreadId || streaming || !isProviderReady || !open) return
    if (draft.trim() || interimSpeech.trim() || dictationListening) return
    if (runningThreadSubtasksCount > 0) return

    const unwoken = pendingInboxSubtasks.filter((st) => !wokenSubtasksRef.current.has(st.id))
    if (unwoken.length === 0) return

    const timer = window.setTimeout(() => {
      deliverQueuedSubtasks(unwoken)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [
    activeThreadId,
    streaming,
    isProviderReady,
    open,
    draft,
    interimSpeech,
    dictationListening,
    runningThreadSubtasksCount,
    pendingInboxSubtasks,
    deliverQueuedSubtasks,
  ])

  function handleNewConversation() {
    handleStop()
    setActiveThreadId(null)
    setSessionId(undefined)
    setMessages([])
    setHistoryListOpen(false)
  }

  function handleSelectSavedThread(thread: SavedAgentThread) {
    handleStop()
    setActiveThreadId(thread.id)
    setSessionId(thread.sessionId)
    setMessages(thread.messages)
    setHistoryListOpen(false)
  }

  function handleDeleteSavedThread(id: string) {
    setSavedThreads((prev) => {
      const next = prev.filter((tr) => tr.id !== id)
      saveAgentThreads(bookKey, next)
      return next
    })
    if (activeThreadId === id) {
      setActiveThreadId(null)
      setSessionId(undefined)
      setMessages([])
    }
  }

  const handleAddImageFiles = useCallback(
    (incomingFiles: File[]) => {
      const imageFiles = incomingFiles
        .filter((file) => file.type.startsWith('image/'))
        .slice(0, 8)
      if (imageFiles.length === 0) return

      const created: Array<{ file: File; entry: PendingChatAttachment }> = imageFiles.map(
        (file, idx) => {
          const ext = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'
          const name = file.name && file.name !== 'image.png'
            ? file.name
            : `imagem-${Date.now().toString(36)}-${idx + 1}.${ext}`
          return {
            file: new File([file], name, { type: file.type || 'image/png' }),
            entry: {
              localId: createId('img'),
              name,
              previewUrl: URL.createObjectURL(file),
              status: 'uploading',
            },
          }
        },
      )

      setPendingAttachments((prev) => [...prev, ...created.map((c) => c.entry)].slice(0, 8))

      for (const { file, entry } of created) {
        void agentRepository
          .uploadAttachment(file)
          .then((uploaded) => {
            setPendingAttachments((prev) =>
              prev.map((item) =>
                item.localId === entry.localId
                  ? { ...item, status: 'ready', attachment: uploaded }
                  : item,
              ),
            )
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : t('agent.imageUploadError')
            setPendingAttachments((prev) =>
              prev.map((item) =>
                item.localId === entry.localId
                  ? { ...item, status: 'error', error: msg }
                  : item,
              ),
            )
          })
      }
    },
    [t],
  )

  const handleRemovePendingAttachment = useCallback((localId: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((item) => item.localId === localId)
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((item) => item.localId !== localId)
    })
  }, [])

  const handleComposerPaste = useCallback(
    (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = Array.from(event.clipboardData?.items ?? [])
      const imageFiles = items
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter((file): file is File => Boolean(file))
      if (imageFiles.length === 0) return

      const plainText = event.clipboardData?.getData('text/plain') || ''
      if (!plainText.trim()) {
        event.preventDefault()
      }
      handleAddImageFiles(imageFiles)
    },
    [handleAddImageFiles],
  )

  const handleComposerDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault()
      setDragOverComposer(false)
      const files = Array.from(event.dataTransfer?.files ?? [])
      if (files.length > 0) {
        handleAddImageFiles(files)
      }
    },
    [handleAddImageFiles],
  )

  const hasUploadingAttachments = pendingAttachments.some((a) => a.status === 'uploading')
  const readyAttachments = pendingAttachments
    .filter((a): a is PendingChatAttachment & { attachment: AgentChatAttachment } =>
      a.status === 'ready' && Boolean(a.attachment),
    )
    .map((a) => a.attachment)

  function handleSendDraft() {
    if (hasUploadingAttachments) return
    const combined = interimSpeech
      ? draft.trim()
        ? `${draft.trimEnd()} ${interimSpeech}`
        : interimSpeech
      : draft
    if (!combined.trim() && readyAttachments.length === 0) return
    setDictationStopSignal((n) => n + 1)
    setInterimSpeech('')
    if (isProviderReady) {
      const attachmentsToSend = readyAttachments.length > 0 ? [...readyAttachments] : undefined
      for (const item of pendingAttachments) {
        if (item.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl)
        }
      }
      setPendingAttachments([])
      const quotesToSend = quotedMessages.length > 0 ? [...quotedMessages] : undefined
      setQuotedMessages([])
      void sendMessage(combined, undefined, attachmentsToSend, quotesToSend)
    } else {
      setConnectOpen(true)
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSendDraft()
    }
  }

  const starters = isEn
    ? [
        'Start a new Fiction story from scratch (follow gw://guide/book-creation)',
        'Structure a Non-Fiction / Guide / Essay book (follow gw://guide/book-creation)',
        'Review the pacing and rhythm of this chapter without editing yet',
        'Check if the characters here match their profiles',
      ]
    : [
        'Quero começar uma história do zero (Ficção) — siga o playbook gw://guide/book-creation',
        'Quero estruturar um livro de Não-Ficção / Guia / Ensaio — siga o playbook gw://guide/book-creation',
        'Avalie o ritmo e o fluxo deste capítulo antes de editar qualquer coisa',
        'Confira se os personagens aqui estão fiéis às suas fichas',
      ]

  return (
    <>
      {/* Floating Chat Panel (kept mounted while closed to preserve exact scroll position) */}
      <aside
        className={`bg-background fixed right-5 bottom-20 z-50 flex-col overflow-hidden rounded-2xl border shadow-2xl transition-all duration-200 ${
          open ? 'flex' : 'hidden'
        } ${
          expandedWindow
            ? 'h-[calc(100vh-6rem)] w-[min(720px,calc(100vw-2.5rem))]'
            : 'h-[min(780px,calc(100vh-6.5rem))] w-[min(485px,calc(100vw-2.5rem))]'
        }`}
      >
          {/* Top bar */}
          <div className="bg-surface/85 flex items-center gap-2.5 border-b px-3.5 py-2.5">
            <img
              src="./gw-mascot.jpg"
              alt="GW Mascot"
              className="size-9 shrink-0 rounded-xl border border-border/70 object-cover shadow-xs"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              {/* Row 1: Title + actions */}
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-serif text-[15px] leading-tight font-semibold">
                  {t('agent.drawerTitle')}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    type="button"
                    variant={subtasksPanelOpen ? 'secondary' : 'ghost'}
                    size="icon"
                    className="relative size-7"
                    title={t('agent.subtasksToggleTitle')}
                    onClick={() => {
                      setHistoryListOpen(false)
                      setSubtasksPanelOpen((v) => !v)
                    }}
                  >
                    <Layers className="size-3.5" />
                    {subtasks.length > 0 && (
                      <span
                        className={`absolute -top-0.5 -right-0.5 flex min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] font-semibold leading-3.5 ${
                          activeWorkSummary.runningSubtasks > 0
                            ? 'bg-sky-500 text-white'
                            : activeWorkSummary.pendingSubtasks > 0
                              ? 'bg-amber-500 text-white'
                              : 'bg-muted-foreground/80 text-background'
                        }`}
                      >
                        {subtasks.length}
                      </span>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant={historyListOpen ? 'secondary' : 'ghost'}
                    size="icon"
                    className="size-7"
                    title={t('agent.savedThreads')}
                    onClick={() => setHistoryListOpen((v) => !v)}
                  >
                    <History className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    title={t('agent.newChat')}
                    onClick={handleNewConversation}
                  >
                    <MessageSquarePlus className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    title={expandedWindow ? t('common.close') : t('agent.drawerTitle')}
                    onClick={() => setExpandedWindow((v) => !v)}
                  >
                    {expandedWindow ? (
                      <Minimize2 className="size-3.5" />
                    ) : (
                      <Maximize2 className="size-3.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    title={t('common.close')}
                    onClick={onClose}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              </div>

              {/* Row 2: Status pill + connected account */}
              {(activeWorkSummary.status !== 'idle' || activeProvider?.account) && (
                <div className="flex min-w-0 items-center gap-2 text-[11px]">
                  {renderWorkStatusBadge(
                    activeWorkSummary.status,
                    activeWorkSummary.runningSubtasks,
                  )}
                  {activeProvider?.account && (
                    <span className="text-muted-foreground flex min-w-0 items-center gap-1 truncate">
                      <ShieldCheck className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="truncate">{activeProvider.account.label}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Provider + Model selector bar */}
          <div className="bg-surface/40 space-y-1.5 border-b px-4 py-2">
            <div className="flex items-center gap-2">
              <Select
                value={providerId}
                onValueChange={(v) => handleSelectProvider(v as AgentProviderId)}
              >
                <SelectTrigger className="h-8 w-44 shrink-0 overflow-hidden text-xs">
                  <span className="truncate">
                    <SelectValue />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} {p.installed && p.authenticated ? '●' : '○'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={model}
                onValueChange={handleSelectModel}
                disabled={loadingModels && models.length === 0}
              >
                <SelectTrigger className="h-8 min-w-0 flex-1 overflow-hidden text-xs">
                  <span className="truncate">
                    <SelectValue placeholder={t('agent.modelAuto')} />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {availableModels.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.id === 'auto' ? t('agent.modelAuto') : m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                disabled={loadingModels || !activeProvider?.installed}
                onClick={() => void refreshModels(providerId, true)}
                title={t('agent.refreshModels')}
              >
                <RefreshCw className={`size-3.5 ${loadingModels ? 'animate-spin' : ''}`} />
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 gap-1 px-2 text-xs"
                onClick={() => setConnectOpen(true)}
                title={t('agent.connectTitle')}
              >
                <Plug className="size-3.5" />
              </Button>
            </div>

            {loadingModels && (
              <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <Loader2 className="size-3 shrink-0 animate-spin" />
                <span className="truncate">{t('agent.loadingModels')}</span>
              </div>
            )}
          </div>

          {/* Inline /model picker panel */}
          {modelPickerOpen && (
            <div className="bg-surface/90 max-h-60 space-y-2 overflow-y-auto border-b p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{t('agent.modelPickerTitle')}</span>
                <button
                  type="button"
                  onClick={() => setModelPickerOpen(false)}
                  className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              {loadingModels ? (
                <div className="text-muted-foreground flex items-center gap-2 py-4 text-xs">
                  <Loader2 className="size-3.5 animate-spin" />
                  {t('agent.loadingModels')}
                </div>
              ) : availableModels.length <= 1 ? (
                <p className="text-muted-foreground py-2 text-xs">{t('agent.modelPickerEmpty')}</p>
              ) : (
                <div className="space-y-1">
                  {availableModels.map((m) => {
                    const selected = m.id === model
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          handleSelectModel(m.id)
                          setModelPickerOpen(false)
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                          selected
                            ? 'border-primary/40 bg-primary/10 font-medium'
                            : 'bg-card hover:bg-accent/50 border-transparent'
                        }`}
                      >
                        <span className="truncate">{m.label}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {m.id !== 'auto' && (
                            <span className="text-muted-foreground font-mono text-xs opacity-75">
                              {m.id}
                            </span>
                          )}
                          {selected && <Check className="text-primary size-3.5" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

        {/* Saved threads list (when toggled) */}
        {historyListOpen ? (
          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs font-medium">
                  {t('agent.savedThreads')} ({savedThreads.length})
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={handleNewConversation}
                >
                  <MessageSquarePlus className="size-3.5" />
                  {t('agent.newChat')}
                </Button>
              </div>

              {savedThreads.length === 0 ? (
                <p className="text-muted-foreground py-10 text-center text-xs">
                  {t('agent.noSavedThreads')}
                </p>
              ) : (
                <div className="space-y-2">
                  {savedThreads.map((tr) => {
                    const active = tr.id === activeThreadId
                    const trSubtasks = bookSubtasks.filter((st) => st.threadId === tr.id)
                    const trWork = computeThreadWorkStatus({
                      isStreaming: active && streaming,
                      messages: active ? messages : tr.messages,
                      subtasks: trSubtasks,
                    })
                    return (
                      <div
                        key={tr.id}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition-colors ${
                          active ? 'border-primary/40 bg-primary/10' : 'bg-card hover:bg-accent/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSavedThread(tr)}
                          className="min-w-0 flex-1 space-y-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <p className="min-w-0 flex-1 truncate text-xs font-semibold">
                              {tr.title}
                            </p>
                            {renderWorkStatusBadge(trWork.status, trWork.runningSubtasks)}
                          </div>
                          <p className="text-muted-foreground text-xs">
                            {tr.providerId}
                            {tr.model && tr.model !== 'auto' ? ` · ${tr.model}` : ''} ·{' '}
                            {formatRelativeDate(tr.updatedAt, locale)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteThread(tr)}
                          className="text-muted-foreground hover:text-destructive shrink-0 p-1 cursor-pointer"
                          title={t('common.delete')}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </ScrollArea>
        ) : (
          <>
            <SubtaskActivityBar
              subtasks={subtasks}
              open={subtasksPanelOpen}
              onOpenChange={setSubtasksPanelOpen}
              onCancel={(taskId) => {
                void agentRepository.cancelSubtask(taskId).then(refreshSubtasks)
              }}
              onDelete={(taskId) => {
                void agentRepository.deleteSubtask(taskId).then(refreshSubtasks)
              }}
              onNotifyAgent={(task) => {
                setPendingDeliverBatch([task])
              }}
              onOpenGwLink={onNavigateGwLink}
            />
            {/* Messages stream */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <ScrollArea className="min-h-0 flex-1">
              <div className="space-y-4 p-4">
              {!loadingProviders && !isProviderReady && messages.length === 0 ? (
                <div className="bg-card space-y-3 rounded-xl border p-5 text-center">
                  <Plug className="text-primary mx-auto size-6" />
                  <div className="space-y-1">
                    <h4 className="font-serif text-lg font-semibold">
                      {t('agent.setupCardTitle')}
                    </h4>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {t('agent.setupCardDesc')}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setConnectOpen(true)}>
                    {t('agent.connectCta')}
                  </Button>
                </div>
              ) : messages.length === 0 ? (
                <div className="space-y-4 py-6">
                  <div className="space-y-2 text-center">
                    <img
                      src="./gw-mascot.jpg"
                      alt="GW Mascot"
                      className="mx-auto size-16 rounded-2xl border border-border/70 object-cover shadow-md"
                    />
                    <h4 className="font-serif text-lg font-semibold">
                      {t('agent.emptyTitle')}
                    </h4>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {t('agent.emptyDesc')}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {starters.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => void sendMessage(starter)}
                        className="bg-card hover:bg-accent/50 block w-full rounded-xl border px-3.5 py-2.5 text-left text-xs leading-relaxed transition-colors cursor-pointer"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isSystemNotice =
                    msg.role === 'user' && Boolean(msg.displayLabel?.startsWith('✓ '))
                  if (isSystemNotice) {
                    const noticeText = (msg.displayLabel || '').replace(/^✓\s*/, '')
                    return (
                      <div key={msg.id} className="flex justify-center py-0.5">
                        <button
                          type="button"
                          onClick={() => setSubtasksPanelOpen(true)}
                          className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/8 px-3 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="size-3.5 shrink-0" />
                          <span className="truncate">{noticeText}</span>
                        </button>
                      </div>
                    )
                  }
                  const isQuoted = quotedMessages.some((q) => q.id === msg.id)
                  const canQuote = !msg.streaming && Boolean(msg.displayLabel || msg.content)
                  return (
                  <div
                    key={msg.id}
                    data-msg-id={msg.id}
                    className={
                      msg.role === 'user'
                        ? 'group bg-primary/10 ml-6 rounded-2xl rounded-br-sm border border-primary/20 px-3.5 py-2.5'
                        : 'group bg-card mr-2 space-y-2.5 rounded-2xl rounded-bl-sm border px-4 py-3'
                    }
                  >
                    {msg.role === 'user' ? (
                      <div className="space-y-2">
                        {msg.quotedMessages && msg.quotedMessages.length > 0 && (
                          <ChatQuotedMessagesStrip
                            compact
                            quotes={msg.quotedMessages}
                            isEn={isEn}
                            onJumpToMessage={(targetId) => {
                              const el = document.querySelector(`[data-msg-id="${targetId}"]`)
                              el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                            }}
                          />
                        )}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <ChatAttachmentStrip
                            compact
                            items={msg.attachments.map((att) => ({
                              key: att.id,
                              name: att.name,
                              src: att.url,
                            }))}
                          />
                        )}
                        {(msg.displayLabel || msg.content) && (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">
                            {msg.displayLabel || msg.content}
                          </p>
                        )}
                      </div>
                    ) : (
                      <>
                        {msg.tools && msg.tools.length > 0 && (
                          <ToolActivityList
                            tools={msg.tools}
                            isEn={isEn}
                            bookKind={context.bookKind}
                            subtasks={subtasks}
                            onOpenSubtasksHistory={() => setSubtasksPanelOpen(true)}
                          />
                        )}

                        {msg.content ? (
                          <ChatMarkdown content={msg.content} onNavigateGwLink={onNavigateGwLink} />
                        ) : msg.streaming ? (
                          <div className="text-muted-foreground flex items-center gap-2 text-xs">
                            <Loader2 className="size-3.5 animate-spin" />
                            {t('agent.thinking')}
                          </div>
                        ) : null}

                        {msg.error && (
                          <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                            <span>{msg.error}</span>
                          </div>
                        )}
                      </>
                    )}
                    {canQuote && (
                      <div className="mt-1.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setQuotedMessages((prev) =>
                              prev.some((q) => q.id === msg.id)
                                ? prev.filter((q) => q.id !== msg.id)
                                : [
                                    ...prev,
                                    {
                                      id: msg.id,
                                      role: msg.role,
                                      excerpt: buildMessageExcerpt(msg.displayLabel || msg.content),
                                    },
                                  ],
                            )
                            textareaRef.current?.focus()
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] transition-colors ${
                            isQuoted
                              ? 'bg-primary/15 text-primary font-medium'
                              : 'text-muted-foreground/75 hover:bg-muted/70 hover:text-foreground'
                          }`}
                        >
                          <CornerUpLeft className="size-3" />
                          <span>
                            {isQuoted
                              ? isEn
                                ? 'Tagged'
                                : 'Marcada'
                              : isEn
                                ? 'Reply'
                                : 'Responder'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                  )
                })
              )}
              <div ref={bottomRef} />
            </div>
          </ScrollArea>
              {showScrollToBottom && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    isNearBottomRef.current = true
                    setShowScrollToBottom(false)
                    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
                  }}
                  className="bg-background/95 hover:bg-accent text-foreground/85 border-border/80 absolute bottom-3 left-1/2 z-20 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium shadow-md backdrop-blur-xs transition-all"
                >
                  <ArrowDown className="size-3" />
                  {isEn ? 'Jump to bottom' : 'Ir para o final'}
                </button>
              )}
            </div>
          </>
        )}

        {/* Live Context Pill + Composer */}
        <div
          className={`bg-surface/60 space-y-2 border-t p-3 transition-colors ${
            dragOverComposer ? 'bg-primary/5 ring-2 ring-primary/40 ring-inset' : ''
          }`}
          onDragOver={(e) => {
            if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) {
              e.preventDefault()
              setDragOverComposer(true)
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDragOverComposer(false)
            }
          }}
          onDrop={handleComposerDrop}
        >
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              if (files.length > 0) handleAddImageFiles(files)
              e.target.value = ''
            }}
          />

          {context.bookTitle && (
            <div className="flex items-center justify-between gap-2">
              <div className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
                <BookOpen className="size-3.5 shrink-0" />
                <span className="truncate">
                  {includeContext
                    ? `${context.bookTitle}${
                        context.chapterTitle
                          ? ` · ${context.chapterTitle}`
                          : context.activeViewLabel
                            ? ` · ${context.activeViewLabel}`
                            : ''
                      }`
                    : t('agent.contextPaused')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIncludeContext((prev) => !prev)}
                className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 text-xs cursor-pointer"
                title={t('agent.toggleContext')}
              >
                {includeContext ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              </button>
            </div>
          )}

          {pendingInboxSubtasks.length > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
              <span className="truncate font-medium">
                {isEn
                  ? `${pendingInboxSubtasks.length} completed subtask(s) queued`
                  : `${pendingInboxSubtasks.length} sub-task(s) pronta(s) na fila`}
                {runningThreadSubtasksCount > 0
                  ? isEn
                    ? ` · ${runningThreadSubtasksCount} still running`
                    : ` · ${runningThreadSubtasksCount} ainda rodando`
                  : ''}
              </span>
              {!streaming && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 shrink-0 border-amber-500/40 bg-background/80 px-2 text-[11px]"
                  onClick={() => setPendingDeliverBatch(pendingInboxSubtasks)}
                >
                  {isEn ? 'Deliver now' : 'Entregar agora'}
                </Button>
              )}
            </div>
          )}

          {dragOverComposer && (
            <div className="border-primary/40 bg-primary/10 text-primary rounded-lg border border-dashed px-3 py-1.5 text-center text-xs font-medium">
              {t('agent.dropImagesHint')}
            </div>
          )}

          {dictationListening && (
            <div className="bg-destructive/10 text-destructive flex items-center gap-2 rounded-md border border-destructive/25 px-2.5 py-1 text-xs">
              <span className="bg-destructive size-2 animate-pulse rounded-full" />
              <span className="truncate">{t('common.dictatingLive')}</span>
            </div>
          )}

          {speechError && (
            <div className="bg-destructive/10 text-destructive rounded-md border border-destructive/30 px-2.5 py-1 text-xs">
              Ditado indisponível ({speechError}). Verifique a permissão do microfone no navegador.
            </div>
          )}

          {/* Unified full-width composer box (single clean border, no nested wrapper) */}
          <div
            className={`bg-background rounded-xl border transition-all focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15 ${
              dictationListening ? 'border-destructive/50 ring-2 ring-destructive/20' : 'border-input'
            }`}
          >
            {quotedMessages.length > 0 && (
              <div className="px-3 pt-2.5 pb-1">
                <ChatQuotedMessagesStrip
                  quotes={quotedMessages}
                  isEn={isEn}
                  onRemove={(id) =>
                    setQuotedMessages((prev) => prev.filter((q) => q.id !== id))
                  }
                />
              </div>
            )}

            {pendingAttachments.length > 0 && (
              <div className="px-3 pt-2.5 pb-1">
                <ChatAttachmentStrip
                  items={pendingAttachments.map((item) => ({
                    key: item.localId,
                    name: item.name,
                    src: item.attachment?.url || item.previewUrl,
                    status: item.status,
                    error: item.error,
                  }))}
                  onRemove={handleRemovePendingAttachment}
                  onAddMore={
                    pendingAttachments.length < 8
                      ? () => imageInputRef.current?.click()
                      : undefined
                  }
                  addLabel={t('agent.attachImages')}
                  removeLabel={t('agent.removeAttachment')}
                />
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={
                interimSpeech
                  ? draft.trim()
                    ? `${draft.trimEnd()} ${interimSpeech}`
                    : interimSpeech
                  : draft
              }
              onChange={(e) => {
                setInterimSpeech('')
                setDraft(e.target.value)
              }}
              onPaste={handleComposerPaste}
              onKeyDown={handleKeyDown}
              placeholder={t('agent.inputPlaceholder')}
              rows={1}
              className="placeholder:text-muted-foreground block max-h-[140px] min-h-[38px] w-full resize-none overflow-y-auto bg-transparent px-3 pt-2.5 pb-1.5 text-sm leading-relaxed focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 px-2 pb-1.5">
              <div className="flex items-center gap-0.5">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-muted-foreground hover:text-foreground size-7 rounded-lg"
                  title={t('agent.attachImages')}
                  aria-label={t('agent.attachImages')}
                  disabled={pendingAttachments.length >= 8}
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImagePlus className="size-3.5" />
                </Button>
                <AppDictationButton
                  variant="ghost"
                  className="text-muted-foreground hover:text-foreground size-7 rounded-lg [&_svg]:size-3.5"
                  stopSignal={dictationStopSignal}
                  onTranscript={(text) => {
                    setSpeechError(null)
                    setDraft((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text))
                  }}
                  onInterimChange={setInterimSpeech}
                  onListeningChange={setDictationListening}
                  onErrorChange={setSpeechError}
                />
              </div>

              {streaming ? (
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="size-7 shrink-0 rounded-lg"
                  title={t('agent.stop')}
                  onClick={handleStop}
                >
                  <Square className="size-3.5" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  className="size-7 shrink-0 rounded-lg"
                  disabled={
                    hasUploadingAttachments ||
                    (!draft.trim() && !interimSpeech.trim() && readyAttachments.length === 0)
                  }
                  title={t('agent.send')}
                  onClick={handleSendDraft}
                >
                  <Send className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
          </div>
        </aside>

      {/* Floating Mascot Launcher Button (bottom-right, icon-only) */}
      <button
        type="button"
        onClick={onToggle}
        title={`${t('agent.drawerTitle')} (⌘. / Ctrl+.)`}
        aria-label={t('agent.drawerTitle')}
        className={`fixed right-5 bottom-5 z-50 flex size-12 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 shadow-xl transition-all hover:scale-105 active:scale-95 ${
          open
            ? 'border-primary ring-primary/25 ring-4'
            : 'border-border/80 hover:border-primary/60'
        }`}
      >
        <img
          src="./gw-mascot.jpg"
          alt={t('agent.drawerTitle')}
          className="size-full object-cover"
        />
        {streaming && (
          <span className="bg-background/75 absolute inset-0 flex items-center justify-center">
            <Loader2 className="text-primary size-5 animate-spin" />
          </span>
        )}
      </button>

      <ProviderConnectDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        providers={providers}
        onRefresh={refreshProviders}
        onSelectProvider={(id) => handleSelectProvider(id)}
      />

      <AppConfirmDialog
        open={Boolean(pendingDeliverBatch && pendingDeliverBatch.length > 0)}
        onOpenChange={(next) => !next && setPendingDeliverBatch(null)}
        title={
          isEn
            ? 'Deliver completed subtasks now?'
            : 'Entregar sub-tasks prontas agora?'
        }
        description={
          isEn
            ? `You have ${pendingDeliverBatch?.length || 0} completed subtask(s) ready in the queue${
                runningThreadSubtasksCount > 0
                  ? ` (and ${runningThreadSubtasksCount} still running in parallel)`
                  : ''
              }. Delivering now will wake the main agent to process what is ready — any other running subtasks will keep working normally in the background.`
            : `Você tem ${pendingDeliverBatch?.length || 0} sub-task(s) pronta(s) na fila${
                runningThreadSubtasksCount > 0
                  ? ` (e ${runningThreadSubtasksCount} ainda rodando em paralelo)`
                  : ''
              }. Entregar agora vai acordar o agente principal para processar o que já ficou pronto — as outras continuam trabalhando normalmente em background.`
        }
        confirmLabel={isEn ? 'Deliver now' : 'Entregar agora'}
        onConfirm={() => {
          if (pendingDeliverBatch && pendingDeliverBatch.length > 0) {
            deliverQueuedSubtasks(pendingDeliverBatch)
          }
          setPendingDeliverBatch(null)
        }}
      />

      <AppConfirmDialog
        open={Boolean(pendingDeleteThread)}
        onOpenChange={(next) => !next && setPendingDeleteThread(null)}
        title={t('agent.deleteThreadTitle')}
        description={t('agent.deleteThreadDesc', {
          title: pendingDeleteThread?.title || '',
        })}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          if (pendingDeleteThread) {
            handleDeleteSavedThread(pendingDeleteThread.id)
            setPendingDeleteThread(null)
          }
        }}
      />
    </>
  )
}
