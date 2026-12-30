import type { BookAsset, CharacterProfile } from '../types/book.ts'
import { imageUrl, type LibraryTarget } from './library-target.ts'

export function characterTarget(
  character: CharacterProfile,
  bookId: string,
  collectionId?: string,
): LibraryTarget {
  return character.scope === 'collection' && collectionId ? { collectionId } : bookId
}

export function portrait(character: CharacterProfile) {
  return character.avatarImage || character.referenceImages?.[0]
}

export function characterImages(character: CharacterProfile) {
  const names = character.referenceImages ?? []
  return character.avatarImage ? [...new Set([character.avatarImage, ...names])] : names
}

export function referenceAsset(target: LibraryTarget, name: string): BookAsset {
  return { name, url: imageUrl(target, 'references', name) }
}

// A filename is a hint, never a persisted association. Only offer unambiguous exact matches.
export function suggestedPortrait(character: CharacterProfile, references: BookAsset[]) {
  if (portrait(character)) return
  const prefix = 'avatar-' + character.id + '.'
  const matches = references.filter(
    ({ name }) =>
      name.startsWith(prefix) && !name.slice(prefix.length).includes('.') && !name.includes('/'),
  )
  return matches.length === 1 ? matches[0] : undefined
}
