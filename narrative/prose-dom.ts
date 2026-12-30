import { proseBlocks, proseImageName, proseSpans } from './prose.ts'

// Both the exported reader and the studio build DOM nodes, never manuscript HTML.
export function renderProse(
  root: HTMLElement,
  text: string,
  image: (name: string) => string | undefined,
  arrival?: string,
  en = false,
) {
  function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K) {
    const child = document.createElement(tag)
    parent.append(child)
    return child
  }
  function inline(parent: HTMLElement, value: string) {
    for (const span of proseSpans(value)) {
      let el = parent
      if (span.href) {
        const link = add(el, 'a')
        link.href = span.href
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        el = link
      }
      if (span.bold) el = add(el, 'strong')
      if (span.italic) el = add(el, 'em')
      if (span.code) el = add(el, 'code')
      el.append(span.text)
    }
  }
  function blocks(parent: HTMLElement, raw: string) {
    for (const block of proseBlocks(raw)) {
      switch (block.type) {
        case 'paragraph':
        case 'heading':
        case 'blockquote': {
          const el = add(
            parent,
            block.type === 'paragraph'
              ? 'p'
              : block.type === 'blockquote'
                ? 'blockquote'
                : (['h2', 'h3', 'h4', 'h5'] as const)[block.level - 1],
          )
          if (block.align) el.style.textAlign = block.align
          inline(el, block.type === 'blockquote' ? block.lines.join('\n') : block.text)
          break
        }
        case 'divider':
          add(parent, 'hr')
          break
        case 'code':
          add(add(parent, 'pre'), 'code').textContent = block.text
          break
        case 'callout': {
          const box = add(parent, 'aside')
          box.dataset.tone = block.tone
          for (const line of block.lines) inline(add(box, 'p'), line)
          break
        }
        case 'list': {
          const list = add(parent, block.ordered ? 'ol' : 'ul')
          if (block.start) list.setAttribute('start', String(block.start))
          for (const item of block.items) inline(add(list, 'li'), item)
          break
        }
        case 'table': {
          const table = add(parent, 'table')
          const row = (body: HTMLElement, columns: string[], tag: 'th' | 'td') => {
            const tr = add(body, 'tr')
            columns.forEach((value, i) => {
              const cell = add(tr, tag)
              cell.style.textAlign = block.alignments[i] || 'left'
              inline(cell, value)
            })
          }
          row(add(table, 'thead'), block.headers, 'th')
          const body = add(table, 'tbody')
          for (const columns of block.rows) row(body, columns, 'td')
          break
        }
        case 'image':
        case 'image-beside': {
          const { rawSrc, caption, size, mode, customSize } = block.image
          const name = proseImageName(rawSrc)
          const src = name && image(name)
          const figure = add(parent, 'figure')
          if (src) {
            const img = add(figure, 'img')
            img.alt = caption
            img.src = src
            figure.dataset.mode = mode
            figure.style.width =
              customSize ||
              (block.type === 'image-beside' ? '42%' : { sm: '45%', md: '75%', lg: '100%' }[size])
          }
          if (caption || !src)
            add(figure, 'figcaption').textContent =
              caption || (en ? 'Image unavailable' : 'Imagem indisponível')
          if (block.type === 'image-beside')
            for (const line of block.paragraphs) inline(add(parent, 'p'), line)
        }
      }
    }
  }
  root.replaceChildren()
  root.classList.add('gw-prose')
  if (arrival) {
    const note = add(root, 'aside')
    note.className = 'gw-arrival'
    add(note, 'strong').textContent = en ? 'For reflection' : 'Para refletir'
    blocks(note, arrival)
  }
  blocks(root, text)
}
