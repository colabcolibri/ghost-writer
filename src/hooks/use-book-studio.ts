import { useCallback, useEffect, useRef, useState } from 'react'
import { bookRepository, type CreateBookInput } from '@/lib/book-repository'
import type {
  BookBundle,
  BookIllustration,
  BookMeta,
  BookSummary,
  BookTagsData,
  CharacterProfile,
} from '@/types/book'

export type SaveState = 'saved' | 'saving' | 'error'

export function useBookStudio() {
  const [books, setBooks] = useState<BookSummary[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [activeBookId, setActiveBookId] = useState<string | null>(null)
  const [bundle, setBundle] = useState<BookBundle | null>(null)
  const [loadingBook, setLoadingBook] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [error, setError] = useState<string | null>(null)

  const saveTimersRef = useRef<Record<string, number>>({})

  const refreshBooks = useCallback(async () => {
    setLoadingList(true)
    setError(null)
    try {
      const list = await bookRepository.listBooks()
      setBooks(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar livros')
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    void refreshBooks()
  }, [refreshBooks])

  const openBook = useCallback(async (bookId: string) => {
    setLoadingBook(true)
    setError(null)
    try {
      const data = await bookRepository.getBook(bookId)
      setBundle(data)
      setActiveBookId(bookId)
      setSaveState('saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao abrir livro')
    } finally {
      setLoadingBook(false)
    }
  }, [])

  const closeBook = useCallback(() => {
    setActiveBookId(null)
    setBundle(null)
    void refreshBooks()
  }, [refreshBooks])

  const createBook = useCallback(
    async (input: CreateBookInput) => {
      const { id } = await bookRepository.createBook(input)
      await refreshBooks()
      await openBook(id)
    },
    [openBook, refreshBooks],
  )

  const updateMeta = useCallback(
    async (nextMeta: BookMeta) => {
      if (!activeBookId) return
      setBundle((prev) => (prev ? { ...prev, meta: nextMeta } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveMeta(activeBookId, nextMeta)
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    },
    [activeBookId],
  )

  const updateChapterContent = useCallback(
    (chapterId: string, content: string) => {
      if (!activeBookId) return
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              chaptersContent: { ...prev.chaptersContent, [chapterId]: content },
            }
          : prev,
      )
      setSaveState('saving')

      const existing = saveTimersRef.current[chapterId]
      if (existing) window.clearTimeout(existing)

      saveTimersRef.current[chapterId] = window.setTimeout(async () => {
        try {
          await bookRepository.saveChapter(activeBookId, chapterId, content)
          setSaveState('saved')
        } catch {
          setSaveState('error')
        }
      }, 250)
    },
    [activeBookId],
  )

  const updateCharacters = useCallback(
    async (characters: CharacterProfile[]) => {
      if (!activeBookId) return
      setBundle((prev) => (prev ? { ...prev, characters } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveCharacters(activeBookId, characters)
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    },
    [activeBookId],
  )

  const updateTags = useCallback(
    async (tags: BookTagsData) => {
      if (!activeBookId) return
      setBundle((prev) => (prev ? { ...prev, tags } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveTags(activeBookId, tags)
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    },
    [activeBookId],
  )

  const updateIllustrations = useCallback(
    async (illustrations: BookIllustration[]) => {
      if (!activeBookId) return
      setBundle((prev) => (prev ? { ...prev, illustrations } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveIllustrations(activeBookId, illustrations)
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    },
    [activeBookId],
  )

  const deleteChapter = useCallback(
    async (chapterId: string) => {
      if (!activeBookId || !bundle) return
      const nextChapters = bundle.meta.chapters
        .filter((ch) => ch.id !== chapterId)
        .map((ch, idx) => ({ ...ch, order: idx + 1 }))
      const nextMeta: BookMeta = { ...bundle.meta, chapters: nextChapters }
      setBundle((prev) => {
        if (!prev) return prev
        const restContent = { ...prev.chaptersContent }
        delete restContent[chapterId]
        return { ...prev, meta: nextMeta, chaptersContent: restContent }
      })
      setSaveState('saving')
      try {
        await bookRepository.deleteChapter(activeBookId, chapterId)
        await bookRepository.saveMeta(activeBookId, nextMeta)
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    },
    [activeBookId, bundle],
  )

  return {
    books,
    loadingList,
    activeBookId,
    bundle,
    loadingBook,
    saveState,
    error,
    refreshBooks,
    openBook,
    closeBook,
    createBook,
    updateMeta,
    updateChapterContent,
    deleteChapter,
    updateCharacters,
    updateTags,
    updateIllustrations,
  }
}
