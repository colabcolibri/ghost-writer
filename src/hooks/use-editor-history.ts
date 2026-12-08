import { useCallback, useRef, useState } from 'react'

export interface EditorSnapshot {
  value: string
  selectionStart: number
  selectionEnd: number
}

interface UseEditorHistoryOptions {
  initialValue: string
  coalesceMs?: number
  maxEntries?: number
}

export function useEditorHistory({
  initialValue,
  coalesceMs = 600,
  maxEntries = 150,
}: UseEditorHistoryOptions) {
  const [current, setCurrent] = useState<EditorSnapshot>({
    value: initialValue,
    selectionStart: 0,
    selectionEnd: 0,
  })
  const undoStackRef = useRef<EditorSnapshot[]>([])
  const redoStackRef = useRef<EditorSnapshot[]>([])
  const lastPushTimeRef = useRef<number>(0)
  const [, setVersion] = useState(0)

  const reset = useCallback((nextValue: string) => {
    undoStackRef.current = []
    redoStackRef.current = []
    lastPushTimeRef.current = 0
    setCurrent({ value: nextValue, selectionStart: 0, selectionEnd: 0 })
    setVersion((v) => v + 1)
  }, [])

  const push = useCallback(
    (next: EditorSnapshot, forceNewEntry = false) => {
      const now = Date.now()
      const shouldCoalesce =
        !forceNewEntry &&
        undoStackRef.current.length > 0 &&
        now - lastPushTimeRef.current < coalesceMs &&
        !next.value.endsWith(' ') &&
        !next.value.endsWith('\n')

      if (!shouldCoalesce) {
        undoStackRef.current.push(current)
        if (undoStackRef.current.length > maxEntries) {
          undoStackRef.current.shift()
        }
      }

      redoStackRef.current = []
      lastPushTimeRef.current = now
      setCurrent(next)
      setVersion((v) => v + 1)
    },
    [coalesceMs, current, maxEntries],
  )

  const undo = useCallback((): EditorSnapshot | null => {
    const previous = undoStackRef.current.pop()
    if (!previous) return null
    redoStackRef.current.push(current)
    lastPushTimeRef.current = 0
    setCurrent(previous)
    setVersion((v) => v + 1)
    return previous
  }, [current])

  const redo = useCallback((): EditorSnapshot | null => {
    const next = redoStackRef.current.pop()
    if (!next) return null
    undoStackRef.current.push(current)
    lastPushTimeRef.current = 0
    setCurrent(next)
    setVersion((v) => v + 1)
    return next
  }, [current])

  return {
    value: current.value,
    canUndo: undoStackRef.current.length > 0,
    canRedo: redoStackRef.current.length > 0,
    push,
    undo,
    redo,
    reset,
  }
}
