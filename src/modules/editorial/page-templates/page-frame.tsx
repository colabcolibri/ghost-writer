import { pageChrome, printTemplate } from '@/lib/editorial/page-model'
import type { PageTemplateSpec } from './types'

type FrameStyles = {
  header: string
  title?: string
  italicTitle?: string
  footer: string
  number?: string
}

const justify = { center: 'justify-center', left: 'justify-start', right: 'justify-end' }

export function pageFrame(
  id: PageTemplateSpec['id'],
  styles: FrameStyles,
  tocFirstPageHeaderReservePx: number,
  tocNextPageHeaderReservePx: number,
): Pick<PageTemplateSpec, 'id' | 'geometry' | 'renderHeader' | 'renderFooter'> {
  const page = printTemplate(id)
  const padding = page.verticalMm + 'mm ' + page.margin + 'mm'
  const width = page.widthMm + 'mm'
  const height = page.heightMm + 'mm'
  return {
    id,
    geometry: {
      sheet: { padding, width, height },
      continuous: { padding, width, minHeight: height },
      measure: { width: page.textWidthMm + 'mm' },
      tocFirstPageHeaderReservePx,
      tocNextPageHeaderReservePx,
    },
    renderHeader(ctx) {
      const chrome = pageChrome(id, ctx)
      return (
        <header
          aria-hidden={chrome.hidden || undefined}
          className={[
            'mb-5 flex shrink-0 items-center',
            styles.header,
            justify[chrome.headerAlign],
            chrome.hidden && 'invisible',
            chrome.headerRule === 'full' && 'border-b',
            chrome.headerRule === 'short' && 'flex-col gap-1',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span
            className={[
              'max-w-full truncate',
              chrome.italic ? 'italic' : 'uppercase',
              chrome.italic ? styles.italicTitle : styles.title,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {chrome.title}
          </span>
          {chrome.headerRule === 'short' && <span className="bg-border/70 h-px w-10" />}
        </header>
      )
    },
    renderFooter(ctx) {
      const chrome = pageChrome(id, ctx)
      return (
        <footer
          className={[
            'mt-5 flex shrink-0',
            styles.footer,
            justify[chrome.footerAlign],
            chrome.footerRule && 'border-t',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span
            className={[styles.number, chrome.bold && 'font-semibold'].filter(Boolean).join(' ')}
          >
            {chrome.folio}
          </span>
        </footer>
      )
    },
  }
}
