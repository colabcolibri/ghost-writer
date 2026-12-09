import { Fragment, useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { AppDialog, Button, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { resolveBookPaperColor } from '@/lib/editorial-typography'
import type { PdfImageQualityPreset } from '@/lib/image-filter-engine'
import { splitMarkdownParagraphs } from '@/lib/markdown-utils'
import { exportDomPagesToPdf } from '@/lib/pdf-exporter'
import { BookPageRenderer } from '@/modules/editorial/page-templates'
import { DEFAULT_BOOK_LAYOUT, type BookChapter, type BookMeta } from '@/types/book'

interface PdfPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookMeta: BookMeta
  chaptersToRender: BookChapter[]
  chaptersContent: Record<string, string>
  chapterStartPages: Record<string, number>
  blankBeforeChapters?: Record<string, boolean>
  title: string
}

export function PdfPreviewDialog({
  open,
  onOpenChange,
  bookMeta,
  chaptersToRender,
  chaptersContent,
  chapterStartPages,
  blankBeforeChapters,
  title,
}: PdfPreviewDialogProps) {
  const { t } = useI18n()
  const pagesContainerRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)
  const [quality, setQuality] = useState<PdfImageQualityPreset>('digital')
  const layoutConfig = bookMeta.layoutConfig || DEFAULT_BOOK_LAYOUT

  async function handleExport() {
    if (!pagesContainerRef.current) return
    setExporting(true)
    try {
      await exportDomPagesToPdf(pagesContainerRef.current, title, {
        paperColor: resolveBookPaperColor(layoutConfig),
        lang: bookMeta.language || 'pt-BR',
        quality,
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={t('editor.pdfDialogDesc')}
      maxWidthClass="max-w-4xl"
      scrollable={false}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="bg-muted/60 inline-flex items-center rounded-lg border p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setQuality('digital')}
              className={`cursor-pointer rounded-md px-2.5 py-1 transition-colors ${
                quality === 'digital'
                  ? 'bg-background text-foreground font-medium shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('editor.pdfQualityDigital')}
            </button>
            <button
              type="button"
              onClick={() => setQuality('print')}
              className={`cursor-pointer rounded-md px-2.5 py-1 transition-colors ${
                quality === 'print'
                  ? 'bg-background text-foreground font-medium shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('editor.pdfQualityPrint')}
            </button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.close')}
            </Button>
            <Button onClick={() => void handleExport()} disabled={exporting}>
              <Printer className="size-4" />
              {exporting ? t('editor.pdfGenerating') : t('editor.pdfGenerateButton')}
            </Button>
          </div>
        </div>
      }
    >
      <ScrollArea className="bg-muted/40 h-[65vh] rounded-lg border p-6">
        <div ref={pagesContainerRef} className="space-y-8">
          {chaptersToRender.map((ch) => (
            <Fragment key={ch.id}>
              {chaptersToRender.length > 1 && blankBeforeChapters?.[ch.id] && (
                <article
                  aria-label="Página em branco (verso)"
                  style={{ backgroundColor: resolveBookPaperColor(layoutConfig) }}
                  className="book-page editorial-sheet bg-paper mx-auto flex h-[21cm] w-[14.8cm] max-w-full items-center justify-center rounded-sm border"
                />
              )}
              <BookPageRenderer
                templateId={bookMeta.pageTemplate}
                bookId={bookMeta.id}
                bookTitle={bookMeta.title}
                bookSubtitle={bookMeta.subtitle}
                bookAuthor={bookMeta.author}
                bookLanguage={bookMeta.language}
                parts={bookMeta.parts}
                allChapters={bookMeta.chapters}
                chapter={ch}
                paragraphs={splitMarkdownParagraphs(chaptersContent[ch.id] || '')}
                layoutMode="paginated"
                layoutConfig={layoutConfig}
                coverConfig={bookMeta.coverConfig}
                startPage={chapterStartPages[ch.id] || 1}
                chapterStartPages={chapterStartPages}
                onSelectChapter={() => {}}
              />
            </Fragment>
          ))}
        </div>
      </ScrollArea>
    </AppDialog>
  )
}
