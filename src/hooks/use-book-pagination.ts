import { useLayoutEffect, useMemo, useState } from 'react'
import {
  parseImageBlock,
  splitMarkdownParagraphs,
  stripMarkdownFormatting,
} from '@/lib/markdown-utils'
import { DEFAULT_BOOK_LAYOUT, type BookChapter, type BookMeta } from '@/types/book'

export interface BookPaginationSummary {
  startPages: Record<string, number>
  pageCounts: Record<string, number>
  totalPages: number
}

function getOuterHeight(el: HTMLElement): number {
  const style = window.getComputedStyle(el)
  const mt = Number.parseFloat(style.marginTop) || 0
  const mb = Number.parseFloat(style.marginBottom) || 0
  return el.getBoundingClientRect().height + mt + mb
}

function measureChapterPagesInDom(
  chapter: BookChapter,
  content: string,
  meta: BookMeta,
  slotHeight: number,
  measurerEl: HTMLElement,
): number {
  if (chapter.kind === 'cover') return 0
  if (chapter.kind === 'toc') return 1

  const paragraphs = splitMarkdownParagraphs(content)
  if (paragraphs.length === 0) return 1

  const layout = meta.layoutConfig || DEFAULT_BOOK_LAYOUT
  measurerEl.innerHTML = ''
  measurerEl.style.fontSize = `${layout.fontSize}px`
  measurerEl.style.lineHeight = String(layout.lineHeight)
  measurerEl.style.gap = `${layout.paragraphGap}px`

  for (const raw of paragraphs) {
    const trimmed = raw.trim()
    const img = parseImageBlock(trimmed)
    if (img) {
      const box = document.createElement('div')
      box.dataset.fullPage = img.mode === 'full-page' ? '1' : '0'
      box.className = img.mode === 'opening' ? 'my-4' : 'my-3'
      box.style.height = img.mode === 'opening' ? '340px' : '260px'
      measurerEl.appendChild(box)
      continue
    }
    const el = document.createElement(
      trimmed.startsWith('# ')
        ? 'h1'
        : trimmed.startsWith('## ')
          ? 'h2'
          : trimmed.startsWith('### ')
            ? 'h3'
            : 'p',
    )
    if (trimmed.startsWith('# ')) {
      el.className = 'mt-1 mb-3 text-center text-2xl font-semibold'
      el.textContent = stripMarkdownFormatting(trimmed.slice(2))
    } else if (trimmed.startsWith('## ')) {
      el.className = 'mt-2 mb-1.5 text-center text-lg font-medium italic'
      el.textContent = stripMarkdownFormatting(trimmed.slice(3))
    } else if (trimmed.startsWith('### ')) {
      el.className = 'mt-1.5 mb-1 text-center text-base font-medium'
      el.textContent = stripMarkdownFormatting(trimmed.slice(4))
    } else if (trimmed === '---') {
      el.className = 'py-2 text-center text-sm'
      el.textContent = '* * *'
    } else {
      el.className = 'text-justify'
      el.style.textIndent = `${layout.firstLineIndent}px`
      el.textContent = stripMarkdownFormatting(trimmed)
    }
    measurerEl.appendChild(el)
  }

  const children = Array.from(measurerEl.children) as HTMLElement[]
  let pages = 1
  let usedHeight = 0
  let startIdx = 0

  for (let i = 0; i < children.length; i++) {
    if (children[i].dataset.fullPage === '1') {
      if (i > startIdx) {
        pages += 1
      }
      if (i < children.length - 1) {
        pages += 1
        startIdx = i + 1
        usedHeight = 0
      }
      continue
    }

    const h = getOuterHeight(children[i])
    const added = i === startIdx ? h : h + layout.paragraphGap
    if (i > startIdx && usedHeight + added > slotHeight) {
      pages += 1
      startIdx = i
      usedHeight = h
    } else {
      usedHeight += added
    }
  }

  return pages
}

/**
 * Computes continuous page numbers across the entire book.
 * Cover (`kind === 'cover'`) is page 0 and does not increment the page counter.
 */
export function useBookPagination(
  meta: BookMeta | null,
  chaptersContent: Record<string, string>,
  enabled = true,
): BookPaginationSummary {
  const [summary, setSummary] = useState<BookPaginationSummary>({
    startPages: {},
    pageCounts: {},
    totalPages: 0,
  })

  const orderedChapters = useMemo(() => {
    if (!meta) return []
    return [...meta.chapters].sort((a, b) => a.order - b.order)
  }, [meta])

  useLayoutEffect(() => {
    if (!enabled || !meta || orderedChapters.length === 0) return

    const host = document.createElement('div')
    host.setAttribute('aria-hidden', 'true')
    host.className = 'no-print pointer-events-none fixed -left-[9999px] top-0 invisible'
    host.innerHTML = `
      <article class="flex h-[21cm] w-[14.8cm] flex-col justify-between border px-[1.35cm] pt-[0.45cm] pb-[0.45cm]">
        <header class="mb-2 flex shrink-0 items-center justify-center border-b pb-1 text-[11px] tracking-widest uppercase"><span>T</span></header>
        <div id="slot-ref" class="min-h-0 flex-1"></div>
        <footer class="mt-2 shrink-0 border-t pt-1 text-center font-serif text-[11px]">— 1 —</footer>
      </article>
      <div class="w-[12.1cm]"><div id="blocks-ref" class="flex flex-col font-serif"></div></div>
    `
    document.body.appendChild(host)

    const slotEl = host.querySelector('#slot-ref') as HTMLElement | null
    const blocksEl = host.querySelector('#blocks-ref') as HTMLElement | null
    const slotHeight = slotEl ? Math.floor(slotEl.clientHeight) - 4 : 620

    const startPages: Record<string, number> = {}
    const pageCounts: Record<string, number> = {}
    let runningPage = 1

    if (blocksEl) {
      for (const ch of orderedChapters) {
        if (ch.kind === 'cover') {
          startPages[ch.id] = 0
          pageCounts[ch.id] = 0
          continue
        }
        const count = measureChapterPagesInDom(
          ch,
          chaptersContent[ch.id] || '',
          meta,
          slotHeight,
          blocksEl,
        )
        startPages[ch.id] = runningPage
        pageCounts[ch.id] = count
        runningPage += count
      }
    }

    host.remove()
    setSummary({
      startPages,
      pageCounts,
      totalPages: Math.max(0, runningPage - 1),
    })
  }, [enabled, meta, orderedChapters, chaptersContent])

  return summary
}
