// Existing book callers use their book ID. A collection never needs a proxy volume.
export type LibraryTarget = string | { collectionId: string }

export function libraryUrl(target: LibraryTarget) {
  return typeof target === 'string'
    ? '/api/books/' + encodeURIComponent(target)
    : '/api/collections/' + encodeURIComponent(target.collectionId)
}

export function imageUrl(target: LibraryTarget, route: 'assets' | 'references', name: string) {
  return libraryUrl(target) + '/' + route + '/' + name.split('/').map(encodeURIComponent).join('/')
}
