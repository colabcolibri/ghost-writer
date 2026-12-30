import type { KnowledgeLayoutAction } from '@ghost/engine'
import { libraryUrl, type LibraryTarget } from './library-target'
import { requestJson } from './book-repository'
import type {
  KnowledgeFileSummary,
  MaterialTree,
  MaterialItem,
  KnowledgeSection,
} from '@/types/book'

export interface KnowledgeFileDetail extends KnowledgeFileSummary {
  content: string
}

function fileQuery(path: string, scope?: KnowledgeFileSummary['scope']) {
  const query = new URLSearchParams({ path })
  if (scope) query.set('scope', scope)
  return query
}

export const knowledgeRepository = {
  async list(
    target: LibraryTarget,
  ): Promise<{ files: KnowledgeFileSummary[]; hasCollection: boolean }> {
    return requestJson<{ files: KnowledgeFileSummary[]; hasCollection: boolean }>(
      `${libraryUrl(target)}/knowledge`,
    )
  },

  manage(target: LibraryTarget, volume?: string) {
    const query = new URLSearchParams({ manage: 'true' })
    if (volume) query.set('volume', volume)
    return requestJson<{
      trees: MaterialTree[]
      files: KnowledgeFileSummary[]
      hasCollection: boolean
    }>(`${libraryUrl(target)}/knowledge?${query}`)
  },

  layout(
    target: LibraryTarget,
    scope: MaterialTree['scope'],
    change: KnowledgeLayoutAction,
    section: KnowledgeSection = 'materials',
  ) {
    return requestJson<{ ok: boolean }>(`${libraryUrl(target)}/knowledge/layout`, {
      method: 'POST',
      body: JSON.stringify({ scope, change, section }),
    })
  },

  setAccess(
    target: LibraryTarget,
    file: MaterialItem,
    active: boolean,
    bookId?: string,
    future?: boolean,
    section: KnowledgeSection = 'materials',
  ) {
    return requestJson<{ ok: boolean }>(`${libraryUrl(target)}/knowledge/access`, {
      method: 'POST',
      body: JSON.stringify({
        section,
        path: file.path,
        scope: file.scope,
        folderId: file.folderId,
        expectedRevision: file.updatedAt,
        expectedAccess: file.access?.revision,
        active,
        bookId,
        future,
      }),
    })
  },

  async read(
    target: LibraryTarget,
    filePath: string,
    scope?: KnowledgeFileSummary['scope'],
  ): Promise<KnowledgeFileDetail> {
    const qs = fileQuery(filePath, scope)
    return requestJson<KnowledgeFileDetail>(`${libraryUrl(target)}/knowledge/file?${qs.toString()}`)
  },

  async save(
    target: LibraryTarget,
    filePath: string,
    content: string,
    scope?: KnowledgeFileSummary['scope'],
    options: { createOnly?: boolean; expectedRevision?: string } = {},
  ): Promise<KnowledgeFileSummary> {
    return requestJson<KnowledgeFileSummary>(`${libraryUrl(target)}/knowledge/file`, {
      method: 'PUT',
      body: JSON.stringify({ path: filePath, content, encoding: 'utf-8', scope, ...options }),
    })
  },

  async saveBase64(
    target: LibraryTarget,
    filePath: string,
    base64Content: string,
    scope?: KnowledgeFileSummary['scope'],
    options: { createOnly?: boolean; expectedRevision?: string } = {},
  ): Promise<KnowledgeFileSummary> {
    return requestJson<KnowledgeFileSummary>(`${libraryUrl(target)}/knowledge/file`, {
      method: 'PUT',
      body: JSON.stringify({
        path: filePath,
        content: base64Content,
        encoding: 'base64',
        scope,
        ...options,
      }),
    })
  },

  getRawUrl(
    target: LibraryTarget,
    filePath: string,
    scope?: KnowledgeFileSummary['scope'],
  ): string {
    const qs = fileQuery(filePath, scope)
    return `${libraryUrl(target)}/knowledge/raw?${qs.toString()}`
  },

  async moveToCollection(target: LibraryTarget, file: KnowledgeFileSummary) {
    return requestJson<KnowledgeFileSummary>(`${libraryUrl(target)}/knowledge/move`, {
      method: 'POST',
      body: JSON.stringify({ path: file.path, expectedRevision: file.updatedAt }),
    })
  },

  async remove(
    target: LibraryTarget,
    filePath: string,
    scope?: KnowledgeFileSummary['scope'],
    expectedRevision?: string,
  ): Promise<void> {
    const qs = fileQuery(filePath, scope)
    if (expectedRevision) qs.set('expectedRevision', expectedRevision)
    await requestJson<{ ok: boolean }>(`${libraryUrl(target)}/knowledge/file?${qs.toString()}`, {
      method: 'DELETE',
    })
  },
}
