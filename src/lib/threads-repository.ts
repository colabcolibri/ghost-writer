import type { BookThreadsData } from '@/types/book'

import { requestJson } from './book-repository'

const url = (bookId: string) => '/api/books/' + encodeURIComponent(bookId) + '/threads'
export const threadsRepository = {
  getThreads: (bookId: string) => requestJson<BookThreadsData>(url(bookId)),
  saveThreads: (bookId: string, { threads, canon, issues, revision }: BookThreadsData) =>
    requestJson<BookThreadsData>(url(bookId), {
      method: 'PUT',
      body: JSON.stringify({ threads, canon, issues, revision }),
    }),
}
