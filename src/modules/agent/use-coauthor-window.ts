import { useEffect, useRef, useState, type PointerEvent } from 'react'

const placementKey = 'gw:coauthor:placement'

export function useCoauthorPlacement() {
  const [docked, setDocked] = useState(() => {
    try { return localStorage.getItem(placementKey) === 'docked' }
    catch { return false }
  })
  function changePlacement(next: boolean) {
    setDocked(next)
    try { localStorage.setItem(placementKey, next ? 'docked' : 'floating') }
    catch { /* The preference still works for the current session. */ }
  }
  return { docked, changePlacement }
}

type Point = { left: number; top: number }

export function useCoauthorWindow(floating: boolean) {
  const panel = useRef<HTMLElement>(null)
  const drag = useRef<Point | null>(null)
  const [position, setPosition] = useState<Point>()
  useEffect(() => {
    function reset() {
      drag.current = null
      setPosition(undefined)
    }
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])

  function start(event: PointerEvent<HTMLElement>) {
    if (!floating || !panel.current || !event.isPrimary || event.button !== 0 || window.innerWidth < 640) return
    const rect = panel.current.getBoundingClientRect()
    drag.current = { left: event.clientX - rect.left, top: event.clientY - rect.top }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLElement>) {
    if (!floating || !panel.current || !drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { width, height } = panel.current.getBoundingClientRect()
    setPosition({
      left: Math.max(8, Math.min(innerWidth - width - 8, event.clientX - drag.current.left)),
      top: Math.max(8, Math.min(innerHeight - height - 8, event.clientY - drag.current.top)),
    })
  }
  return {
    panel,
    style: floating && position ? { ...position, right: 'auto', bottom: 'auto' } : undefined,
    handle: {
      onPointerDown: start,
      onPointerMove: move,
      onLostPointerCapture: () => { drag.current = null },
      onDoubleClick: () => setPosition(undefined),
    },
  }
}
