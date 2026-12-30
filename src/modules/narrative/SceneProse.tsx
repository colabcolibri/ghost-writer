import { withNotes } from '../../../narrative/footnotes'
import { useLayoutEffect, useRef } from 'react'
import { resolveBookAssetUrl } from '@/lib/markdown-utils'
import { renderProse } from '../../../narrative/prose-dom'
import '../../../narrative/prose.css'

export function SceneProse({
  text,
  arrival,
  bookId,
  en,
  className = '',
}: {
  text: string
  arrival?: string
  bookId?: string
  en: boolean
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    renderProse(
      ref.current!,
      withNotes(text),
      (name) => (bookId ? resolveBookAssetUrl(bookId, 'assets/' + name) : undefined),
      arrival && withNotes(arrival),
      en,
    )
  }, [text, arrival, bookId, en])
  return (
    <div
      ref={ref}
      className={
        'gw-prose [--prose-line:var(--border)]! [--prose-accent:var(--primary)]! ' + className
      }
    />
  )
}
