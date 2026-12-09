import type { BookThreadsData } from '@/types/book'

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    throw new Error(body || `HTTP ${response.status} em ${url}`)
  }
  return response.json() as Promise<T>
}

export const threadsRepository = {
  async getThreads(bookId: string): Promise<BookThreadsData> {
    try {
      return await requestJson<BookThreadsData>(
        `/api/books/${encodeURIComponent(bookId)}/threads`,
      )
    } catch {
      return { threads: [], canon: [], issues: [] }
    }
  },

  async saveThreads(bookId: string, data: BookThreadsData): Promise<void> {
    await requestJson<{ ok: boolean }>(`/api/books/${encodeURIComponent(bookId)}/threads`, {
      method: 'PUT',
      body: JSON.stringify({
        threads: data.threads,
        canon: data.canon,
        issues: data.issues,
      }),
    })
  },
}
