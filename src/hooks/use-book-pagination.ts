import { createElement, Fragment, useLayoutEffect, useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FootnoteContext, Footnotes, paginateWithFootnotes } from '@ghost/ui'
import { renderProseBlocks } from '@/modules/editorial/page-templates/EditorialPageEngine'
import {
  flattenEditorialTocEntries,
  normalizeBookChapterOrders,
  paginateMeasuredTocEntries,
  resolveChapterPageAlignment,
} from '@/lib/editorial-sections'
import { getElementOuterHeight, paginateMeasuredBlocks, prepareFootnotes } from '@ghost/docs'
import {
  resolveEditorialRules,
  resolveParagraphTypography,
} from '@/lib/book-layout'
import {
  groupEditorialBlocks,
  resolveImageSizePresentation,
  splitMarkdownParagraphs,
  stripMarkdownFormatting,
  TEXT_ALIGN_CLASS,
} from '@/lib/markdown-utils'
import {
  getPageTemplateSpec,
  type PageTemplateSpec,
} from '@/modules/editorial/page-templates'
import { DEFAULT_BOOK_LAYOUT, type BookChapter, type BookMeta } from '@/types/book'

export interface BookPaginationSummary {
  startPages: Record<string, number>
  pageCounts: Record<string, number>
  blankBefore: Record<string, boolean>
  totalPages: number
}

function measureChapterPagesInDom(
  chapter: BookChapter,
  content: string,
  meta: BookMeta,
  spec: PageTemplateSpec,
  slotHeight: number,
  measurerEl: HTMLElement,
): number {
  if (chapter.kind === 'cover') return 0
  if (chapter.kind === 'catalog') return 1
  if (chapter.kind === 'toc') {
    const entries = flattenEditorialTocEntries(meta.parts || [], meta.chapters || [])
    if (entries.length === 0) return 1
    measurerEl.innerHTML = ''
    measurerEl.style.fontFamily = "'Newsreader', Georgia, serif"
    measurerEl.style.fontSize = '15px'
    measurerEl.style.lineHeight = '1.375'
    measurerEl.style.gap = '0px'
    for (const entry of entries) {
      const div = document.createElement('div')
      if (entry.type === 'group-header') {
        div.className = `mt-4 ${spec.styles.tocGroupHeaderClass}`
        div.textContent = entry.label
      } else if (entry.type === 'divider') {
        div.className = 'my-2.5 border-t'
      } else {
        div.className = `relative block w-full py-0.5 pr-8 ${spec.styles.tocItemClass}`
        const span = document.createElement('span')
        span.textContent = entry.chapter.title
        div.appendChild(span)
      }
      measurerEl.appendChild(div)
    }
    const heights = Array.from(measurerEl.children).map((el) =>
      getElementOuterHeight(el as HTMLElement),
    )
    const firstReserve = spec.geometry.tocFirstPageHeaderReservePx ?? 108
    const nextReserve = spec.geometry.tocNextPageHeaderReservePx ?? 68
    const pages = paginateMeasuredTocEntries({
      entries,
      heights,
      firstPageAvailableHeight: Math.max(120, slotHeight - firstReserve),
      nextPageAvailableHeight: Math.max(120, slotHeight - nextReserve),
    })
    return Math.max(1, pages.length)
  }

  const prepared = prepareFootnotes(content)
  const paragraphs = splitMarkdownParagraphs(prepared.content)
  if (paragraphs.length === 0) return 1

  const layout = meta.layoutConfig || DEFAULT_BOOK_LAYOUT
  const typography = resolveParagraphTypography(layout)
  const rules = resolveEditorialRules(layout)
  measurerEl.innerHTML = ''
  measurerEl.style.fontFamily = typography.fontFamilyCss
  measurerEl.style.fontSize = `${layout.fontSize}px`
  measurerEl.style.lineHeight = String(layout.lineHeight)
  measurerEl.style.gap = `${layout.paragraphGap}px`
  measurerEl.style.hyphens = typography.hyphenation ? 'auto' : 'none'

  const blocks = groupEditorialBlocks(paragraphs)
  // Measure the actual superscripts and note bodies for the book-wide TOC.
  if (prepared.notes.length) {
    const prose = renderProseBlocks(blocks, meta.id, layout, spec, meta.language, {
      overrideTextAlign: resolveChapterPageAlignment(chapter).textAlign,
    })
    const tree = createElement(Fragment, null,
      createElement(FootnoteContext.Provider, { value: prepared.notes }, prose),
      createElement(Footnotes, { notes: prepared.notes }),
    )
    measurerEl.innerHTML = renderToStaticMarkup(tree)
    const wrapper = measurerEl.querySelector('div')!
    const { pages } = paginateWithFootnotes({
      blocks, elements: Array.from(wrapper.children) as HTMLElement[],
      maxBodyHeight: slotHeight, paragraphGap: layout.paragraphGap,
      avoidOrphanHeadings: rules.avoidOrphanHeadings,
      avoidOrphanDividers: rules.avoidOrphanDividers,
      allowParagraphSplit: rules.allowParagraphSplit,
    }, prepared.notes, measurerEl)
    return Math.max(1, pages.length)
  }
  for (let bIdx = 0; bIdx < blocks.length; bIdx += 1) {
    const block = blocks[bIdx]
    const prevBlockType = bIdx > 0 ? blocks[bIdx - 1].type : null
    if (block.type === 'image-beside') {
      const row = document.createElement('div')
      row.dataset.fullPage = '0'
      row.className = 'my-3 flow-root'
      const imgBox = document.createElement('div')
      const isRight = block.image.mode === 'right'
      const sizePres = resolveImageSizePresentation(block.image, 'editorial')
      imgBox.className = `${isRight ? 'float-right ml-4' : 'float-left mr-4'} mb-2 ${sizePres.className}`
      if (sizePres.style?.width) imgBox.style.width = String(sizePres.style.width)
      imgBox.style.height = block.image.size === 'sm' ? '130px' : block.image.size === 'lg' ? '210px' : '170px'
      row.appendChild(imgBox)
      block.paragraphs.forEach((pText, pIdx) => {
        const p = document.createElement('p')
        p.className = typography.alignClass
        p.style.textIndent = `${layout.firstLineIndent}px`
        if (pIdx > 0) p.style.marginTop = `${layout.paragraphGap}px`
        p.textContent = stripMarkdownFormatting(pText)
        row.appendChild(p)
      })
      measurerEl.appendChild(row)
      continue
    }
    if (block.type === 'image') {
      const box = document.createElement('div')
      box.dataset.fullPage = block.image.mode === 'full-page' ? '1' : '0'
      box.className = block.image.mode === 'opening' ? 'my-4' : 'my-3'
      box.style.height =
        block.image.size === 'sm' ? '180px' : block.image.size === 'lg' ? '340px' : '260px'
      measurerEl.appendChild(box)
      continue
    }
    if (block.type === 'blockquote') {
      const bq = document.createElement('blockquote')
      bq.className = spec.styles.blockquote
      const alignClass = block.align ? TEXT_ALIGN_CLASS[block.align] : 'text-justify'
      for (const line of block.lines) {
        const p = document.createElement('p')
        p.className = alignClass
        p.textContent = stripMarkdownFormatting(line)
        bq.appendChild(p)
      }
      measurerEl.appendChild(bq)
      continue
    }
    if (block.type === 'table') {
      const wrap = document.createElement('div')
      wrap.className = 'my-4 w-full'
      const table = document.createElement('table')
      table.className = 'w-full border-collapse text-left text-[0.86em] leading-snug'
      const thead = document.createElement('thead')
      const headTr = document.createElement('tr')
      for (const h of block.headers) {
        const th = document.createElement('th')
        th.className = 'px-2.5 py-2 font-sans text-[0.85em] font-semibold'
        th.textContent = stripMarkdownFormatting(h)
        headTr.appendChild(th)
      }
      thead.appendChild(headTr)
      table.appendChild(thead)
      const tbody = document.createElement('tbody')
      for (const row of block.rows) {
        const tr = document.createElement('tr')
        for (let c = 0; c < block.headers.length; c += 1) {
          const td = document.createElement('td')
          td.className = 'px-2.5 py-1.5 align-top'
          td.textContent = stripMarkdownFormatting(row[c] || '')
          tr.appendChild(td)
        }
        tbody.appendChild(tr)
      }
      table.appendChild(tbody)
      wrap.appendChild(table)
      measurerEl.appendChild(wrap)
      continue
    }
    if (block.type === 'list') {
      const ul = document.createElement('ul')
      ul.className = 'my-2.5 list-disc space-y-1 pl-5 text-justify'
      for (const item of block.items) {
        const li = document.createElement('li')
        li.textContent = stripMarkdownFormatting(item)
        ul.appendChild(li)
      }
      measurerEl.appendChild(ul)
      continue
    }
    if (block.type === 'divider') {
      const div = document.createElement('div')
      div.className = 'py-2 text-center text-sm'
      div.textContent = '* * *'
      measurerEl.appendChild(div)
      continue
    }
    if (block.type === 'heading') {
      const tag =
        block.level === 1 ? 'h1' : block.level === 2 ? 'h2' : block.level === 3 ? 'h3' : 'h4'
      const el = document.createElement(tag)
      el.className =
        block.level === 1
          ? `${spec.styles.h1} ${spec.styles.h1DefaultAlign}`
          : block.level === 2
            ? `${spec.styles.h2} ${spec.styles.h2DefaultAlign}`
            : block.level === 3
              ? `${spec.styles.h3} ${spec.styles.h3DefaultAlign}`
              : `${spec.styles.h4} ${spec.styles.h4DefaultAlign}`
      el.textContent = stripMarkdownFormatting(block.text)
      measurerEl.appendChild(el)
      continue
    }
    if (block.type === 'callout') {
      const aside = document.createElement('aside')
      aside.className = 'my-3 space-y-1.5 rounded-lg border px-3.5 py-2.5 font-sans text-sm leading-relaxed'
      for (const line of block.lines) {
        const p = document.createElement('p')
        p.textContent = stripMarkdownFormatting(line)
        aside.appendChild(p)
      }
      measurerEl.appendChild(aside)
      continue
    }
    const el = document.createElement('p')
    el.className = block.align ? TEXT_ALIGN_CLASS[block.align] : 'text-justify'
    const suppressIndent =
      rules.noIndentAfterHeading && (bIdx === 0 || (prevBlockType !== null && prevBlockType !== 'paragraph'))
    const indentPx =
      suppressIndent || block.align === 'center' || block.align === 'right'
        ? 0
        : layout.firstLineIndent
    el.style.textIndent = `${indentPx}px`
    el.textContent = stripMarkdownFormatting(block.text)
    measurerEl.appendChild(el)
  }

  const children = Array.from(measurerEl.children) as HTMLElement[]
  const pages = paginateMeasuredBlocks({
    blocks,
    elements: children,
    maxBodyHeight: slotHeight,
    paragraphGap: layout.paragraphGap,
    avoidOrphanHeadings: rules.avoidOrphanHeadings,
    avoidOrphanDividers: rules.avoidOrphanDividers,
    allowParagraphSplit: rules.allowParagraphSplit,
  })
  return Math.max(1, pages.length)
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
    blankBefore: {},
    totalPages: 0,
  })

  const orderedChapters = useMemo(() => {
    if (!meta) return []
    return normalizeBookChapterOrders(meta.parts || [], meta.chapters || [])
  }, [meta])

  useLayoutEffect(() => {
    if (!enabled || !meta || orderedChapters.length === 0) return

    const spec = getPageTemplateSpec(meta.pageTemplate)
    const host = document.createElement('div')
    host.setAttribute('aria-hidden', 'true')
    host.className = 'no-print pointer-events-none fixed -left-[9999px] top-0 invisible'
    const chrome = { bookTitle: meta.title, chapterTitle: 'T', pageNumber: 2, pageIndex: 1, isEvenPage: true }
    host.lang = meta.language || 'pt-BR'
    host.innerHTML = `
      <article class="flex h-[21cm] w-[14.8cm] flex-col justify-between border ${spec.geometry.pagePaddingClass}">
        ${renderToStaticMarkup(spec.renderHeader(chrome))}
        <div id="slot-ref" class="min-h-0 flex-1"></div>
        ${renderToStaticMarkup(spec.renderFooter(chrome))}
      </article>
      <div class="${spec.geometry.measureWidthClass}"><div id="blocks-ref" class="flex flex-col font-serif"></div></div>
    `
    document.body.appendChild(host)

    const slotEl = host.querySelector('#slot-ref') as HTMLElement | null
    const blocksEl = host.querySelector('#blocks-ref') as HTMLElement | null
    if (blocksEl && slotEl) blocksEl.style.width = getComputedStyle(slotEl).width
    const slotHeight = slotEl ? Math.floor(slotEl.clientHeight) - 4 : 620

    const startPages: Record<string, number> = {}
    const pageCounts: Record<string, number> = {}
    const blankBefore: Record<string, boolean> = {}
    const rules = resolveEditorialRules(meta.layoutConfig)
    let runningPage = 1

    if (blocksEl) {
      for (const ch of orderedChapters) {
        if (ch.kind === 'cover' || ch.kind === 'promo') {
          startPages[ch.id] = 0
          pageCounts[ch.id] = 0
          continue
        }
        if (rules.startChaptersOnOddPage && runningPage > 1 && runningPage % 2 === 0) {
          blankBefore[ch.id] = true
          runningPage += 1
        }
        const count = measureChapterPagesInDom(
          ch,
          chaptersContent[ch.id] || '',
          meta,
          spec,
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
      blankBefore,
      totalPages: Math.max(0, runningPage - 1),
    })
  }, [enabled, meta, orderedChapters, chaptersContent])

  return summary
}
