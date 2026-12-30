import { useEffect, useState } from 'react'
import { useLiveSync } from './use-live-sync'
import { bookRepository } from '@/lib/book-repository'
import type { BookAsset } from '@/types/book'

// Shared cards must always show the collection version of a same-named image.
export function useCharacterReferences(bookId?: string, collectionId?: string) {
  const [images, setImages] = useState<{ book: BookAsset[]; shared: BookAsset[] }>({
    book: [],
    shared: [],
  })
  const [revision, refresh] = useState(0)
  useLiveSync(['assets', 'characters'], () => refresh((v) => v + 1), { ignoreLocalWrites: false })
  useEffect(() => {
    let live = true
    void Promise.all([
      bookId ? bookRepository.listReferences(bookId) : [],
      collectionId ? bookRepository.listReferences({ collectionId }) : [],
    ]).then(([book, shared]) => {
      if (!live) return
      const names = new Set(shared.map((r) => r.name))
      setImages({ book, shared: [...shared, ...book.filter((r) => !names.has(r.name))] })
    })
    return () => {
      live = false
    }
  }, [bookId, collectionId, revision])
  return images
}
