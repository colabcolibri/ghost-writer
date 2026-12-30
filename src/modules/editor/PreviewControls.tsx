import { CommandMenu } from '@ghost/ui/base'
import { BookOpen, Check, ChevronDown, FileText, Image, Printer, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components'
import { useI18n } from '@/i18n'
import type { PreviewLayoutMode } from '@/modules/editorial/page-templates'
import type { MappedScope } from './ChapterEditorView'

interface Props {
  scope: MappedScope
  layout: PreviewLayoutMode
  onScope: (scope: MappedScope) => void
  onLayout: (layout: PreviewLayoutMode) => void
  onMaster: () => void
  onCover?: () => void
  onPdf: (scope: MappedScope) => void
}

function choices<T extends string>(labels: Record<T, string>, active: T, select: (value: T) => void) {
  return (Object.keys(labels) as T[]).map((value) => ({
    label: labels[value],
    trailing: active === value ? <Check className="text-primary size-4" /> : undefined,
    run: () => select(value),
  }))
}

export function PreviewControls({ scope, layout, onScope, onLayout, onMaster, onCover, onPdf }: Props) {
  const { t } = useI18n()
  const scopes = { chapter: t('editor.mappedScopeChapter'), book: t('editor.mappedScopeBook') }
  const layouts = { paginated: t('editor.layoutPaginated'), continuous: t('editor.layoutContinuous') }
  const summary = (scope === 'book' ? t('editor.previewBook') : scopes.chapter) + ' · ' + layouts[layout]
  const label = t('editor.previewSettings') + ' · ' + summary
  return (
    <>
      <CommandMenu
        trigger={
          <Button
            variant="ghost"
            size="sm"
            className="preview-options h-8 gap-1.5 px-2 text-xs"
            aria-label={label}
            title={label}
          >
            <SlidersHorizontal />
            <span>{summary}</span>
            <ChevronDown className="size-3" />
          </Button>
        }
        sections={[
          { title: t('editor.previewScope'), items: choices(scopes, scope, onScope) },
          { title: t('editor.previewLayout'), items: choices(layouts, layout, onLayout) },
          {
            items: [
              onCover && { label: t('editor.configureCover'), icon: <Image />, run: onCover },
              { label: t('editor.masterLayout'), icon: <SlidersHorizontal />, run: onMaster },
            ],
          },
        ]}
      />
      <CommandMenu
        trigger={
          <Button variant="outline" size="sm" className="h-8 gap-1 px-2 text-xs">
            <Printer />
            {t('editor.exportFormats')}
            <ChevronDown className="size-3" />
          </Button>
        }
        sections={[
          {
            items: [
              { label: t('editor.pdfChapterButton'), icon: <FileText />, run: () => onPdf('chapter') },
              { label: t('editor.pdfBookButton'), icon: <BookOpen />, run: () => onPdf('book') },
            ],
          },
        ]}
      />
    </>
  )
}
