// Existing book callers use their book ID. A collection never needs a proxy volume.
export type LibraryTarget = string | { collectionId: string }

export function libraryUrl(target: LibraryTarget) {
  return typeof target === 'string'
    ? '/api/books/' + encodeURIComponent(target)
    : '/api/collections/' + encodeURIComponent(target.collectionId)
}
