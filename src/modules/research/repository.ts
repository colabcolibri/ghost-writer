import { libraryUrl, type LibraryTarget } from '@/lib/library-target'
import { requestJson } from '@/lib/book-repository'
import type { Research, ResearchLibrary, ResearchCatalog } from '@/lib/research'

const url = (id: LibraryTarget) => libraryUrl(id) + '/research'
export const library = (id: LibraryTarget, volume?: string) =>
  requestJson<ResearchLibrary>(url(id) + (volume ? '?volume=' + encodeURIComponent(volume) : ''))
export function catalog(id: LibraryTarget, section: 'research' | 'sources', volume?: string) {
  const params = new URLSearchParams({ manage: section })
  if (volume) params.set('volume', volume)
  return requestJson<ResearchCatalog>(url(id) + '?' + params)
}
export async function researchAction(id: LibraryTarget, body: object) {
  const item = await requestJson<Research>(url(id), { method: 'POST', body: JSON.stringify(body) })
  window.dispatchEvent(new Event('writer-research'))
  return item
}

export async function deleteResearch(target: LibraryTarget, item: Research) {
  const params = new URLSearchParams({ scope: item.scope, expectedRevision: item.updatedAt })
  await requestJson(url(target) + '/' + encodeURIComponent(item.id) + '?' + params, {
    method: 'DELETE',
  })
  window.dispatchEvent(new Event('writer-research'))
}
