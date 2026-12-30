import type { PendingChatAttachment } from '@ghost/ui/base'
import type { AgentChatAttachment } from '@/lib/agent-repository'

export interface PersistedActiveRun {
  runId: string
  threadId: string
  assistantMsgId: string
}

function activeThreadStorageKey(bookKey: string): string {
  return `gw:agent-active-thread:${bookKey}`
}

function activeRunStorageKey(bookKey: string): string {
  return `gw:agent-active-run:${bookKey}`
}

function draftStorageKey(bookKey: string): string {
  return `gw:agent-draft:${bookKey}`
}

export function loadDraft(bookKey: string): string {
  try {
    return (
      window.localStorage.getItem(draftStorageKey(bookKey)) ??
      window.localStorage.getItem(`atelie:agent-draft:${bookKey}`) ??
      ''
    )
  } catch {
    return ''
  }
}

export function saveDraft(bookKey: string, value: string): void {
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

export function loadDraftAttachments(bookKey: string): PendingChatAttachment[] {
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

export function saveDraftAttachments(bookKey: string, items: PendingChatAttachment[]): void {
  try {
    const ready = items
      .filter(
        (item): item is PendingChatAttachment & { attachment: AgentChatAttachment } =>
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

export function loadActiveThreadId(bookKey: string): string | null {
  try {
    return (
      window.localStorage.getItem(activeThreadStorageKey(bookKey)) ??
      window.localStorage.getItem(`atelie:agent-active-thread:${bookKey}`)
    )
  } catch {
    return null
  }
}

export function saveActiveThreadId(bookKey: string, threadId: string | null): void {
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

export function loadActiveRun(bookKey: string): PersistedActiveRun | null {
  try {
    const raw =
      window.localStorage.getItem(activeRunStorageKey(bookKey)) ??
      window.localStorage.getItem(`atelie:agent-active-run:${bookKey}`)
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

export function saveActiveRun(bookKey: string, run: PersistedActiveRun): void {
  try {
    window.localStorage.setItem(activeRunStorageKey(bookKey), JSON.stringify(run))
  } catch {
    // ignore
  }
}

export function clearActiveRun(bookKey: string, runId: string): void {
  if (loadActiveRun(bookKey)?.runId !== runId) return
  try {
    window.localStorage.removeItem(activeRunStorageKey(bookKey))
    window.localStorage.removeItem(`atelie:agent-active-run:${bookKey}`)
  } catch {
    // ignore
  }
}
