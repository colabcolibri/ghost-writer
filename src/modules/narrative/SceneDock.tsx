import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'

const Slot = createContext<(node: HTMLElement | null) => void>(() => {})
export const SceneHost = createContext<HTMLElement | null>(null)

// The shell can keep a hidden desktop sidebar mounted beside its mobile drawer.
export function SceneDock({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  return (
    <Slot.Provider value={setHost}>
      <SceneHost.Provider value={host}>{children}</SceneHost.Provider>
    </Slot.Provider>
  )
}
export function SceneSlot() {
  const register = useContext(Slot)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    if (!slot || !slot.closest('[data-slot="app-shell-sidebar"]')) return
    const measure = () => register(slot.offsetWidth ? slot : null)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(slot)
    return () => {
      observer.disconnect()
      register(null)
    }
  }, [slot, register])
  return <div ref={setSlot} className="game-scene-slot min-h-0" />
}
