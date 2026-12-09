import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveSync } from '@/hooks/use-live-sync'
import { bookRepository, type CreateBookInput } from '@/lib/book-repository'
import { markLocalMutation } from '@/lib/live-sync'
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
  const dirtyChaptersRef = useRef<Set<string>>(new Set())

  const refreshBooks = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true)
    setError(null)
    try {
      const list = await bookRepository.listBooks()
      setBooks(list)
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Erro ao listar livros')
      }
    } finally {
      if (!silent) setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    void refreshBooks()
  }, [refreshBooks])

  const reloadActiveBookSilent = useCallback(async () => {
    if (!activeBookId) return
    try {
      const fresh = await bookRepository.getBook(activeBookId)
      setBundle((prev) => {
        if (!prev || prev.meta.id !== fresh.meta.id) return fresh
        if (dirtyChaptersRef.current.size === 0) return fresh
        // Preserve any chapter the user is actively typing in
        const mergedContent = { ...fresh.chaptersContent }
        for (const chId of dirtyChaptersRef.current) {
          if (chId in prev.chaptersContent) {
            mergedContent[chId] = prev.chaptersContent[chId]
          }
        }
        return { ...fresh, chaptersContent: mergedContent }
      })
    } catch {
      // ignore transient reload errors during concurrent writes
    }
  }, [activeBookId])

  useLiveSync(
    ['chapters', 'meta', 'characters', 'tags', 'illustrations', 'collections', 'history'],
    () => {
      void refreshBooks(true)
      void reloadActiveBookSilent()
    },
  )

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
      markLocalMutation()
      const { id } = await bookRepository.createBook(input)
      await refreshBooks()
      await openBook(id)
    },
    [openBook, refreshBooks],
  )

  const updateMeta = useCallback(
    async (nextMeta: BookMeta) => {
      if (!activeBookId) return
      markLocalMutation()
      setBundle((prev) => (prev ? { ...prev, meta: nextMeta } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveMeta(activeBookId, nextMeta)
        markLocalMutation()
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
      markLocalMutation()
      dirtyChaptersRef.current.add(chapterId)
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
          markLocalMutation()
          await bookRepository.saveChapter(activeBookId, chapterId, content)
          markLocalMutation()
          dirtyChaptersRef.current.delete(chapterId)
          setSaveState('saved')
        } catch {
          dirtyChaptersRef.current.delete(chapterId)
          setSaveState('error')
        }
      }, 250)
    },
    [activeBookId],
  )

  const updateCharacters = useCallback(
    async (characters: CharacterProfile[]) => {
      if (!activeBookId) return
      markLocalMutation()
      setBundle((prev) => (prev ? { ...prev, characters } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveCharacters(activeBookId, characters)
        markLocalMutation()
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
      markLocalMutation()
      setBundle((prev) => (prev ? { ...prev, tags } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveTags(activeBookId, tags)
        markLocalMutation()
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
      markLocalMutation()
      setBundle((prev) => (prev ? { ...prev, illustrations } : prev))
      setSaveState('saving')
      try {
        await bookRepository.saveIllustrations(activeBookId, illustrations)
        markLocalMutation()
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
      markLocalMutation()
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
        markLocalMutation()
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
