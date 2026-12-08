import { useCallback, useEffect, useRef, type RefObject } from 'react'

interface UseScrollSpyOptions {
  enabled: boolean
  containerRef: RefObject<HTMLElement | null>
  itemSelector: string
  itemAttribute: string
  activeId: string
  onActiveChange?: (id: string) => void
  /** Distance from top of scroll viewport where a section becomes active (px). */
  topOffsetPx?: number
}

/**
 * Deterministic, flicker-free scroll spy using scrollTop geometry + rAF throttling.
 * Avoids IntersectionObserver ping-pong and ignores intermediate items during smooth-scroll jumps.
 */
export function useScrollSpy({
  enabled,
  containerRef,
  itemSelector,
  itemAttribute,
  activeId,
  onActiveChange,
  topOffsetPx = 120,
}: UseScrollSpyOptions) {
  const activeIdRef = useRef(activeId)
  activeIdRef.current = activeId

  const onActiveChangeRef = useRef(onActiveChange)
  onActiveChangeRef.current = onActiveChange

  const suppressUntilRef = useRef(0)

  const suppressFor = useCallback((ms = 450) => {
    suppressUntilRef.current = performance.now() + ms
  }, [])

  useEffect(() => {
    if (!enabled) return
    const container = containerRef.current
    if (!container) return
    const viewport = container.closest('[data-slot="scroll-area-viewport"]') as HTMLElement | null
    if (!viewport) return

    let rafId = 0

    const evaluate = () => {
      rafId = 0
      if (performance.now() < suppressUntilRef.current) return

      const items = Array.from(container.querySelectorAll(itemSelector)) as HTMLElement[]
      if (items.length === 0) return

      const viewportTop = viewport.getBoundingClientRect().top
      const currentIdx = items.findIndex(
        (el) => el.getAttribute(itemAttribute) === activeIdRef.current,
      )
      const currentTop =
        currentIdx >= 0 ? items[currentIdx].getBoundingClientRect().top - viewportTop : null

      let candidateId: string | null = null

      for (let i = 0; i < items.length; i++) {
        const el = items[i]
        const id = el.getAttribute(itemAttribute)
        if (!id) continue
        const relativeTop = el.getBoundingClientRect().top - viewportTop
        const threshold =
          currentIdx >= 0 && i <= currentIdx ? topOffsetPx + 28 : topOffsetPx
        if (relativeTop <= threshold) {
          candidateId = id
        } else {
          break
        }
      }

      if (!candidateId) {
        candidateId = items[0]?.getAttribute(itemAttribute) || null
      }

      // Hysteresis: if current item is still in the deadzone near topOffsetPx, keep it
      if (
        currentTop !== null &&
        currentTop > topOffsetPx &&
        currentTop <= topOffsetPx + 28 &&
        activeIdRef.current
      ) {
        return
      }

      if (candidateId && candidateId !== activeIdRef.current) {
        activeIdRef.current = candidateId
        onActiveChangeRef.current?.(candidateId)
      }
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(evaluate)
    }

    viewport.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      viewport.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [enabled, containerRef, itemSelector, itemAttribute, topOffsetPx])

  return { suppressFor }
}
