import { bookPage } from './editorial/page-model'
import {
  bakeFilteredImageToDataUrl,
  type PdfImageQualityPreset,
} from '@/lib/image-filter-engine'
import { DEFAULT_BOOK_IMAGE_STYLE, type BookImageStyleConfig } from '@/types/book'

/**
 * Exports exact rendered `.book-page` DOM nodes into an isolated print iframe
 * with zero SPA layout/scroll interference, preserving exact fonts, margins, and pagination.
 */
export interface ExportPdfOptions {
  paperColor?: string
  lang?: string
  quality?: PdfImageQualityPreset
}

export async function exportDomPagesToPdf(
  containerEl: HTMLElement,
  documentTitle: string,
  options?: ExportPdfOptions,
): Promise<void> {
  const safePaperColor =
    options?.paperColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(options.paperColor.trim())
      ? options.paperColor.trim()
      : '#ffffff'
  const safeLang = (options?.lang || 'pt-BR').replace(/[^a-zA-Z0-9-]/g, '') || 'pt-BR'
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = bookPage.widthCm + 'cm'
  iframe.style.height = bookPage.heightCm + 'cm'
  iframe.style.border = '0'
  iframe.style.opacity = '0'
  iframe.style.pointerEvents = 'none'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  if (!doc || !win) {
    iframe.remove()
    return
  }

  const headNodes = Array.from(
    document.head.querySelectorAll('link[rel="stylesheet"], style'),
  )
    .map((node) => node.outerHTML)
    .join('\n')

  doc.open()
  doc.write(`<!doctype html>
<html lang="${safeLang}">
  <head>
    <meta charset="UTF-8" />
    <title>${documentTitle.replace(/</g, '&lt;')}</title>
    ${headNodes}
    <style>
      @page {
        size: ${iframe.style.width} ${iframe.style.height};
        margin: 0;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        overflow: visible !important;
        background: ${safePaperColor} !important;
        color: #1c1917 !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .book-page {
        box-sizing: border-box !important;
        width: ${iframe.style.width} !important;
        height: ${iframe.style.height} !important;
        max-width: none !important;
        margin: 0 !important;
        overflow: hidden !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        background: ${safePaperColor} !important;
        color: #1c1917 !important;
        break-after: page;
        page-break-after: always;
      }
      .book-page:last-child {
        break-after: auto;
        page-break-after: auto;
      }
      .book-page p {
        break-inside: avoid;
        page-break-inside: avoid;
        orphans: 2;
        widows: 2;
        hyphenate-limit-chars: 6 3 2;
        hyphenate-limit-last: always;
      }
      .no-print {
        display: none !important;
      }
    </style>
  </head>
  <body>
    <div id="pdf-root"></div>
  </body>
</html>`)
  doc.close()

  const root = doc.getElementById('pdf-root')
  if (root) {
    const pages = containerEl.querySelectorAll('.book-page')
    pages.forEach((page) => {
      root.appendChild(doc.importNode(page, true))
    })
  }

  const waitFonts = doc.fonts?.ready ? doc.fonts.ready : Promise.resolve()
  const waitImages = Promise.all(
    Array.from(doc.querySelectorAll('img')).map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve()
            return
          }
          img.addEventListener('load', () => resolve(), { once: true })
          img.addEventListener('error', () => resolve(), { once: true })
        }),
    ),
  )

  await Promise.all([waitFonts, waitImages])

  // Optimize all PDF images to exact 300 DPI (and bake duotone/grayscale/blend filters)
  // so Chromium/Safari embeds sharp 300 DPI JPEGs at compact file sizes instead of huge raw rasters.
  const allImgs = Array.from(doc.querySelectorAll<HTMLImageElement>('img'))
  const bakedLoads: Array<Promise<void>> = []
  for (const img of allImgs) {
    const rawStyle = img.getAttribute('data-gw-image-style')
    try {
      const styleCfg: BookImageStyleConfig = rawStyle
        ? (JSON.parse(rawStyle) as BookImageStyleConfig)
        : DEFAULT_BOOK_IMAGE_STYLE
      const bakedUrl = bakeFilteredImageToDataUrl(
        img,
        styleCfg,
        safePaperColor,
        options?.quality || 'digital',
      )
      if (bakedUrl) {
        img.style.filter = 'none'
        img.classList.remove('mix-blend-multiply', 'mix-blend-screen')
        img.removeAttribute('data-gw-image-style')
        bakedLoads.push(
          new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true })
            img.addEventListener('error', () => resolve(), { once: true })
            img.src = bakedUrl
          }),
        )
      }
    } catch {
      // Keep original image if canvas baking fails
    }
  }
  if (bakedLoads.length > 0) {
    // Remove unused inline SVG filter defs so print engine never triggers low-DPI filter rasterization
    doc.querySelectorAll('svg filter[id^="gw-img-filter-"]').forEach((f) => {
      f.closest('svg')?.remove()
    })
    await Promise.all(bakedLoads)
  }

  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 120)
  })

  win.focus()
  win.print()

  window.setTimeout(() => {
    iframe.remove()
  }, 1500)
}
