import { requestJson } from '@/lib/book-repository'
import type { Research, ResearchLibrary } from '@/lib/research'

const url = (id: string) => '/api/books/' + encodeURIComponent(id) + '/research'
export const library = (id: string) => requestJson<ResearchLibrary>(url(id))
export async function researchAction(id: string, body: object) {
  const item = await requestJson<Research>(url(id), { method: 'POST', body: JSON.stringify(body) })
  window.dispatchEvent(new Event('writer-research'))
  return item
}
