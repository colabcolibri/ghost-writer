import { useLayoutEffect, useRef, useState } from 'react'

// Follow content growth only while pinned. Never queue animations per token.
export function useChatScroll(visible: boolean, chat: boolean, thread: string | null) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const [paused, setPaused] = useState(false)
  const previous = useRef<string | undefined>(undefined)
  function jumpToEnd() {
    pinned.current = true
    setPaused(false)
    const viewport = bottomRef.current?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]')
    if (viewport) viewport.scrollTop = viewport.scrollHeight
  }
  useLayoutEffect(() => {
    const content = bottomRef.current?.parentElement
    const viewport = content?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]')
    if (!visible || !content || !viewport) return
    if (!chat) {
      previous.current = undefined
      viewport.scrollTop = 0
      return
    }
    const key = thread ?? ''
    if (previous.current !== key) {
      previous.current = key
      jumpToEnd()
    }
    let last = viewport.scrollTop
    function pin(value: boolean) {
      pinned.current = value
      setPaused(!value)
    }
    function onScroll() {
      const current = viewport!.scrollTop
      if (current < last - 0.5) pin(false)
      if (viewport!.scrollHeight - viewport!.clientHeight - current <= 2) pin(true)
      last = current
    }
    function onWheel(event: WheelEvent) {
      if (event.deltaY < 0 && viewport!.scrollTop > 0 && !(event.target instanceof HTMLTextAreaElement))
        pin(false)
    }
    const resize = new ResizeObserver(() => {
      if (viewport.scrollTop < last - 0.5) onScroll()
      if (pinned.current) viewport.scrollTop = viewport.scrollHeight
      last = viewport.scrollTop
    })
    resize.observe(content)
    resize.observe(viewport)
    viewport.addEventListener('scroll', onScroll, { passive: true })
    viewport.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      resize.disconnect()
      viewport.removeEventListener('scroll', onScroll)
      viewport.removeEventListener('wheel', onWheel)
    }
  }, [visible, chat, thread])
  return { bottomRef, showScrollToBottom: paused, jumpToEnd }
}
