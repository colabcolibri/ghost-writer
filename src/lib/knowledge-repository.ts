import type { KnowledgeFileSummary } from '@/types/book'

export interface KnowledgeFileDetail extends KnowledgeFileSummary {
  content: string
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const text = await res.text()
  if (!res.ok) {
    let msg = text || `HTTP ${res.status}`
    try {
      const parsed = JSON.parse(text) as { error?: string }
      if (parsed.error) msg = parsed.error
    } catch {
      // ignore
    }
    throw new Error(msg)
  }
  return JSON.parse(text) as T
}

export const knowledgeRepository = {
  async list(
    bookId: string,
  ): Promise<{ files: KnowledgeFileSummary[]; hasCollection: boolean }> {
    return requestJson<{ files: KnowledgeFileSummary[]; hasCollection: boolean }>(
      `/api/books/${encodeURIComponent(bookId)}/knowledge`,
    )
  },

  async read(
    bookId: string,
    filePath: string,
    scope: 'book' | 'collection' = 'book',
  ): Promise<KnowledgeFileDetail> {
    const qs = new URLSearchParams({ path: filePath, scope })
    return requestJson<KnowledgeFileDetail>(
      `/api/books/${encodeURIComponent(bookId)}/knowledge/file?${qs.toString()}`,
    )
  },

  async save(
    bookId: string,
    filePath: string,
    content: string,
    scope: 'book' | 'collection' = 'book',
  ): Promise<KnowledgeFileSummary> {
    return requestJson<KnowledgeFileSummary>(
      `/api/books/${encodeURIComponent(bookId)}/knowledge/file`,
      {
        method: 'PUT',
        body: JSON.stringify({ path: filePath, content, encoding: 'utf-8', scope }),
      },
    )
  },

  async saveBase64(
    bookId: string,
    filePath: string,
    base64Content: string,
    scope: 'book' | 'collection' = 'book',
  ): Promise<KnowledgeFileSummary> {
    return requestJson<KnowledgeFileSummary>(
      `/api/books/${encodeURIComponent(bookId)}/knowledge/file`,
      {
        method: 'PUT',
        body: JSON.stringify({ path: filePath, content: base64Content, encoding: 'base64', scope }),
      },
    )
  },

  getRawUrl(
    bookId: string,
    filePath: string,
    scope: 'book' | 'collection' = 'book',
  ): string {
    const qs = new URLSearchParams({ path: filePath, scope })
    return `/api/books/${encodeURIComponent(bookId)}/knowledge/raw?${qs.toString()}`
  },

  async remove(
    bookId: string,
    filePath: string,
    scope: 'book' | 'collection' = 'book',
  ): Promise<void> {
    const qs = new URLSearchParams({ path: filePath, scope })
    await requestJson<{ ok: boolean }>(
      `/api/books/${encodeURIComponent(bookId)}/knowledge/file?${qs.toString()}`,
      { method: 'DELETE' },
    )
  },
}
