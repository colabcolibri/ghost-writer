import {catalogRequest,type UpdateCatalog} from '@/lib/catalog-repository'
import { journal, recover, forget, type Draft } from '@/lib/draft-journal'
import { isShowcase } from '@/lib/edition'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveSync } from '@/hooks/use-live-sync'
import { bookRepository, ChapterConflict, type CreateBookInput } from '@/lib/book-repository'
import { markLocalMutation } from '@/lib/live-sync'
import type {
  BookBundle,
  BookIllustration,
  BookMeta,
  BookSummary,
  BookTagsData,
} from '@/types/book'

import { createSaveQueue, type SaveState } from '@/lib/save-queue'
export type { SaveState } from '@/lib/save-queue'

export function useBookStudio() {
  const [books, setBooks] = useState<BookSummary[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [activeBookId, setActiveBookId] = useState<string | null>(null)
  const [bundle, setBundle] = useState<BookBundle | null>(null)
  const [loadingBook, setLoadingBook] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [error, setError] = useState<string | null>(null)

  const [queue] = useState(() => createSaveQueue(setSaveState))
  const [drafts,setDrafts] = useState<Draft[]>([])
  const created = useRef('')
  const persisted = useRef(new Map<string, string>())
  const [conflict, setConflict] = useState<{ chapterId: string, current: string } | null>(null)
  const navigation = useRef(0)
  const refreshVersion = useRef(0)
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!queue.dirty()) return
      void queue.flush()
      event.preventDefault()
      event.returnValue = true
    }
    const saveHidden = () => {
      if (document.hidden) void queue.flush()
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('visibilitychange', saveHidden)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', saveHidden)
    }
  }, [queue])

  const refreshBooks = useCallback(async (silent = false) => {
    const version = ++refreshVersion.current
    if (!silent) setLoadingList(true)
    try {
      const list = await bookRepository.listBooks()
      if (version !== refreshVersion.current) return
      setBooks(list)
      if (!silent) setError(null)
    } catch (err) {
      if (version === refreshVersion.current) {
        setError(err instanceof Error ? err.message : 'Erro ao listar livros')
      }
    } finally {
      if (version === refreshVersion.current) setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    void refreshBooks()
  }, [refreshBooks])

  const reloadActiveBookSilent = useCallback(async () => {
    if (!activeBookId || queue.dirty()) return
    const revision = queue.revision()
    const request = navigation.current
    try {
      const fresh = await bookRepository.getBook(activeBookId)
      if (request !== navigation.current || revision !== queue.revision() || queue.dirty()) return
      persisted.current = new Map(Object.entries(fresh.chaptersContent))
      setBundle(prev => prev?.meta.id === fresh.meta.id ? fresh : prev)
    } catch {
      // ignore transient reload errors during concurrent writes
    }
  }, [activeBookId, queue])

  useLiveSync(
    ['chapters', 'meta', 'characters', 'tags', 'illustrations', 'collections', 'history'],
    () => {
      void refreshBooks(true)
      void reloadActiveBookSilent()
    },
  )

  const openBook = useCallback(async (bookId: string) => {
    const request = ++navigation.current
    setLoadingBook(true)
    setError(null)
    try {
      if (!await queue.flush() || request !== navigation.current) return
      const revision = queue.revision()
      const data = await bookRepository.getBook(bookId)
      if (request !== navigation.current || queue.revision() !== revision) return
      persisted.current = new Map(Object.entries(data.chaptersContent))
      created.current = data.meta.createdAt
      setDrafts(isShowcase ? [] : recover(bookId,created.current,data.chaptersContent))
      setBundle(data)
      setActiveBookId(bookId)
      setSaveState('saved')
    } catch (err) {
      if (request === navigation.current) setError(err instanceof Error ? err.message : 'Erro ao abrir livro')
    } finally {
      if (request === navigation.current) setLoadingBook(false)
    }
  }, [queue])

  const closeBook = useCallback(async () => {
    const request = ++navigation.current
    setLoadingBook(false)
    if (!await queue.flush() || request !== navigation.current) return
    persisted.current.clear()
    setActiveBookId(null)
    setBundle(null)
    void refreshBooks()
  }, [refreshBooks, queue])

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
      await queue.enqueue('meta', async () => {
        await bookRepository.saveMeta(activeBookId, nextMeta)
        markLocalMutation()
      })
    },
    [activeBookId, queue],
  )

  const updateChapterContent = useCallback(
    (chapterId: string, content: string) => {
      if (!activeBookId) return
      markLocalMutation()
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              chaptersContent: { ...prev.chaptersContent, [chapterId]: content },
            }
          : prev,
      )
      const draft = !isShowcase && journal(activeBookId,created.current,chapterId,content)
      queue.schedule('chapter/' + chapterId, async () => {
        markLocalMutation()
        try {
          await bookRepository.saveChapter(activeBookId, chapterId, content, persisted.current.get(chapterId) ?? '')
          persisted.current.set(chapterId, content)
          if(draft) forget(draft)
        } catch (reason) {
          if (reason instanceof ChapterConflict) setConflict(prev => prev ?? { chapterId, current: reason.current })
          throw reason
        }
        markLocalMutation()
      })
    },
    [activeBookId, queue],
  )

  const updateCharacters = useCallback<UpdateCatalog>(
    async (command) => {
      if (!activeBookId) return
      const request = navigation.current
      let failure: unknown
      await queue.enqueue('characters', async () => {
        markLocalMutation()
        // The form retains rejected edits. Never replay a destructive command as an autosave.
        try {
          const characters = await catalogRequest(activeBookId, command)
          markLocalMutation()
          if (request === navigation.current)
            setBundle((prev) => (prev?.meta.id === activeBookId ? { ...prev, characters } : prev))
          void refreshBooks(true)
        } catch (e) {
          failure = e
        }
      })
      if (failure) {
        void reloadActiveBookSilent()
        throw failure
      }
    },
    [activeBookId, queue, refreshBooks, reloadActiveBookSilent],
  )

  const updateTags = useCallback(
    async (tags: BookTagsData) => {
      if (!activeBookId) return
      markLocalMutation()
      setBundle((prev) => (prev ? { ...prev, tags } : prev))
      await queue.enqueue('tags', async () => {
        await bookRepository.saveTags(activeBookId, tags)
        markLocalMutation()
      })
    },
    [activeBookId, queue],
  )

  const updateIllustrations = useCallback(
    async (illustrations: BookIllustration[]) => {
      if (!activeBookId) return
      markLocalMutation()
      setBundle((prev) => (prev ? { ...prev, illustrations } : prev))
      await queue.enqueue('illustrations', async () => {
        await bookRepository.saveIllustrations(activeBookId, illustrations)
        markLocalMutation()
      })
    },
    [activeBookId, queue],
  )

  const deleteChapter = useCallback(
    async (chapterId: string) => {
      if (!activeBookId || !bundle) return
      markLocalMutation()
      const request = navigation.current
      if (!await queue.flush() || request !== navigation.current) return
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
      await queue.enqueue('delete/' + chapterId, async () => {
        await bookRepository.deleteChapter(activeBookId, chapterId)
        markLocalMutation()
      })
    },
    [activeBookId, bundle, queue],
  )

  return {
    books,
    loadingList,
    activeBookId,
    bundle,
    loadingBook,
    saveState,
    conflict,
    recovered: drafts[0],
    resolveDraft: (merged?:string,discard=false) => {
      const draft = drafts[0]
      if(!draft) return
      if(discard) forget(draft)
      if(merged!==undefined) {
        updateChapterContent(draft.chapterId,merged)
        void queue.flush().then(saved=>{if(saved) forget(draft)})
      }
      setDrafts(items=>items.slice(1))
    },
    resolveConflict: (merged?: string) => {
      if (conflict && merged !== undefined) {
        persisted.current.set(conflict.chapterId, conflict.current)
        updateChapterContent(conflict.chapterId, merged)
        void queue.flush()
      }
      setConflict(null)
    },
    retrySave: queue.retry,
    reloadActiveBookSilent,
    flushSave: queue.flush,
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
