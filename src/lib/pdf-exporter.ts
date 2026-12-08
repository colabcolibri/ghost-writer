/**
 * Exports exact rendered `.book-page` DOM nodes into an isolated print iframe
 * with zero SPA layout/scroll interference, preserving exact fonts, margins, and pagination.
 */
export async function exportDomPagesToPdf(
  containerEl: HTMLElement,
  documentTitle: string,
): Promise<void> {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '14.8cm'
  iframe.style.height = '21cm'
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
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>${documentTitle.replace(/</g, '&lt;')}</title>
    ${headNodes}
    <style>
      @page {
        size: 14.8cm 21cm;
        margin: 0;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        overflow: visible !important;
        background: #ffffff !important;
        color: #1c1917 !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .book-page {
        width: 14.8cm !important;
        height: 21cm !important;
        max-width: none !important;
        margin: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        background: #ffffff !important;
        color: #1c1917 !important;
        break-after: page;
        page-break-after: always;
      }
      .book-page:last-child {
        break-after: auto;
        page-break-after: auto;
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

  await new Promise<void>((resolve) => {
    const waitFonts = doc.fonts?.ready ? doc.fonts.ready : Promise.resolve()
    void waitFonts.then(() => {
      window.setTimeout(resolve, 180)
    })
  })

  win.focus()
  win.print()

  window.setTimeout(() => {
    iframe.remove()
  }, 1500)
}
