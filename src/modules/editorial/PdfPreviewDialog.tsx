import { useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { AppDialog, Button, ScrollArea } from '@/components'
import { useI18n } from '@/i18n'
import { resolveBookPaperColor } from '@/lib/editorial-typography'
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
  title: string
}

export function PdfPreviewDialog({
  open,
  onOpenChange,
  bookMeta,
  chaptersToRender,
  chaptersContent,
  chapterStartPages,
  title,
}: PdfPreviewDialogProps) {
  const { t } = useI18n()
  const pagesContainerRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)
  const layoutConfig = bookMeta.layoutConfig || DEFAULT_BOOK_LAYOUT

  async function handleExport() {
    if (!pagesContainerRef.current) return
    setExporting(true)
    try {
      await exportDomPagesToPdf(pagesContainerRef.current, title, {
        paperColor: resolveBookPaperColor(layoutConfig),
        lang: bookMeta.language || 'pt-BR',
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
        <div className="flex w-full items-center justify-between">
          <span className="text-muted-foreground text-xs">
            {t('editor.pdfDialogHint')}
          </span>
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
            <BookPageRenderer
              key={ch.id}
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
          ))}
        </div>
      </ScrollArea>
    </AppDialog>
  )
}
