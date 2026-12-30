import type { CharacterProfile } from '@/types/book'
import { requestJson } from './book-repository'
import { libraryUrl, type LibraryTarget } from './library-target'

type Command =
  | {
      action: 'save'
      entry: CharacterProfile
      scope: 'book' | 'collection'
      expectedRevision?: string
    }
  | { action: 'delete'; id: string; scope: 'book' | 'collection'; expectedRevision?: string }
  | { action: 'share'; id: string; collectionId: string; expectedRevision?: string }
export type UpdateCatalog = (command: Command) => Promise<void>
export const saveEntry = (entry: CharacterProfile): Command => ({
  action: 'save',
  scope: entry.scope ?? 'book',
  expectedRevision: entry.catalogRevision,
  entry,
})
export async function catalogRequest(target: LibraryTarget, command?: Command) {
  const result = await requestJson<{ characters: CharacterProfile[] }>(
    libraryUrl(target) + '/catalog',
    command ? { method: 'POST', body: JSON.stringify(command) } : { cache: 'no-store' },
  )
  return result.characters
}
