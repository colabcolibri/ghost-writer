import { libraryUrl, type LibraryTarget } from '@/lib/library-target'
import { requestJson } from '@/lib/book-repository'
import type { Research, ResearchLibrary } from '@/lib/research'

const url = (id: LibraryTarget) => libraryUrl(id) + '/research'
export const library = (id: LibraryTarget) => requestJson<ResearchLibrary>(url(id))
export async function researchAction(id: LibraryTarget, body: object) {
  const item = await requestJson<Research>(url(id), { method: 'POST', body: JSON.stringify(body) })
  window.dispatchEvent(new Event('writer-research'))
  return item
}
