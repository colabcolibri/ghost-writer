import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  History,
  Loader2,
  MessageSquarePlus,
  Plug,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import {
  AppConfirmDialog,
  Badge,
  Button,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components'
import { useI18n } from '@/i18n'
import {
  deriveThreadTitle,
  loadAgentThreads,
  loadCachedModels,
  saveAgentThreads,
  saveCachedModels,
  type ChatMessage,
  type SavedAgentThread,
} from '@/lib/agent-chat-store'
import {
  agentRepository,
  type AgentModelOption,
  type AgentProviderId,
  type AgentProviderStatus,
  type StudioContextPayload,
} from '@/lib/agent-repository'
import { formatRelativeDate } from '@/lib/text-metrics'
import { createId } from '@/lib/utils'
import { ChatMarkdown } from './ChatMarkdown'
import { ProviderConnectDialog } from './ProviderConnectDialog'

export interface QueuedAgentPrompt {
  id: number
  prompt: string
  displayLabel?: string
}

interface StudioAgentDrawerProps {
  open: boolean
  onClose: () => void
  context: StudioContextPayload
  queuedPrompt: QueuedAgentPrompt | null
  onConsumeQueuedPrompt: () => void
}

function friendlyToolName(raw: string, isEn: boolean): string {
  const name = raw.replace(/^mcp__[^_]+__/, '').replace(/^gw_/, '')
  const map: Record<string, [string, string]> = {
    get_book_overview: ['Lendo visão geral do livro', 'Reading book overview'],
    get_chapter: ['Lendo capítulo', 'Reading chapter'],
    replace_in_chapter: ['Editando trecho', 'Editing passage'],
    save_chapter: ['Salvando capítulo', 'Saving chapter'],
    get_characters: ['Consultando elenco', 'Checking cast'],
    upsert_character: ['Atualizando personagem', 'Updating character'],
    get_tags: ['Lendo notas', 'Reading notes'],
    add_mark: ['Criando nota', 'Adding note'],
    get_threads: ['Consultando fios & coerência', 'Checking threads & coherence'],
    upsert_thread: ['Mapeando fio', 'Mapping thread'],
    report_coherence_issue: ['Registrando alerta', 'Logging alert'],
    upsert_canon_fact: ['Registrando fato canônico', 'Recording canon fact'],
    update_coherence_issue_status: ['Atualizando alerta', 'Updating alert'],
    search_book: ['Buscando no livro', 'Searching book'],
    search_collection: ['Buscando na coleção', 'Searching collection'],
    history_log: ['Consultando histórico', 'Checking history'],
  }
  const found = map[name]
  if (found) return isEn ? found[1] : found[0]
  return name.replace(/_/g, ' ')
}

export function StudioAgentDrawer({
  open,
  onClose,
  context,
  queuedPrompt,
  onConsumeQueuedPrompt,
}: StudioAgentDrawerProps) {
  const { t, locale } = useI18n()
  const isEn = locale === 'en'
  const bookKey = context.bookId || '__global__'

  const [providers, setProviders] = useState<AgentProviderStatus[]>([])
  const [loadingProviders, setLoadingProviders] = useState(true)
  const [providerId, setProviderId] = useState<AgentProviderId>('agy')
  const [models, setModels] = useState<AgentModelOption[]>([])
  const [loadingModels, setLoadingModels] = useState(false)
  const [modelPickerOpen, setModelPickerOpen] = useState(false)
  const [model, setModel] = useState<string>('auto')
  const [connectOpen, setConnectOpen] = useState(false)
  const [historyListOpen, setHistoryListOpen] = useState(false)
  const [includeContext, setIncludeContext] = useState(true)

  const [savedThreads, setSavedThreads] = useState<SavedAgentThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [pendingDeleteThread, setPendingDeleteThread] = useState<SavedAgentThread | null>(null)
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [streaming, setStreaming] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const consumedPromptIdRef = useRef<number | null>(null)

  // Load saved threads when book changes
  useEffect(() => {
    const loaded = loadAgentThreads(bookKey)
    setSavedThreads(loaded)
    if (loaded.length > 0) {
      const latest = loaded[0]
      setActiveThreadId(latest.id)
      setProviderId(latest.providerId)
      setModel(latest.model || 'auto')
      setSessionId(latest.sessionId)
      setMessages(latest.messages)
    } else {
      setActiveThreadId(null)
      setSessionId(undefined)
      setMessages([])
    }
  }, [bookKey])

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
        if (current?.installed && current.authenticated) return prev
        const ready = list.find((p) => p.installed && p.authenticated)
        if (ready) return ready.id
        const installed = list.find((p) => p.installed)
        return installed?.id ?? prev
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
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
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

  const availableModels = useMemo(
    () => [{ id: 'auto', label: t('agent.modelAuto') }, ...models],
    [models, t],
  )

  useEffect(() => {
    if (!loadingModels && model !== 'auto' && models.length > 0 && !models.some((m) => m.id === model)) {
      setModel('auto')
    }
  }, [loadingModels, models, model])

  const isProviderReady = Boolean(activeProvider?.installed && activeProvider?.authenticated)

  const handleStop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)))
  }, [])

  const sendMessage = useCallback(
    async (promptText: string, displayLabel?: string) => {
      const clean = promptText.trim()
      if (!clean || streaming) return

      // Handle /model slash command right inside the chat
      if (clean === '/model' || clean === '/models') {
        setDraft('')
        setHistoryListOpen(false)
        setModelPickerOpen(true)
        if (models.length === 0 && !loadingModels) {
          void refreshModels(providerId, true)
        }
        return
      }
      if (clean.startsWith('/model ')) {
        const requested = clean.slice('/model '.length).trim()
        if (requested) {
          setModel(requested)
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
      setStreaming(true)

      const controller = new AbortController()
      abortRef.current = controller

      try {
        await agentRepository.streamChat(
          {
            providerId,
            model: model !== 'auto' ? model : undefined,
            prompt: clean,
            sessionId,
            context: includeContext ? { ...context, locale } : undefined,
          },
          (event) => {
            if (event.type === 'session') {
              setSessionId(event.sessionId)
              return
            }
            if (event.type === 'tool') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        tools: [
                          ...(m.tools || []),
                          { id: createId('tool'), name: event.name, detail: event.detail },
                        ],
                      }
                    : m,
                ),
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
                  m.id === assistantMsgId
                    ? { ...m, error: event.message, streaming: false }
                    : m,
                ),
              )
              return
            }
            if (event.type === 'done') {
              if (event.sessionId) setSessionId(event.sessionId)
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m)),
              )
            }
          },
          controller.signal,
        )
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const message = err instanceof Error ? err.message : t('agent.streamError')
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, error: message, streaming: false } : m,
            ),
          )
        }
      } finally {
        abortRef.current = null
        setStreaming(false)
        setMessages((prev) =>
          prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)),
        )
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
    if (isProviderReady) {
      void sendMessage(queuedPrompt.prompt, queuedPrompt.displayLabel)
    } else {
      setDraft(queuedPrompt.prompt)
      setConnectOpen(true)
    }
  }, [open, queuedPrompt, loadingProviders, isProviderReady, onConsumeQueuedPrompt, sendMessage])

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
    setProviderId(thread.providerId)
    setModel(thread.model || 'auto')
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

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (isProviderReady) {
        void sendMessage(draft)
      } else {
        setConnectOpen(true)
      }
    }
  }

  if (!open) return null

  const starters = isEn
    ? [
        'Review the pacing and rhythm of this chapter without editing yet',
        'Suggest 3 ways to deepen the tension in the next scene',
        'Check if the characters here match their profiles',
      ]
    : [
        'Avalie o ritmo e o fluxo deste capítulo antes de editar qualquer coisa',
        'Sugira 3 caminhos criativos para aprofundar a próxima cena',
        'Confira se os personagens aqui estão fiéis às suas fichas',
      ]

  return (
    <>
      <aside className="bg-background fixed top-0 right-0 z-50 flex h-screen w-full max-w-md flex-col border-l shadow-2xl">
        {/* Top bar */}
        <div className="bg-surface/80 flex items-center justify-between gap-2 border-b px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Sparkles className="text-primary size-4 shrink-0" />
              <span className="truncate font-serif text-base font-semibold">
                {t('agent.drawerTitle')}
              </span>
            </div>
            {activeProvider?.account && (
              <p className="text-muted-foreground mt-0.5 flex items-center gap-1 truncate text-xs">
                <ShieldCheck className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="truncate">
                  {t('agent.connectedAs', { account: activeProvider.account.label })}
                </span>
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant={historyListOpen ? 'secondary' : 'ghost'}
              size="icon"
              className="size-8"
              title={t('agent.savedThreads')}
              onClick={() => setHistoryListOpen((v) => !v)}
            >
              <History className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              title={t('agent.newChat')}
              onClick={handleNewConversation}
            >
              <MessageSquarePlus className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              title={t('agent.connectTitle')}
              onClick={() => setConnectOpen(true)}
            >
              <Plug className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              title={t('common.close')}
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {/* Provider + Model selector bar */}
        <div className="bg-surface/40 space-y-1.5 border-b px-4 py-2">
          <div className="flex items-center gap-2">
            <Select
              value={providerId}
              onValueChange={(v) => {
                setProviderId(v as AgentProviderId)
                setModel('auto')
                setSessionId(undefined)
              }}
            >
              <SelectTrigger className="h-8 w-36 shrink-0 overflow-hidden text-xs">
                <SelectValue />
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
              onValueChange={setModel}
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
              <Loader2 className="size-3 animate-spin shrink-0" />
              <span className="truncate">{t('agent.loadingModels')}</span>
            </div>
          )}
        </div>

        {/* Inline /model picker panel */}
        {modelPickerOpen && (
          <div className="bg-surface/90 max-h-64 overflow-y-auto border-b p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">{t('agent.modelPickerTitle')}</span>
              <button
                type="button"
                onClick={() => setModelPickerOpen(false)}
                className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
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
                        setModel(m.id)
                        setModelPickerOpen(false)
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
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
                          <p className="truncate text-xs font-semibold">{tr.title}</p>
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
          /* Messages stream */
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
                  <div className="space-y-1 text-center">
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
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={
                      msg.role === 'user'
                        ? 'bg-primary/10 ml-6 rounded-2xl rounded-br-sm border border-primary/20 px-3.5 py-2.5'
                        : 'bg-card mr-2 space-y-2.5 rounded-2xl rounded-bl-sm border px-4 py-3'
                    }
                  >
                    {msg.role === 'user' ? (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {msg.displayLabel || msg.content}
                      </p>
                    ) : (
                      <>
                        {msg.tools && msg.tools.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.tools.map((tool) => (
                              <Badge
                                key={tool.id}
                                variant="secondary"
                                className="gap-1 px-2 py-0.5 text-xs font-normal"
                              >
                                <Wrench className="size-3 opacity-70" />
                                <span>{friendlyToolName(tool.name, isEn)}</span>
                                {tool.detail && (
                                  <span className="text-muted-foreground max-w-28 truncate">
                                    · {tool.detail}
                                  </span>
                                )}
                              </Badge>
                            ))}
                          </div>
                        )}

                        {msg.content ? (
                          <ChatMarkdown content={msg.content} />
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
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>
          </ScrollArea>
        )}

        {/* Live Context Pill + Composer */}
        <div className="bg-surface/60 space-y-2 border-t p-3">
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

          <div className="flex items-end gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t('agent.inputPlaceholder')}
              rows={2}
              className="min-h-12 resize-none text-sm"
            />
            {streaming ? (
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="size-10 shrink-0"
                title={t('agent.stop')}
                onClick={handleStop}
              >
                <Square className="size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                size="icon"
                className="size-10 shrink-0"
                disabled={!draft.trim()}
                title={t('agent.send')}
                onClick={() =>
                  isProviderReady ? void sendMessage(draft) : setConnectOpen(true)
                }
              >
                <Send className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </aside>

      <ProviderConnectDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        providers={providers}
        onRefresh={refreshProviders}
        onSelectProvider={(id) => {
          setProviderId(id)
          setModel('auto')
          setSessionId(undefined)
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
